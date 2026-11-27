//! The touch grid: drag to scroll, pinch to zoom, tap to select, tap the active cell again to
//! type. Painted directly from the engine's workbook model; column and row headers stay put.

use egui::{Align2, Color32, FontFamily, FontId, Pos2, Rect, Sense, Stroke, StrokeKind, Vec2, pos2, vec2};
use gridcraft_engine::core::{CellRef, RangeRef};
use gridcraft_engine::model::{HAlign, PatternType, Sheet, Workbook};
use gridcraft_engine::{Selection, display};

use crate::theme;

const HEADER_W: f32 = 40.0;
const HEADER_H: f32 = 26.0;
const MAX_ROW: u32 = 1_048_575;
const MAX_COL: u32 = 16_383;

#[derive(Default)]
pub struct GridView {
    /// Top-left of the visible cell area, in unzoomed sheet points.
    pub scroll: Vec2,
    pub zoom: f32,
    velocity: Vec2,
}

pub enum GridAction {
    None,
    /// A tap on a cell (`again`: it was already the active cell).
    Tap { cell: CellRef, again: bool },
    /// A tap on a column (true) or row (false) header.
    Header { col: bool, index: u32 },
}

impl GridView {
    pub fn new() -> Self {
        GridView { scroll: Vec2::ZERO, zoom: 1.0, velocity: Vec2::ZERO }
    }

    /// Scroll just enough to bring `c` into view.
    pub fn reveal(&mut self, sheet: &Sheet, c: CellRef, view: Vec2) {
        let z = self.zoom;
        let (x0, w) = (col_x(sheet, c.col), sheet.col_width(c.col));
        let (y0, h) = (row_y(sheet, c.row), sheet.row_height(c.row));
        let vw = (view.x - HEADER_W) / z;
        let vh = (view.y - HEADER_H) / z;
        if x0 < self.scroll.x {
            self.scroll.x = x0;
        } else if x0 + w > self.scroll.x + vw {
            self.scroll.x = (x0 + w - vw).max(0.0);
        }
        if y0 < self.scroll.y {
            self.scroll.y = y0;
        } else if y0 + h > self.scroll.y + vh {
            self.scroll.y = (y0 + h - vh).max(0.0);
        }
    }

    pub fn show(&mut self, ui: &mut egui::Ui, wb: &Workbook, sheet: &Sheet, sel: &Selection) -> GridAction {
        let rect = ui.available_rect_before_wrap();
        let resp = ui.allocate_rect(rect, Sense::click_and_drag());
        let painter = ui.painter_at(rect);
        painter.rect_filled(rect, 0.0, Color32::WHITE);

        // Pinch zoom (two fingers, or Ctrl+wheel on the preview), around the pinch centre.
        let (zoom_delta, dt) = ui.input(|i| (i.zoom_delta(), i.stable_dt.min(0.1)));
        if resp.hovered() && (zoom_delta - 1.0).abs() > f32::EPSILON {
            let old = self.zoom;
            self.zoom = (self.zoom * zoom_delta).clamp(0.5, 3.0);
            if let Some(p) = ui.input(|i| i.pointer.hover_pos()) {
                let anchor = vec2(p.x - rect.left() - HEADER_W, p.y - rect.top() - HEADER_H);
                self.scroll += anchor / old - anchor / self.zoom;
            }
        }
        let z = self.zoom;

        // Drag to scroll, with a little momentum after the finger lifts.
        if resp.dragged() {
            let d = resp.drag_delta();
            self.scroll -= d / z;
            self.velocity = if dt > 0.0 { -d / z / dt } else { Vec2::ZERO };
        } else if self.velocity.length() > 5.0 {
            self.scroll += self.velocity * dt;
            self.velocity *= (1.0 - 4.0 * dt).max(0.0);
            ui.ctx().request_repaint();
        } else {
            self.velocity = Vec2::ZERO;
        }
        if resp.hovered() {
            let wheel = ui.input(|i| i.smooth_scroll_delta);
            self.scroll -= wheel / z;
        }
        let used = sheet.used_range();
        let max_x = col_x(sheet, used.map_or(26, |r| r.end.col + 12).min(MAX_COL));
        let max_y = row_y(sheet, used.map_or(100, |r| r.end.row + 60).min(MAX_ROW));
        self.scroll.x = self.scroll.x.clamp(0.0, max_x);
        self.scroll.y = self.scroll.y.clamp(0.0, max_y);

        let cells = Rect::from_min_max(rect.min + vec2(HEADER_W, HEADER_H), rect.max);
        let (c0, cx0) = first_visible(self.scroll.x, |c| sheet.col_width(c), MAX_COL);
        let (r0, ry0) = first_visible(self.scroll.y, |r| sheet.row_height(r), MAX_ROW);
        let mut cols = Vec::new(); // (col, screen x, screen width)
        let mut x = cells.left() + (cx0 - self.scroll.x) * z;
        let mut c = c0;
        while x < cells.right() && c <= MAX_COL {
            let w = sheet.col_width(c) * z;
            if w > 0.0 {
                cols.push((c, x, w));
            }
            x += w;
            c += 1;
        }
        let mut rows = Vec::new();
        let mut y = cells.top() + (ry0 - self.scroll.y) * z;
        let mut r = r0;
        while y < cells.bottom() && r <= MAX_ROW {
            let h = sheet.row_height(r) * z;
            if h > 0.0 {
                rows.push((r, y, h));
            }
            y += h;
            r += 1;
        }

        let cp = painter.with_clip_rect(cells);
        // Cell fills, then gridlines, then text, so text overflows onto empty neighbours cleanly.
        for &(r, y, h) in &rows {
            for &(c, x, w) in &cols {
                let at = CellRef { row: r, col: c };
                let st = wb.styles.get(sheet.style_id(at));
                if st.fill.pattern == PatternType::Solid {
                    if let Some([cr, cg, cb]) = st.fill.fg.resolve(&wb.theme) {
                        cp.rect_filled(Rect::from_min_size(pos2(x, y), vec2(w, h)), 0.0, Color32::from_rgb(cr, cg, cb));
                    }
                }
            }
        }
        for &(_, x, w) in &cols {
            cp.vline(x + w - 0.5, cells.y_range(), Stroke::new(1.0, theme::GRIDLINE));
        }
        for &(_, y, h) in &rows {
            cp.hline(cells.x_range(), y + h - 0.5, Stroke::new(1.0, theme::GRIDLINE));
        }
        for &(r, y, h) in &rows {
            for &(c, x, w) in &cols {
                let at = CellRef { row: r, col: c };
                let Some(cell) = sheet.cell(at) else { continue };
                if matches!(cell.value, gridcraft_engine::core::Value::Empty) && cell.formula.is_none() {
                    continue;
                }
                let text = display::cell_text(wb, sheet, at);
                if text.is_empty() {
                    continue;
                }
                let st = wb.styles.get(cell.style);
                let numeric = matches!(cell.value, gridcraft_engine::core::Value::Number(_));
                let size = (st.font.size.max(6.0) * 4.0 / 3.0 * z).clamp(6.0, 60.0);
                let color = st.font.color.resolve(&wb.theme).map_or(theme::TEXT, |[r, g, b]| Color32::from_rgb(r, g, b));
                let align = match st.align.h {
                    HAlign::Center | HAlign::CenterAcross => Align2::CENTER_CENTER,
                    HAlign::Right => Align2::RIGHT_CENTER,
                    HAlign::Left | HAlign::Fill | HAlign::Justify | HAlign::Distributed => Align2::LEFT_CENTER,
                    HAlign::General if numeric || matches!(cell.value, gridcraft_engine::core::Value::Bool(_)) => Align2::RIGHT_CENTER,
                    HAlign::General => Align2::LEFT_CENTER,
                };
                let pad = 4.0 * z;
                let anchor = match align {
                    Align2::CENTER_CENTER => pos2(x + w / 2.0, y + h / 2.0),
                    Align2::RIGHT_CENTER => pos2(x + w - pad, y + h / 2.0),
                    _ => pos2(x + pad, y + h / 2.0),
                };
                // Numbers stay in their cell; text may run over empty cells to the right.
                let clip = if numeric || align != Align2::LEFT_CENTER {
                    Rect::from_min_size(pos2(x, y), vec2(w, h))
                } else {
                    let mut right = x + w;
                    let mut next = c + 1;
                    while right < cells.right() && sheet.cell(CellRef { row: r, col: next }).is_none_or(|n| matches!(n.value, gridcraft_engine::core::Value::Empty) && n.formula.is_none()) {
                        right += sheet.col_width(next) * z;
                        next += 1;
                    }
                    Rect::from_min_max(pos2(x, y), pos2(right, y + h))
                };
                let tp = cp.with_clip_rect(clip.intersect(cells));
                let font = FontId::new(size, FontFamily::Proportional);
                let mut job = egui::text::LayoutJob::single_section(
                    text,
                    egui::TextFormat {
                        font_id: font,
                        color,
                        italics: st.font.italic,
                        underline: if st.font.underline != Default::default() { Stroke::new(1.0, color) } else { Stroke::NONE },
                        strikethrough: if st.font.strike { Stroke::new(1.0, color) } else { Stroke::NONE },
                        ..Default::default()
                    },
                );
                job.wrap.max_rows = 1;
                let galley = ui.fonts_mut(|f| f.layout_job(job));
                let pos = align.anchor_size(anchor, galley.size()).min;
                tp.galley(pos, galley.clone(), color);
                if st.font.bold {
                    tp.galley(pos + vec2(0.7 * z.max(1.0), 0.0), galley, color);
                }
            }
        }

        // Selection.
        let cell_rect = |c: CellRef| -> Rect {
            let x = cells.left() + (col_x(sheet, c.col) - self.scroll.x) * z;
            let y = cells.top() + (row_y(sheet, c.row) - self.scroll.y) * z;
            Rect::from_min_size(pos2(x, y), vec2(sheet.col_width(c.col) * z, sheet.row_height(c.row) * z))
        };
        for r in &sel.ranges {
            let a = cell_rect(r.start);
            let b = cell_rect(r.end);
            let area = a.union(b);
            if r.start != r.end {
                cp.rect_filled(area, 0.0, Color32::from_rgba_unmultiplied(0x14, 0x7a, 0x40, 28));
            }
            cp.rect_stroke(area, 0.0, Stroke::new(1.5, theme::ACCENT), StrokeKind::Inside);
        }
        let ar = cell_rect(sel.active);
        cp.rect_stroke(ar, 0.0, Stroke::new(2.5, theme::ACCENT), StrokeKind::Inside);
        // Fill handle dot, for the look of it (and a target for extending later).
        let last = sel.ranges.last().copied().unwrap_or(RangeRef { start: sel.active, end: sel.active });
        let corner = cell_rect(last.end).max;
        cp.circle_filled(corner, 4.5, theme::ACCENT);
        cp.circle_stroke(corner, 4.5, Stroke::new(1.5, Color32::WHITE));

        // Headers.
        let in_cols = |c: u32| sel.ranges.iter().any(|r| r.start.col.min(r.end.col) <= c && c <= r.start.col.max(r.end.col));
        let in_rows = |rw: u32| sel.ranges.iter().any(|r| r.start.row.min(r.end.row) <= rw && rw <= r.start.row.max(r.end.row));
        let ch = Rect::from_min_max(pos2(cells.left(), rect.top()), pos2(rect.right(), cells.top()));
        let hp = painter.with_clip_rect(ch);
        hp.rect_filled(ch, 0.0, theme::HEADER_BG);
        let hfont = FontId::new(12.5, FontFamily::Proportional);
        for &(c, x, w) in &cols {
            let r = Rect::from_min_size(pos2(x, ch.top()), vec2(w, HEADER_H));
            if in_cols(c) {
                hp.rect_filled(r, 0.0, theme::HEADER_SEL);
                hp.hline(r.x_range(), r.bottom() - 1.5, Stroke::new(3.0, theme::ACCENT));
            }
            hp.vline(x + w - 0.5, r.y_range(), Stroke::new(1.0, theme::GRIDLINE));
            hp.text(r.center(), Align2::CENTER_CENTER, gridcraft_engine::core::col_to_letters(c), hfont.clone(), theme::MUTED);
        }
        let rh = Rect::from_min_max(pos2(rect.left(), cells.top()), pos2(cells.left(), rect.bottom()));
        let rp = painter.with_clip_rect(rh);
        rp.rect_filled(rh, 0.0, theme::HEADER_BG);
        for &(r, y, h) in &rows {
            let b = Rect::from_min_size(pos2(rh.left(), y), vec2(HEADER_W, h));
            if in_rows(r) {
                rp.rect_filled(b, 0.0, theme::HEADER_SEL);
                rp.vline(b.right() - 1.5, b.y_range(), Stroke::new(3.0, theme::ACCENT));
            }
            rp.hline(b.x_range(), y + h - 0.5, Stroke::new(1.0, theme::GRIDLINE));
            rp.text(b.center(), Align2::CENTER_CENTER, (r + 1).to_string(), hfont.clone(), theme::MUTED);
        }
        let corner_box = Rect::from_min_size(rect.min, vec2(HEADER_W, HEADER_H));
        painter.rect_filled(corner_box, 0.0, theme::HEADER_BG);
        painter.hline(rect.x_range(), cells.top() - 0.5, Stroke::new(1.0, theme::GRIDLINE));
        painter.vline(cells.left() - 0.5, rect.y_range(), Stroke::new(1.0, theme::GRIDLINE));

        if resp.clicked() {
            if let Some(p) = resp.interact_pointer_pos() {
                return self.hit(p, cells, sheet, sel, &cols, &rows);
            }
        }
        GridAction::None
    }

    fn hit(&self, p: Pos2, cells: Rect, _sheet: &Sheet, sel: &Selection, cols: &[(u32, f32, f32)], rows: &[(u32, f32, f32)]) -> GridAction {
        let col = cols.iter().find(|(_, x, w)| p.x >= *x && p.x < x + w).map(|c| c.0);
        let row = rows.iter().find(|(_, y, h)| p.y >= *y && p.y < y + h).map(|r| r.0);
        if p.y < cells.top() && p.x >= cells.left() {
            return col.map_or(GridAction::None, |c| GridAction::Header { col: true, index: c });
        }
        if p.x < cells.left() && p.y >= cells.top() {
            return row.map_or(GridAction::None, |r| GridAction::Header { col: false, index: r });
        }
        match (col, row) {
            (Some(c), Some(r)) => {
                let cell = CellRef { row: r, col: c };
                GridAction::Tap { cell, again: cell == sel.active }
            }
            _ => GridAction::None,
        }
    }
}

/// Left edge of column `col`, in sheet points.
fn col_x(sheet: &Sheet, col: u32) -> f32 {
    (0..col).map(|c| sheet.col_width(c)).sum()
}

fn row_y(sheet: &Sheet, row: u32) -> f32 {
    (0..row).map(|r| sheet.row_height(r)).sum()
}

/// The first line whose far edge is past `offset`, and its start.
fn first_visible(offset: f32, size: impl Fn(u32) -> f32, max: u32) -> (u32, f32) {
    let mut at = 0.0;
    let mut i = 0;
    while i < max {
        let s = size(i);
        if at + s > offset {
            break;
        }
        at += s;
        i += 1;
    }
    (i, at)
}
