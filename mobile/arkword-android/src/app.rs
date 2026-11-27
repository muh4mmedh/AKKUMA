//! The ArkWord screen: title bar, page view, formatting toolbar.

use std::path::PathBuf;

use egui::text::{CCursor, CCursorRange};
use egui::{Align, Color32, CornerRadius, Frame, Layout, Margin, RichText, Sense, Stroke, vec2};
use serde_json::{Value as Json, json};
use wordcraft_engine::Session;

use crate::docview::{DocAction, DocView};
use crate::{platform, theme};

#[derive(Clone, Copy, PartialEq, Eq)]
enum Tab {
    Font,
    Paragraph,
    Insert,
    Edit,
}

enum Sheet {
    Menu,
    Open(Vec<PathBuf>),
    SaveAs { name: String, ext: &'static str },
}

/// What the hidden keyboard field holds between keystrokes: whatever the keyboard adds after it
/// is typed text, and every character it loses is one Backspace.
const SENTINEL: &str = "§§";

pub struct WordApp {
    session: Session,
    view: DocView,
    tab: Tab,
    proxy: String,
    keyboard: bool,
    focus_keyboard: bool,
    extend: bool,
    sheet: Option<Sheet>,
    toast: Option<(String, f64)>,
    themed: bool,
}

const COLORS: [&str; 6] = ["000000", "C00000", "2B47B5", "147A40", "7030A0", "BF8F00"];
const HIGHLIGHTS: [(&str, &str); 5] = [("yellow", "#FFFF00"), ("brightGreen", "#00FF00"), ("turquoise", "#00FFFF"), ("pink", "#FF00FF"), ("none", "")];
const STYLES: [&str; 6] = ["Normal", "Title", "Heading 1", "Heading 2", "Heading 3", "Quote"];

impl WordApp {
    pub fn new(ctx: &egui::Context) -> Self {
        theme::apply(ctx);
        let mut session = Session::new(wordcraft_engine::sample::sample_document());
        session.file_name = Some("Open Studio Handbook.docx".into());
        session.dirty = false;
        WordApp {
            session,
            view: DocView::new(),
            tab: Tab::Font,
            proxy: SENTINEL.into(),
            keyboard: false,
            focus_keyboard: false,
            extend: false,
            sheet: None,
            toast: None,
            themed: false,
        }
    }

    fn run(&mut self, ctx: &egui::Context, id: &str, params: Json) -> Option<Json> {
        match self.session.run(id, &params) {
            Ok(v) => {
                self.view.follow = true;
                Some(v)
            }
            Err(e) => {
                self.say(ctx, e.to_string());
                None
            }
        }
    }

    fn say(&mut self, ctx: &egui::Context, msg: impl Into<String>) {
        self.toast = Some((msg.into(), ctx.input(|i| i.time) + 3.0));
    }

    fn title(&self) -> String {
        let name = self
            .session
            .file_name
            .clone()
            .or_else(|| self.session.path.as_ref().and_then(|p| p.file_name()).map(|n| n.to_string_lossy().to_string()))
            .unwrap_or_else(|| "Document".into());
        if self.session.dirty { format!("{name} •") } else { name }
    }

    fn base_name(&self) -> String {
        let t = self.title();
        let t = t.trim_end_matches(" •");
        t.rsplit_once('.').map_or(t, |(a, _)| a).to_string()
    }

    fn save(&mut self, ctx: &egui::Context) {
        if self.session.path.is_some() {
            if self.run(ctx, "file.save", json!({})).is_some() {
                self.say(ctx, "Saved");
            }
        } else {
            self.sheet = Some(Sheet::SaveAs { name: self.base_name(), ext: "docx" });
        }
    }

    /// Typed text from the hidden keyboard field becomes WordCraft commands.
    fn drain_keyboard(&mut self, ctx: &egui::Context) {
        if self.proxy == SENTINEL {
            return;
        }
        let typed = std::mem::replace(&mut self.proxy, SENTINEL.into());
        if let Some(rest) = typed.strip_prefix(SENTINEL) {
            let mut first = true;
            for part in rest.split('\n') {
                if !first {
                    let _ = self.run(ctx, "text.newParagraph", json!({}));
                }
                first = false;
                if !part.is_empty() {
                    let _ = self.run(ctx, "text.insert", json!({"text": part}));
                }
            }
        } else if SENTINEL.starts_with(typed.as_str()) {
            let lost = SENTINEL.chars().count() - typed.chars().count();
            for _ in 0..lost {
                let _ = self.run(ctx, "text.backspace", json!({}));
            }
        } else {
            // The keyboard replaced text around its cursor: keep whatever is new.
            let new: String = typed.chars().filter(|c| *c != '§').collect();
            if !new.is_empty() {
                let _ = self.run(ctx, "text.insert", json!({"text": new}));
            }
        }
    }

    fn hardware_keys(&mut self, ctx: &egui::Context) {
        use egui::Key;
        let keys: Vec<(Key, bool)> = ctx.input(|i| {
            [Key::ArrowLeft, Key::ArrowRight, Key::ArrowUp, Key::ArrowDown, Key::Home, Key::End, Key::Delete]
                .into_iter()
                .filter(|k| i.key_pressed(*k))
                .map(|k| (k, i.modifiers.shift))
                .collect()
        });
        for (k, shift) in keys {
            let id = match k {
                Key::ArrowLeft => "caret.left",
                Key::ArrowRight => "caret.right",
                Key::ArrowUp => "caret.up",
                Key::ArrowDown => "caret.down",
                Key::Home => "caret.home",
                Key::End => "caret.end",
                _ => "text.delete",
            };
            let _ = self.run(ctx, id, if id.starts_with("caret") { json!({"extend": shift}) } else { json!({}) });
        }
    }

    fn top_bar(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        Frame::new().fill(theme::ACCENT).inner_margin(Margin::symmetric(6, 4)).show(ui, |ui| {
            ui.set_width(ui.available_width());
            ui.horizontal(|ui| {
                if ui.add(egui::Button::new(RichText::new("☰").size(22.0).color(Color32::WHITE)).frame(false).min_size(vec2(44.0, 44.0))).clicked() {
                    self.sheet = Some(Sheet::Menu);
                }
                let room = (ui.available_width() - 3.0 * 50.0).max(40.0);
                ui.scope(|ui| {
                    ui.set_max_width(room);
                    ui.add(egui::Label::new(RichText::new(self.title()).size(18.0).strong().color(Color32::WHITE)).truncate());
                });
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    if icon(ui, "💾").clicked() {
                        self.save(&ctx);
                    }
                    if icon(ui, "⟳").clicked() {
                        let _ = self.run(&ctx, "edit.redo", json!({}));
                    }
                    if icon(ui, "⟲").clicked() {
                        let _ = self.run(&ctx, "edit.undo", json!({}));
                    }
                });
            });
        });
    }

    fn toolbar(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        let props = self.session.caret_props();
        let bold = props.bold.unwrap_or(false);
        let italic = props.italic.unwrap_or(false);
        let underline = props.underline.is_some_and(|u| u != wordcraft_doc::props::Underline::None);
        let strike = props.strike.unwrap_or(false);
        Frame::new().fill(Color32::WHITE).stroke(Stroke::new(1.0, theme::GRIDLINE)).inner_margin(Margin::symmetric(4, 4)).show(ui, |ui| {
            ui.set_width(ui.available_width());
            egui::ScrollArea::horizontal().id_salt("tools").show(ui, |ui| {
                ui.horizontal(|ui| {
                    ui.spacing_mut().item_spacing = vec2(4.0, 0.0);
                    match self.tab {
                        Tab::Font => {
                            if toggle(ui, RichText::new("B").strong().size(18.0), bold).clicked() {
                                let _ = self.run(&ctx, "format.bold", json!({}));
                            }
                            if toggle(ui, RichText::new("I").italics().size(18.0), italic).clicked() {
                                let _ = self.run(&ctx, "format.italic", json!({}));
                            }
                            if toggle(ui, RichText::new("U").underline().size(18.0), underline).clicked() {
                                let _ = self.run(&ctx, "format.underline", json!({}));
                            }
                            if toggle(ui, RichText::new("S").strikethrough().size(18.0), strike).clicked() {
                                let _ = self.run(&ctx, "format.strikethrough", json!({}));
                            }
                            ui.separator();
                            if tool(ui, "A+").clicked() {
                                let _ = self.run(&ctx, "format.growFont", json!({}));
                            }
                            if tool(ui, "A−").clicked() {
                                let _ = self.run(&ctx, "format.shrinkFont", json!({}));
                            }
                            ui.separator();
                            for hex in COLORS {
                                if swatch(ui, &format!("#{hex}"), true).clicked() {
                                    let _ = self.run(&ctx, "format.color", json!({"color": hex}));
                                }
                            }
                            ui.separator();
                            for (name, hex) in HIGHLIGHTS {
                                if swatch(ui, hex, false).clicked() {
                                    let _ = self.run(&ctx, "format.highlight", json!({"color": name}));
                                }
                            }
                        }
                        Tab::Paragraph => {
                            for (label, id) in [("⬅", "para.alignLeft"), ("↔", "para.alignCenter"), ("➡", "para.alignRight"), ("☰", "para.justify")] {
                                if tool(ui, label).clicked() {
                                    let _ = self.run(&ctx, id, json!({}));
                                }
                            }
                            ui.separator();
                            if tool(ui, "• List").clicked() {
                                let _ = self.run(&ctx, "para.bullets", json!({}));
                            }
                            if tool(ui, "1. List").clicked() {
                                let _ = self.run(&ctx, "para.numbering", json!({}));
                            }
                            ui.separator();
                            for st in STYLES {
                                if tool(ui, st).clicked() {
                                    let _ = self.run(&ctx, "para.style", json!({"style": st}));
                                }
                            }
                        }
                        Tab::Insert => {
                            if tool(ui, "▦ Table 3×3").clicked() {
                                let _ = self.run(&ctx, "insert.table", json!({"rows": 3, "cols": 3}));
                            }
                            if tool(ui, "Page break").clicked() {
                                let _ = self.run(&ctx, "text.pageBreak", json!({}));
                            }
                            for (label, id) in [("— Dash", "text.emDash"), ("… Ellipsis", "text.ellipsis"), ("© ", "text.copyright"), ("™ ", "text.trademark")] {
                                if tool(ui, label).clicked() {
                                    let _ = self.run(&ctx, id, json!({}));
                                }
                            }
                        }
                        Tab::Edit => {
                            for (label, id) in [("Cut", "edit.cut"), ("Copy", "edit.copy"), ("Paste", "edit.paste"), ("Select all", "select.all"), ("Word", "select.word"), ("Paragraph", "select.paragraph")] {
                                if tool(ui, label).clicked() {
                                    if self.run(&ctx, id, json!({})).is_some() && id == "edit.copy" {
                                        self.say(&ctx, "Copied");
                                    }
                                }
                            }
                            if toggle(ui, RichText::new("Select mode"), self.extend).clicked() {
                                self.extend = !self.extend;
                            }
                        }
                    }
                });
            });
            ui.horizontal(|ui| {
                let kb = 48.0;
                let w = (ui.available_width() - kb - 5.0 * ui.spacing().item_spacing.x - 2.0) / 4.0;
                for (t, label) in [(Tab::Font, "Font"), (Tab::Paragraph, "Paragraph"), (Tab::Insert, "Insert"), (Tab::Edit, "Edit")] {
                    let on = self.tab == t;
                    let b = egui::Button::new(RichText::new(label).size(14.0).color(if on { theme::ACCENT } else { theme::MUTED }).strong())
                        .fill(if on { theme::ACCENT_LIGHT } else { Color32::TRANSPARENT })
                        .min_size(vec2(w, 36.0));
                    if ui.add(b).clicked() {
                        self.tab = t;
                    }
                }
                let b = egui::Button::new(RichText::new("⌨").size(20.0).color(if self.keyboard { Color32::WHITE } else { theme::ACCENT }))
                    .fill(if self.keyboard { theme::ACCENT } else { theme::ACCENT_LIGHT })
                    .min_size(vec2(kb, 36.0));
                if ui.add(b).clicked() {
                    self.keyboard = !self.keyboard;
                    self.focus_keyboard = self.keyboard;
                }
            });
        });
    }

    fn sheets_ui(&mut self, ctx: &egui::Context) {
        let Some(mut sheet) = self.sheet.take() else { return };
        let mut keep = true;
        let mut next: Option<Sheet> = None;
        let title = match &sheet {
            Sheet::Menu => "ArkWord",
            Sheet::Open(_) => "Open",
            Sheet::SaveAs { .. } => "Save as",
        };
        let screen = ctx.content_rect();
        egui::Modal::new(egui::Id::unique("word-sheet")).show(ctx, |ui| {
            ui.set_width((screen.width() - 48.0).min(380.0));
            ui.heading(title);
            ui.add_space(4.0);
            let item = |ui: &mut egui::Ui, t: &str| ui.add(egui::Button::new(RichText::new(t).size(17.0)).min_size(vec2(ui.available_width(), 46.0)).frame(false)).clicked();
            match &mut sheet {
                Sheet::Menu => egui::ScrollArea::vertical().max_height(screen.height() * 0.75).show(ui, |ui| {
                    for (tpl, label) in [("blank", "+  New blank document"), ("letter", "✉  New letter"), ("resume", "👤  New résumé"), ("report", "📄  New report"), ("sample", "📖  Open the handbook sample")] {
                        if item(ui, label) {
                            if self.run(ctx, "file.new", json!({"template": tpl})).is_some() {
                                self.view.reset();
                            }
                            keep = false;
                        }
                    }
                    ui.separator();
                    if item(ui, "📂  Open…") {
                        next = Some(Sheet::Open(platform::list_documents()));
                    }
                    if item(ui, "💾  Save") {
                        keep = false;
                        self.save(ctx);
                        next = self.sheet.take();
                    }
                    for (ext, label) in [("docx", "Save a copy (.docx)"), ("odt", "Save as OpenDocument (.odt)"), ("md", "Save as Markdown (.md)"), ("pdf", "Export as PDF")] {
                        if item(ui, &format!("📤  {label}")) {
                            next = Some(Sheet::SaveAs { name: self.base_name(), ext });
                        }
                    }
                    ui.separator();
                    ui.label(RichText::new(format!("Files are kept in {}", platform::documents_dir().display())).size(12.0).color(theme::MUTED));
                }).inner,
                Sheet::Open(files) => {
                    if files.is_empty() {
                        ui.label("No saved documents yet. Save one first, then it shows up here.");
                    }
                    egui::ScrollArea::vertical().max_height(screen.height() * 0.6).show(ui, |ui| {
                        for f in files.iter() {
                            let name = f.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
                            if item(ui, &format!("📄  {name}")) {
                                if self.run(ctx, "file.open", json!({"path": f.to_string_lossy()})).is_some() {
                                    self.view.reset();
                                }
                                keep = false;
                            }
                        }
                    });
                }
                Sheet::SaveAs { name, ext } => {
                    ui.add(egui::TextEdit::singleline(name).hint_text("File name").desired_width(f32::INFINITY).margin(Margin::symmetric(8, 10)));
                    ui.label(RichText::new(format!(".{ext} in {}", platform::documents_dir().display())).size(12.0).color(theme::MUTED));
                    ui.horizontal(|ui| {
                        if primary(ui, if *ext == "pdf" { "Export" } else { "Save" }).clicked() && !name.trim().is_empty() {
                            let path = platform::documents_dir().join(format!("{}.{ext}", name.trim()));
                            let id = if *ext == "pdf" { "file.exportPdf" } else { "file.saveAs" };
                            if self.run(ctx, id, json!({"path": path.to_string_lossy()})).is_some() {
                                self.say(ctx, format!("Saved {}", path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default()));
                            }
                            keep = false;
                        }
                        if ui.button("Cancel").clicked() {
                            keep = false;
                        }
                    });
                }
            }
        });
        if ctx.input(|i| i.key_pressed(egui::Key::Escape)) {
            keep = false;
        }
        if let Some(n) = next {
            self.sheet = Some(n);
        } else if keep {
            self.sheet = Some(sheet);
        }
    }
}

impl eframe::App for WordApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        let ctx = ui.ctx().clone();
        if !self.themed {
            theme::apply(&ctx);
            self.themed = true;
        }
        let ppp = ctx.pixels_per_point();
        let insets = platform::insets(ctx.content_rect().size() * ppp);
        egui::Panel::top("status-gap").exact_size(insets.top / ppp).frame(Frame::new().fill(theme::ACCENT)).show(ui, |_| {});
        egui::Panel::top("title").frame(Frame::NONE).show(ui, |ui| self.top_bar(ui));
        if insets.bottom > 0.0 {
            egui::Panel::bottom("keyboard-gap").exact_size(insets.bottom / ppp).frame(Frame::new().fill(theme::HEADER_BG)).show(ui, |_| {});
        }
        egui::Panel::bottom("toolbar").frame(Frame::NONE).show(ui, |ui| self.toolbar(ui));
        egui::CentralPanel::no_frame().show(ui, |ui| {
            let full = ui.available_rect_before_wrap();
            match self.view.show(ui, &mut self.session, self.extend) {
                DocAction::Tap { page, x, y } => {
                    let _ = self.run(&ctx, "caret.set", json!({"page": page, "x": x, "y": y, "extend": self.extend}));
                    self.keyboard = true;
                    self.focus_keyboard = true;
                }
                DocAction::DoubleTap => {
                    let _ = self.run(&ctx, "select.word", json!({}));
                }
                DocAction::LongPress { page, x, y } => {
                    let _ = self.run(&ctx, "caret.set", json!({"page": page, "x": x, "y": y}));
                    let _ = self.run(&ctx, "select.word", json!({}));
                }
                DocAction::None => {}
            }
            // The hidden field the soft keyboard types into, kept at the caret so IME pop-ups
            // appear in the right place.
            let at = self.view.caret_screen.filter(|r| full.contains(r.center())).unwrap_or(egui::Rect::from_min_size(full.left_bottom() - vec2(0.0, 30.0), vec2(2.0, 20.0)));
            let id = egui::Id::unique("keyboard-proxy");
            let rect = egui::Rect::from_min_size(at.min, vec2(4.0, at.height().max(16.0)));
            let te = egui::TextEdit::multiline(&mut self.proxy)
                .id(id)
                .frame(Frame::NONE)
                .text_color(Color32::TRANSPARENT)
                .desired_rows(1)
                .desired_width(4.0)
                .lock_focus(true);
            // The field is only a keyboard receiver: hide its own cursor and selection, so the
            // only caret on screen is the document's.
            let r = ui
                .scope(|ui| {
                    let v = ui.visuals_mut();
                    v.text_cursor.stroke = Stroke::NONE;
                    v.selection.bg_fill = Color32::TRANSPARENT;
                    v.selection.stroke = Stroke::NONE;
                    ui.put(rect, te)
                })
                .inner
                .accessible_name("Document text");
            if self.focus_keyboard {
                r.request_focus();
                self.focus_keyboard = false;
            }
            if !self.keyboard && r.has_focus() {
                ui.memory_mut(|m| m.surrender_focus(id));
            }
            if r.lost_focus() {
                self.keyboard = false;
            }
            if r.has_focus() {
                self.hardware_keys(&ctx);
            }
            self.drain_keyboard(&ctx);
            if let Some(mut st) = egui::TextEdit::load_state(&ctx, id) {
                st.cursor.set_char_range(Some(CCursorRange::one(CCursor::new(SENTINEL.chars().count()))));
                st.store(&ctx, id);
            }
        });
        self.sheets_ui(&ctx);
        if let Some((msg, until)) = self.toast.clone() {
            if ctx.input(|i| i.time) > until {
                self.toast = None;
            } else {
                egui::Area::new(egui::Id::unique("toast")).anchor(egui::Align2::CENTER_BOTTOM, vec2(0.0, -150.0)).show(&ctx, |ui| {
                    Frame::new().fill(Color32::from_rgb(0x2b, 0x2f, 0x33)).corner_radius(CornerRadius::same(20)).inner_margin(Margin::symmetric(16, 10)).show(ui, |ui| {
                        ui.label(RichText::new(msg).color(Color32::WHITE));
                    });
                });
                ctx.request_repaint_after(std::time::Duration::from_millis(250));
            }
        }
    }
}

impl WordApp {
    /// For tests and screenshots: run a command as if from the UI.
    pub fn command(&mut self, id: &str, params: Json) -> Result<Json, String> {
        self.view.follow = true;
        self.session.run(id, &params).map(|v| v).map_err(|e| e.to_string())
    }
    /// For tests: what the soft keyboard would type.
    pub fn type_text(&mut self, ctx: &egui::Context, text: &str) {
        self.proxy = format!("{SENTINEL}{text}");
        self.drain_keyboard(ctx);
    }
    pub fn backspace(&mut self, ctx: &egui::Context) {
        self.proxy = SENTINEL.chars().take(1).collect();
        self.drain_keyboard(ctx);
    }
    pub fn plain_text(&self) -> String {
        self.session.doc.plain_text(wordcraft_doc::StoryRef::Body)
    }
    pub fn set_tab(&mut self, name: &str) {
        self.tab = match name {
            "paragraph" => Tab::Paragraph,
            "insert" => Tab::Insert,
            "edit" => Tab::Edit,
            _ => Tab::Font,
        };
    }
    pub fn open_menu(&mut self) {
        self.sheet = Some(Sheet::Menu);
    }
    pub fn show_keyboard_button_on(&mut self) {
        self.keyboard = true;
    }
}

fn icon(ui: &mut egui::Ui, s: &str) -> egui::Response {
    ui.add(egui::Button::new(RichText::new(s).size(20.0).color(Color32::WHITE)).frame(false).min_size(vec2(44.0, 44.0)))
}

fn tool(ui: &mut egui::Ui, s: &str) -> egui::Response {
    ui.add(egui::Button::new(RichText::new(s).size(15.0)).fill(theme::HEADER_BG).min_size(vec2(44.0, 42.0)))
}

fn toggle(ui: &mut egui::Ui, t: RichText, on: bool) -> egui::Response {
    ui.add(egui::Button::new(t).fill(if on { theme::ACCENT_LIGHT } else { Color32::TRANSPARENT }).stroke(if on { Stroke::new(1.0, theme::ACCENT) } else { Stroke::NONE }).min_size(vec2(44.0, 44.0)))
}

fn primary(ui: &mut egui::Ui, s: &str) -> egui::Response {
    ui.add(egui::Button::new(RichText::new(s).color(Color32::WHITE).strong()).fill(theme::ACCENT).min_size(vec2(96.0, 42.0)))
}

fn swatch(ui: &mut egui::Ui, hex: &str, text: bool) -> egui::Response {
    let (rect, r) = ui.allocate_exact_size(vec2(36.0, 44.0), Sense::click());
    let c = parse_hex(hex);
    let b = egui::Rect::from_center_size(rect.center(), vec2(26.0, 26.0));
    let p = ui.painter();
    if text {
        p.text(b.center() - vec2(0.0, 3.0), egui::Align2::CENTER_CENTER, "A", egui::FontId::proportional(18.0), c.unwrap_or(theme::TEXT));
        p.rect_filled(egui::Rect::from_min_size(b.left_bottom() - vec2(-3.0, 5.0), vec2(20.0, 4.0)), 1.0, c.unwrap_or(theme::TEXT));
    } else {
        p.rect_filled(b, 6.0, c.unwrap_or(Color32::WHITE));
        p.rect_stroke(b, 6.0, Stroke::new(1.0, theme::GRIDLINE), egui::StrokeKind::Inside);
        if c.is_none() {
            p.line_segment([b.left_bottom(), b.right_top()], Stroke::new(1.5, Color32::from_rgb(0xc0, 0, 0)));
        }
    }
    r
}

fn parse_hex(s: &str) -> Option<Color32> {
    let h = s.strip_prefix('#')?;
    let v = u32::from_str_radix(h, 16).ok()?;
    Some(Color32::from_rgb((v >> 16) as u8, (v >> 8) as u8, v as u8))
}
