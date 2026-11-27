//! The page view: WordCraft's own page rasters, fitted to the phone's width, with the caret and
//! selection drawn on top. Drag scrolls, pinch zooms, a tap places the caret, a double tap
//! selects a word.

use std::collections::HashMap;
use std::sync::Arc;

use egui::{Color32, ColorImage, Pos2, Rect, Sense, Stroke, TextureHandle, TextureOptions, Vec2, pos2, vec2};
use wordcraft_engine::Session;
use wordcraft_layout::DocLayout;
use wordcraft_render::RenderOptions;

use crate::theme;

const GAP: f32 = 14.0;
const SIDE: f32 = 8.0;

pub struct DocView {
    pub scroll: f32,
    /// Extra zoom on top of fit-to-width (pinch).
    pub zoom: f32,
    pub hscroll: f32,
    velocity: f32,
    /// Page rasters: page → (layout identity, pixel width, texture).
    cache: HashMap<usize, (usize, u32, TextureHandle)>,
    /// Keep the caret in view after the next layout (after typing or moving it).
    pub follow: bool,
    /// Where the caret was last drawn, on screen (for the keyboard's IME box).
    pub caret_screen: Option<Rect>,
}

pub enum DocAction {
    None,
    /// Tap at page point (page, x, y).
    Tap { page: usize, x: f32, y: f32 },
    DoubleTap,
    LongPress { page: usize, x: f32, y: f32 },
}

impl DocView {
    pub fn new() -> Self {
        DocView { scroll: 0.0, zoom: 1.0, hscroll: 0.0, velocity: 0.0, cache: HashMap::new(), follow: false, caret_screen: None }
    }

    pub fn show(&mut self, ui: &mut egui::Ui, s: &mut Session, extend: bool) -> DocAction {
        let rect = ui.available_rect_before_wrap();
        let resp = ui.allocate_rect(rect, Sense::click_and_drag());
        let painter = ui.painter_at(rect);
        painter.rect_filled(rect, 0.0, theme::HEADER_BG);
        let layout: Arc<DocLayout> = s.layout();
        let lid = Arc::as_ptr(&layout) as usize;
        if layout.pages.is_empty() {
            return DocAction::None;
        }

        // Pinch to zoom around the pinch centre.
        let (zd, dt) = ui.input(|i| (i.zoom_delta(), i.stable_dt.min(0.1)));
        let widest = layout.pages.iter().map(|p| p.w).fold(1.0, f32::max);
        if resp.hovered() && (zd - 1.0).abs() > f32::EPSILON {
            let old = self.zoom;
            self.zoom = (self.zoom * zd).clamp(0.6, 4.0);
            if let Some(p) = ui.input(|i| i.pointer.hover_pos()) {
                let k = self.zoom / old;
                let dy = p.y - rect.top();
                self.scroll = (self.scroll + dy) * k - dy;
                let dx = p.x - rect.left();
                self.hscroll = (self.hscroll + dx) * k - dx;
            }
        }
        let scale0 = (rect.width() - 2.0 * SIDE) / widest;
        let scale = scale0 * self.zoom;

        // Page positions (content coordinates, top of the first page at 0).
        let mut tops = Vec::with_capacity(layout.pages.len());
        let mut y = GAP;
        for p in &layout.pages {
            tops.push(y);
            y += p.h * scale + GAP;
        }
        let content_h = y;
        let content_w = widest * scale + 2.0 * SIDE;

        if resp.dragged() {
            let d = resp.drag_delta();
            self.scroll -= d.y;
            self.hscroll -= d.x;
            self.velocity = if dt > 0.0 { -d.y / dt } else { 0.0 };
        } else if self.velocity.abs() > 20.0 {
            self.scroll += self.velocity * dt;
            self.velocity *= (1.0 - 4.0 * dt).max(0.0);
            ui.ctx().request_repaint();
        } else {
            self.velocity = 0.0;
        }
        if resp.hovered() {
            let w = ui.input(|i| i.smooth_scroll_delta);
            self.scroll -= w.y;
            self.hscroll -= w.x;
        }

        // Keep the caret on screen after edits and caret moves.
        let caret = layout.caret_on(&s.sel.focus, s.page_hint);
        if self.follow {
            if let Some(c) = &caret {
                if let Some(top) = tops.get(c.page) {
                    let cy = top + c.top * scale;
                    let ch = c.height * scale;
                    let margin = 40.0;
                    if cy < self.scroll + margin {
                        self.scroll = cy - margin;
                    } else if cy + ch > self.scroll + rect.height() - margin {
                        self.scroll = cy + ch - rect.height() + margin;
                    }
                    let cx = SIDE + c.x * scale;
                    if cx < self.hscroll + 20.0 {
                        self.hscroll = cx - 20.0;
                    } else if cx > self.hscroll + rect.width() - 20.0 {
                        self.hscroll = cx - rect.width() + 20.0;
                    }
                }
            }
            self.follow = false;
        }
        self.scroll = self.scroll.clamp(0.0, (content_h - rect.height()).max(0.0));
        self.hscroll = self.hscroll.clamp(0.0, (content_w - rect.width()).max(0.0));

        let origin = |pi: usize, p: &wordcraft_layout::Page| -> Pos2 {
            let w = p.w * scale;
            let x = if content_w <= rect.width() { rect.center().x - w / 2.0 } else { rect.left() + SIDE - self.hscroll };
            pos2(x, rect.top() + tops[pi] - self.scroll)
        };

        let ppp = ui.ctx().pixels_per_point();
        let opts = RenderOptions { text_darkening: false, hinting: true, ..Default::default() };
        let mut visible = Vec::new();
        for (pi, p) in layout.pages.iter().enumerate() {
            let o = origin(pi, p);
            let r = Rect::from_min_size(o, vec2(p.w * scale, p.h * scale));
            if r.bottom() < rect.top() || r.top() > rect.bottom() {
                continue;
            }
            visible.push(pi);
            painter.rect_filled(r.translate(vec2(0.0, 2.0)).expand(1.0), 2.0, Color32::from_black_alpha(28));
            // Render at the screen's pixel density, but never beyond what a phone needs.
            let px_scale = (scale * ppp).min(4.0);
            let want_w = (p.w * px_scale).ceil() as u32;
            let stale = self.cache.get(&pi).is_none_or(|(l, w, _)| *l != lid || (*w as f32 - want_w as f32).abs() > want_w as f32 * 0.15);
            if stale {
                let img = wordcraft_render::render_page(&s.doc, p, px_scale, &opts);
                let ci = ColorImage::from_rgba_premultiplied([img.width as usize, img.height as usize], &img.pixels);
                let tex = ui.ctx().load_texture(format!("page-{pi}"), ci, TextureOptions::LINEAR);
                self.cache.insert(pi, (lid, want_w, tex));
            }
            if let Some((_, _, tex)) = self.cache.get(&pi) {
                painter.image(tex.id(), r, Rect::from_min_max(pos2(0.0, 0.0), pos2(1.0, 1.0)), Color32::WHITE);
            } else {
                painter.rect_filled(r, 0.0, Color32::WHITE);
            }
        }
        self.cache.retain(|k, _| visible.contains(k) || (*k as i64 - visible.first().copied().unwrap_or(0) as i64).abs() <= 2);

        // Selection, then the caret.
        if s.sel.anchor != s.sel.focus {
            for (pi, r) in layout.selection_rects(&s.doc, &s.sel.anchor, &s.sel.focus, s.page_hint) {
                let Some(p) = layout.pages.get(pi) else { continue };
                let o = origin(pi, p);
                let sr = Rect::from_min_size(o + vec2(r.x, r.y) * scale, vec2(r.w, r.h) * scale);
                painter.rect_filled(sr, 0.0, Color32::from_rgba_unmultiplied(0x2b, 0x47, 0xb5, 60));
            }
        }
        self.caret_screen = None;
        if let Some(c) = caret {
            if let Some(p) = layout.pages.get(c.page) {
                let o = origin(c.page, p);
                let top = o + vec2(c.x, c.top) * scale;
                let cr = Rect::from_min_size(top, vec2(2.0, c.height * scale));
                self.caret_screen = Some(cr);
                let t = ui.input(|i| i.time);
                if s.sel.anchor != s.sel.focus || (t * 1.6).fract() < 0.6 {
                    painter.rect_filled(cr, 0.0, theme::ACCENT);
                }
                if s.sel.anchor != s.sel.focus || extend {
                    // A grab handle under the caret, like phone text selection.
                    painter.circle_filled(pos2(cr.center().x, cr.bottom() + 7.0), 7.0, theme::ACCENT);
                }
                ui.ctx().request_repaint_after(std::time::Duration::from_millis(300));
            }
        }

        // Page counter while scrolling.
        let mid = rect.top() + rect.height() / 3.0;
        let current = (0..layout.pages.len()).rev().find(|&i| origin(i, &layout.pages[i]).y <= mid).unwrap_or(0);
        let label = format!("{} / {}", current + 1, layout.pages.len());
        let g = painter.layout_no_wrap(label, egui::FontId::proportional(13.0), Color32::WHITE);
        let pill = Rect::from_min_size(pos2(rect.right() - g.size().x - 28.0, rect.top() + 10.0), g.size() + vec2(16.0, 8.0));
        painter.rect_filled(pill, 12.0, Color32::from_black_alpha(140));
        painter.galley(pill.min + vec2(8.0, 4.0), g, Color32::WHITE);

        let to_page = |p: Pos2| -> Option<(usize, f32, f32)> {
            for (pi, pg) in layout.pages.iter().enumerate() {
                let o = origin(pi, pg);
                let r = Rect::from_min_size(o, vec2(pg.w * scale, pg.h * scale)).expand(GAP / 2.0);
                if r.contains(p) {
                    let v: Vec2 = (p - o) / scale;
                    return Some((pi, v.x.clamp(0.0, pg.w), v.y.clamp(0.0, pg.h)));
                }
            }
            None
        };
        if resp.double_clicked() {
            return DocAction::DoubleTap;
        }
        if resp.long_touched() {
            if let Some((page, x, y)) = resp.interact_pointer_pos().and_then(to_page) {
                return DocAction::LongPress { page, x, y };
            }
        }
        if resp.clicked() {
            if let Some((page, x, y)) = resp.interact_pointer_pos().and_then(to_page) {
                return DocAction::Tap { page, x, y };
            }
        }
        let _ = Stroke::NONE;
        DocAction::None
    }

    /// Forget cached page rasters (after opening another document).
    pub fn reset(&mut self) {
        self.cache.clear();
        self.scroll = 0.0;
        self.hscroll = 0.0;
    }
}
