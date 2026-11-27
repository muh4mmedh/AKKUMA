//! The GridCraft Mobile screen: title bar, formula bar, grid, status line, toolbar, sheet strip.

use std::path::PathBuf;

use egui::{Align, Color32, CornerRadius, Frame, Layout, Margin, RichText, Sense, Stroke, Vec2, vec2};
use gridcraft_engine::core::{CellRef, RangeRef};
use gridcraft_engine::{EngineError, Session, display};
use serde_json::{Value as Json, json};

use crate::grid::{GridAction, GridView};
use crate::{platform, theme};

#[derive(Clone, Copy, PartialEq, Eq)]
enum Tab {
    Home,
    Number,
    Edit,
    Cells,
}

enum Sheet {
    Menu,
    Open(Vec<PathBuf>),
    SaveAs { name: String, ext: &'static str },
    SheetOptions { index: usize, name: String },
}

pub struct GridApp {
    session: Session,
    grid: GridView,
    tab: Tab,
    /// The formula bar's text while the user is typing in it.
    edit: String,
    editing: bool,
    focus_edit: bool,
    /// The cell and revision the formula bar text was taken from.
    synced: Option<(u64, usize, CellRef, u64)>,
    extend: bool,
    sheet: Option<Sheet>,
    toast: Option<(String, f64)>,
    reveal: bool,
    themed: bool,
}

const FILLS: [(&str, &str); 7] = [
    ("none", "No fill"),
    ("#FFF2CC", "Yellow"),
    ("#E2EFDA", "Green"),
    ("#DDEBF7", "Blue"),
    ("#FCE4D6", "Orange"),
    ("#F8CBAD", "Red"),
    ("#EDEDED", "Grey"),
];
const FONT_COLORS: [&str; 6] = ["#000000", "#C00000", "#147A40", "#1F4E79", "#7030A0", "#BF8F00"];

impl GridApp {
    pub fn new(ctx: &egui::Context) -> Self {
        theme::apply(ctx);
        let mut session = Session::new();
        let _ = session.execute("file.new", json!({"sample": "budget"}));
        if session.active().is_none() {
            session.new_workbook();
        }
        GridApp {
            session,
            grid: GridView::new(),
            tab: Tab::Home,
            edit: String::new(),
            editing: false,
            focus_edit: false,
            synced: None,
            extend: false,
            sheet: None,
            toast: None,
            reveal: false,
            themed: false,
        }
    }

    /// Runs an engine command; errors become a short message at the bottom of the screen.
    fn run(&mut self, ctx: &egui::Context, id: &str, params: Json) -> Option<Json> {
        match self.session.execute(id, params.clone()) {
            Ok(v) => Some(v),
            Err(EngineError::Confirm(_)) => {
                let mut p = params;
                if let Some(o) = p.as_object_mut() {
                    o.insert("overwrite".into(), Json::Bool(true));
                }
                self.run(ctx, id, p)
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

    fn active_cell(&self) -> CellRef {
        self.session.active().map_or_else(CellRef::default, |d| d.selection.active)
    }

    fn select(&mut self, ctx: &egui::Context, cell: CellRef) {
        let sel = self.session.active().map(|d| d.selection.clone()).unwrap_or_default();
        if self.extend {
            let range = RangeRef { start: sel.anchor, end: cell };
            let _ = self.run(ctx, "selection.set", json!({"range": format!("{}:{}", sel.anchor.a1(), cell.a1()), "active": sel.anchor.a1()}));
            let _ = range;
        } else {
            let _ = self.run(ctx, "selection.set", json!({"range": cell.a1()}));
        }
    }

    fn commit(&mut self, ctx: &egui::Context, down: bool) {
        if !self.editing {
            return;
        }
        let at = self.active_cell();
        let input = self.edit.clone();
        self.editing = false;
        if self.run(ctx, "cell.set", json!({"cell": at.a1(), "input": input})).is_some() && down {
            let next = CellRef { row: at.row + 1, col: at.col };
            let _ = self.run(ctx, "selection.set", json!({"range": next.a1()}));
            self.reveal = true;
        }
        self.synced = None;
    }

    fn sync_formula_bar(&mut self) {
        let Some(d) = self.session.active() else { return };
        let key = (d.uid, d.wb.active_sheet(), d.selection.active, d.revision);
        if self.editing || self.synced == Some(key) {
            return;
        }
        if let Some(sh) = d.wb.sheet(d.wb.active_sheet()) {
            self.edit = display::edit_text(&d.wb, sh, d.selection.active);
        }
        self.synced = Some(key);
    }

    fn title(&self) -> String {
        self.session.active().map_or_else(|| "GridCraft".into(), |d| d.display_title())
    }

    fn save(&mut self, ctx: &egui::Context) {
        let has_path = self.session.active().is_some_and(|d| d.path.is_some());
        if has_path {
            if self.run(ctx, "file.save", json!({})).is_some() {
                self.say(ctx, "Saved");
            }
        } else {
            let name = self.title().trim_end_matches(".xlsx").trim_end_matches('*').trim().to_string();
            self.sheet = Some(Sheet::SaveAs { name: if name.is_empty() { "Book".into() } else { name }, ext: "xlsx" });
        }
    }

    fn top_bar(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        Frame::new().fill(theme::ACCENT).inner_margin(Margin::symmetric(6, 4)).show(ui, |ui| {
            ui.set_width(ui.available_width());
            ui.horizontal(|ui| {
                ui.visuals_mut().override_text_color = Some(Color32::WHITE);
                if ui.add(egui::Button::new(RichText::new("☰").size(22.0)).frame(false).min_size(vec2(44.0, 44.0))).clicked() {
                    self.sheet = Some(Sheet::Menu);
                }
                let room = (ui.available_width() - 3.0 * 50.0).max(40.0);
                ui.scope(|ui| {
                    ui.set_max_width(room);
                    ui.add(egui::Label::new(RichText::new(self.title()).size(18.0).strong().color(Color32::WHITE)).truncate());
                });
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    if icon(ui, "💾", true).clicked() {
                        self.commit(&ctx, false);
                        self.save(&ctx);
                    }
                    let can_redo = self.session.active().is_some_and(|d| !d.redo.is_empty());
                    let can_undo = self.session.active().is_some_and(|d| !d.undo.is_empty());
                    if icon(ui, "⟳", can_redo).clicked() {
                        let _ = self.run(&ctx, "edit.redo", json!({}));
                    }
                    if icon(ui, "⟲", can_undo).clicked() {
                        self.editing = false;
                        let _ = self.run(&ctx, "edit.undo", json!({}));
                    }
                });
            });
        });
    }

    fn formula_bar(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        Frame::new().fill(Color32::WHITE).inner_margin(Margin::symmetric(8, 6)).stroke(Stroke::new(1.0, theme::GRIDLINE)).show(ui, |ui| {
            ui.set_width(ui.available_width());
            ui.horizontal(|ui| {
                let at = self.active_cell().a1();
                Frame::new().fill(theme::HEADER_BG).corner_radius(CornerRadius::same(6)).inner_margin(Margin::symmetric(8, 8)).show(ui, |ui| {
                    ui.set_min_width(44.0);
                    ui.label(RichText::new(at).strong().color(theme::ACCENT));
                });
                ui.label(RichText::new("fx").italics().color(theme::MUTED));
                let buttons = if self.editing { 2.0 * 44.0 + 12.0 } else { 0.0 };
                let te = egui::TextEdit::singleline(&mut self.edit)
                    .hint_text("Type a value or =formula")
                    .desired_width(ui.available_width() - buttons)
                    .margin(Margin::symmetric(6, 8))
                    .return_key(Some(egui::KeyboardShortcut::new(egui::Modifiers::NONE, egui::Key::Enter)));
                let r = ui.add(te);
                if self.focus_edit {
                    r.request_focus();
                    self.focus_edit = false;
                }
                if r.changed() || r.gained_focus() {
                    self.editing = true;
                }
                if r.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter)) {
                    self.commit(&ctx, true);
                }
                if self.editing {
                    if icon_colored(ui, "✔", theme::ACCENT).clicked() {
                        self.commit(&ctx, false);
                        ui.memory_mut(|m| m.surrender_focus(r.id));
                    }
                    if icon_colored(ui, "✖", theme::MUTED).clicked() {
                        self.editing = false;
                        self.synced = None;
                        ui.memory_mut(|m| m.surrender_focus(r.id));
                    }
                }
            });
            if self.editing {
                // The characters a phone keyboard hides behind extra taps.
                ui.horizontal_wrapped(|ui| {
                    ui.spacing_mut().item_spacing = vec2(4.0, 4.0);
                    for k in ["=", "SUM(", "AVERAGE(", "(", ")", ":", ",", "+", "-", "*", "/", "$", "%"] {
                        if ui.add(egui::Button::new(RichText::new(k).monospace()).min_size(vec2(36.0, 34.0)).fill(theme::HEADER_BG)).clicked() {
                            self.edit.push_str(k);
                            self.focus_edit = true;
                        }
                    }
                });
            }
        });
    }

    fn status_line(&mut self, ui: &mut egui::Ui) {
        let Some(d) = self.session.active() else { return };
        let Some(sh) = d.wb.sheet(d.wb.active_sheet()) else { return };
        let many = d.selection.ranges.iter().any(|r| r.start != r.end) || d.selection.ranges.len() > 1;
        Frame::new().fill(theme::HEADER_BG).inner_margin(Margin::symmetric(10, 3)).show(ui, |ui| {
            ui.set_width(ui.available_width());
            ui.spacing_mut().interact_size.y = 20.0;
            ui.horizontal(|ui| {
                let small = |t: String| RichText::new(t).size(13.0).color(theme::MUTED);
                if many {
                    let s = display::stats(sh, &d.selection.ranges);
                    if s.numeric > 0 {
                        ui.label(small(format!("Sum {}", fmt_num(s.sum))));
                        if let Some(a) = s.average {
                            ui.label(small(format!("Avg {}", fmt_num(a))));
                        }
                    }
                    ui.label(small(format!("Count {}", s.count)));
                } else {
                    ui.label(small(if self.extend { "Tap a cell to extend the selection".into() } else { "Tap a cell · tap again to type · pinch to zoom".into() }));
                }
            });
        });
    }

    fn toolbar(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        Frame::new().fill(Color32::WHITE).stroke(Stroke::new(1.0, theme::GRIDLINE)).inner_margin(Margin::symmetric(4, 4)).show(ui, |ui| {
            ui.set_width(ui.available_width());
            egui::ScrollArea::horizontal().id_salt("tools").show(ui, |ui| {
                ui.horizontal(|ui| {
                    ui.spacing_mut().item_spacing = vec2(2.0, 0.0);
                    let fmt = self.active_format();
                    match self.tab {
                        Tab::Home => {
                            if toggle(ui, RichText::new("B").strong().size(18.0), fmt.0).clicked() {
                                let _ = self.run(&ctx, "home.bold", json!({}));
                            }
                            if toggle(ui, RichText::new("I").italics().size(18.0), fmt.1).clicked() {
                                let _ = self.run(&ctx, "home.italic", json!({}));
                            }
                            if toggle(ui, RichText::new("U").underline().size(18.0), fmt.2).clicked() {
                                let _ = self.run(&ctx, "home.underline", json!({}));
                            }
                            ui.separator();
                            for (label, id) in [("⬅", "home.alignLeft"), ("↔", "home.alignCenter"), ("➡", "home.alignRight")] {
                                if tool(ui, label).clicked() {
                                    let _ = self.run(&ctx, id, json!({}));
                                }
                            }
                            if tool(ui, "Wrap").clicked() {
                                let _ = self.run(&ctx, "home.wrapText", json!({}));
                            }
                            if tool(ui, "Merge").clicked() {
                                let _ = self.run(&ctx, "home.mergeCenter", json!({}));
                            }
                            ui.separator();
                            if tool(ui, "A+").clicked() {
                                let _ = self.run(&ctx, "home.increaseFontSize", json!({}));
                            }
                            if tool(ui, "A−").clicked() {
                                let _ = self.run(&ctx, "home.decreaseFontSize", json!({}));
                            }
                            ui.separator();
                            for (hex, name) in FILLS {
                                if swatch(ui, hex, name, false).clicked() {
                                    let _ = self.run(&ctx, "home.fillColor", json!({"color": hex}));
                                }
                            }
                            ui.separator();
                            for hex in FONT_COLORS {
                                if swatch(ui, hex, "Text colour", true).clicked() {
                                    let _ = self.run(&ctx, "home.fontColor", json!({"color": hex}));
                                }
                            }
                        }
                        Tab::Number => {
                            for (label, id) in [
                                ("$ Currency", "home.accounting"),
                                ("% Percent", "home.percent"),
                                (", Comma", "home.comma"),
                                (".0 More", "home.increaseDecimal"),
                                (".0 Less", "home.decreaseDecimal"),
                            ] {
                                if tool(ui, label).clicked() {
                                    let _ = self.run(&ctx, id, json!({}));
                                }
                            }
                        }
                        Tab::Edit => {
                            for (label, id) in [
                                ("Σ AutoSum", "formulas.autoSum"),
                                ("Cut", "edit.cut"),
                                ("Copy", "edit.copy"),
                                ("Paste", "edit.paste"),
                                ("Clear", "edit.clearContents"),
                                ("Fill ↓", "edit.fillDown"),
                                ("Sort A→Z", "data.sortAscending"),
                                ("Sort Z→A", "data.sortDescending"),
                            ] {
                                if tool(ui, label).clicked() {
                                    self.commit(&ctx, false);
                                    if self.run(&ctx, id, json!({})).is_some() && id == "edit.copy" {
                                        self.say(&ctx, "Copied. Select a cell and tap Paste.");
                                    }
                                }
                            }
                        }
                        Tab::Cells => {
                            for (label, id) in [
                                ("+ Row", "home.insertRows"),
                                ("− Row", "home.deleteRows"),
                                ("+ Column", "home.insertColumns"),
                                ("− Column", "home.deleteColumns"),
                            ] {
                                if tool(ui, label).clicked() {
                                    let _ = self.run(&ctx, id, json!({}));
                                }
                            }
                            ui.separator();
                            if toggle(ui, RichText::new("Select range"), self.extend).clicked() {
                                self.extend = !self.extend;
                            }
                        }
                    }
                });
            });
            ui.horizontal(|ui| {
                let w = (ui.available_width() - 3.0 * ui.spacing().item_spacing.x) / 4.0;
                for (t, label) in [(Tab::Home, "Home"), (Tab::Number, "Number"), (Tab::Edit, "Edit"), (Tab::Cells, "Cells")] {
                    let on = self.tab == t;
                    let b = egui::Button::new(RichText::new(label).size(14.0).color(if on { theme::ACCENT } else { theme::MUTED }).strong())
                        .fill(if on { theme::ACCENT_LIGHT } else { Color32::TRANSPARENT })
                        .min_size(vec2(w, 36.0));
                    if ui.add(b).clicked() {
                        self.tab = t;
                    }
                }
            });
        });
    }

    fn sheet_strip(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        let Some(d) = self.session.active() else { return };
        let names: Vec<String> = d.wb.sheets.iter().map(|s| s.name.clone()).collect();
        let active = d.wb.active_sheet();
        Frame::new().fill(theme::HEADER_BG).inner_margin(Margin::symmetric(4, 4)).show(ui, |ui| {
            ui.set_width(ui.available_width());
            ui.horizontal(|ui| {
                if ui.add(egui::Button::new(RichText::new("+").size(20.0).strong()).min_size(vec2(40.0, 36.0))).clicked() {
                    let _ = self.run(&ctx, "home.insertSheet", json!({"before": names.len()}));
                }
                egui::ScrollArea::horizontal().id_salt("sheets").show(ui, |ui| {
                    ui.horizontal(|ui| {
                        for (i, n) in names.iter().enumerate() {
                            let on = i == active;
                            let b = egui::Button::new(RichText::new(n).color(if on { theme::ACCENT } else { theme::TEXT }).strong())
                                .fill(if on { Color32::WHITE } else { Color32::TRANSPARENT })
                                .stroke(if on { Stroke::new(1.0, theme::ACCENT) } else { Stroke::NONE })
                                .min_size(vec2(64.0, 36.0));
                            let r = ui.add(b);
                            if r.clicked() {
                                if on {
                                    self.sheet = Some(Sheet::SheetOptions { index: i, name: n.clone() });
                                } else {
                                    self.commit(&ctx, false);
                                    let _ = self.run(&ctx, "sheet.activate", json!({"sheet": i}));
                                    self.grid.scroll = Vec2::ZERO;
                                }
                            }
                            if r.long_touched() || r.secondary_clicked() {
                                self.sheet = Some(Sheet::SheetOptions { index: i, name: n.clone() });
                            }
                        }
                    });
                });
            });
        });
    }

    /// (bold, italic, underline) of the active cell.
    fn active_format(&self) -> (bool, bool, bool) {
        let Some(d) = self.session.active() else { return (false, false, false) };
        let Some(sh) = d.wb.sheet(d.wb.active_sheet()) else { return (false, false, false) };
        let st = d.wb.styles.get(sh.style_id(d.selection.active));
        (st.font.bold, st.font.italic, st.font.underline != Default::default())
    }

    fn sheets_ui(&mut self, ctx: &egui::Context) {
        let Some(sheet) = self.sheet.take() else { return };
        let mut keep = true;
        let mut next: Option<Sheet> = None;
        let title = match &sheet {
            Sheet::Menu => "GridCraft",
            Sheet::Open(_) => "Open",
            Sheet::SaveAs { .. } => "Save as",
            Sheet::SheetOptions { .. } => "Sheet",
        };
        let mut sheet = sheet;
        let screen = ctx.content_rect();
        egui::Modal::new(egui::Id::unique("grid-sheet")).show(ctx, |ui| {
            ui.set_width((screen.width() - 48.0).min(380.0));
            ui.heading(title);
            ui.add_space(4.0);
            match &mut sheet {
                Sheet::Menu => egui::ScrollArea::vertical().max_height(screen.height() * 0.75).show(ui, |ui| {
                    let item = |ui: &mut egui::Ui, t: &str| ui.add(egui::Button::new(RichText::new(t).size(17.0)).min_size(vec2(ui.available_width(), 46.0)).frame(false)).clicked();
                    if item(ui, "+  New blank workbook") {
                        let _ = self.run(ctx, "file.new", json!({}));
                        keep = false;
                    }
                    for (id, label) in [("budget", "Sample: Family budget"), ("sales", "Sample: Quarterly sales"), ("grades", "Sample: Class grades")] {
                        if item(ui, &format!("📊  {label}")) {
                            let _ = self.run(ctx, "file.new", json!({"sample": id}));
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
                        if self.sheet.is_some() {
                            next = self.sheet.take();
                        }
                    }
                    for (ext, label) in [("xlsx", "Save a copy (.xlsx)"), ("csv", "Export sheet as CSV"), ("pdf", "Export sheet as PDF")] {
                        if item(ui, &format!("📤  {label}")) {
                            let name = self.title().trim_end_matches('*').trim().trim_end_matches(".xlsx").to_string();
                            next = Some(Sheet::SaveAs { name, ext });
                        }
                    }
                    let docs = self.session.documents().len();
                    if docs > 1 {
                        ui.separator();
                        ui.label(RichText::new("Open workbooks").color(theme::MUTED));
                        let titles: Vec<String> = self.session.documents().iter().map(|d| d.display_title()).collect();
                        for (i, t) in titles.iter().enumerate() {
                            if item(ui, &format!("{}  {t}", if i == self.session.active_index() { "●" } else { "○" })) {
                                self.session.set_active(i);
                                self.synced = None;
                                keep = false;
                            }
                        }
                    }
                    ui.separator();
                    ui.label(RichText::new(format!("Files are kept in {}", platform::documents_dir().display())).size(12.0).color(theme::MUTED));
                }).inner,
                Sheet::Open(files) => {
                    if files.is_empty() {
                        ui.label("No saved workbooks yet. Save one first, then it shows up here.");
                    }
                    egui::ScrollArea::vertical().max_height(screen.height() * 0.6).show(ui, |ui| {
                        for f in files.iter() {
                            let name = f.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
                            if ui.add(egui::Button::new(RichText::new(format!("📊  {name}")).size(17.0)).min_size(vec2(ui.available_width(), 46.0)).frame(false)).clicked() {
                                if self.run(ctx, "file.open", json!({"path": f.to_string_lossy()})).is_some() {
                                    self.grid.scroll = Vec2::ZERO;
                                    self.synced = None;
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
                        if primary(ui, "Save").clicked() && !name.trim().is_empty() {
                            let path = platform::documents_dir().join(format!("{}.{ext}", name.trim()));
                            let id = if *ext == "xlsx" { "file.saveAs" } else { "file.saveAs" };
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
                Sheet::SheetOptions { index, name } => {
                    ui.add(egui::TextEdit::singleline(name).desired_width(f32::INFINITY).margin(Margin::symmetric(8, 10)));
                    let (i, n) = (*index, name.clone());
                    ui.horizontal(|ui| {
                        if primary(ui, "Rename").clicked() {
                            let _ = self.run(ctx, "sheet.rename", json!({"sheet": i, "name": n}));
                            keep = false;
                        }
                        if ui.button("Delete sheet").clicked() {
                            let _ = self.run(ctx, "home.deleteSheet", json!({"sheet": i}));
                            keep = false;
                        }
                        if ui.button("Close").clicked() {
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

impl eframe::App for GridApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        let ctx = ui.ctx().clone();
        if !self.themed {
            theme::apply(&ctx);
            self.themed = true;
        }
        self.sync_formula_bar();
        let ppp = ctx.pixels_per_point();
        let insets = platform::insets(ctx.content_rect().size() * ppp);
        egui::Panel::top("status-gap").exact_size(insets.top / ppp).frame(Frame::new().fill(theme::ACCENT)).show(ui, |_| {});
        egui::Panel::top("title").frame(Frame::NONE).show(ui, |ui| self.top_bar(ui));
        egui::Panel::top("formula").frame(Frame::NONE).show(ui, |ui| self.formula_bar(ui));
        if insets.bottom > 0.0 {
            egui::Panel::bottom("keyboard-gap").exact_size(insets.bottom / ppp).frame(Frame::new().fill(theme::HEADER_BG)).show(ui, |_| {});
        }
        egui::Panel::bottom("sheets").frame(Frame::NONE).show(ui, |ui| self.sheet_strip(ui));
        egui::Panel::bottom("toolbar").frame(Frame::NONE).show(ui, |ui| self.toolbar(ui));
        egui::Panel::bottom("statusline").frame(Frame::NONE).show(ui, |ui| self.status_line(ui));
        egui::CentralPanel::no_frame().show(ui, |ui| {
            let Some(d) = self.session.active() else { return };
            let wb = d.wb.clone();
            let sel = d.selection.clone();
            let Some(sheet) = wb.sheet(wb.active_sheet()) else { return };
            if self.reveal {
                self.grid.reveal(sheet, sel.active, ui.available_size());
                self.reveal = false;
            }
            match self.grid.show(ui, &wb, sheet, &sel) {
                GridAction::Tap { cell, again } => {
                    self.commit(&ctx, false);
                    if again && !self.extend {
                        self.editing = true;
                        self.focus_edit = true;
                    } else {
                        self.select(&ctx, cell);
                    }
                }
                GridAction::Header { col, index } => {
                    self.commit(&ctx, false);
                    let a = gridcraft_engine::core::col_to_letters(index);
                    let range = if col { format!("{a}:{a}") } else { format!("{}:{}", index + 1, index + 1) };
                    let _ = self.run(&ctx, "selection.set", json!({"range": range}));
                }
                GridAction::None => {}
            }
        });
        self.sheets_ui(&ctx);
        if let Some((msg, until)) = self.toast.clone() {
            let now = ctx.input(|i| i.time);
            if now > until {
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

impl GridApp {
    /// For tests and screenshots: run a command as if from the UI.
    pub fn command(&mut self, id: &str, params: Json) -> Result<Json, String> {
        self.synced = None;
        self.session.execute(id, params).map_err(|e| e.to_string())
    }
    pub fn set_tab(&mut self, name: &str) {
        self.tab = match name {
            "number" => Tab::Number,
            "edit" => Tab::Edit,
            "cells" => Tab::Cells,
            _ => Tab::Home,
        };
    }
    pub fn start_editing(&mut self, text: &str) {
        self.edit = text.to_string();
        self.editing = true;
    }
    /// For tests: the displayed text of a cell on the active sheet.
    pub fn cell_text(&self, a1: &str) -> String {
        let Some(d) = self.session.active() else { return String::new() };
        let Some(sh) = d.wb.sheet(d.wb.active_sheet()) else { return String::new() };
        let Some(at) = CellRef::parse(a1) else { return String::new() };
        display::cell_text(&d.wb, sh, at)
    }
    pub fn open_menu(&mut self) {
        self.sheet = Some(Sheet::Menu);
    }
}

fn fmt_num(v: f64) -> String {
    if v.fract() == 0.0 && v.abs() < 1e15 { format!("{v:.0}") } else { format!("{v:.2}") }
}

fn icon(ui: &mut egui::Ui, s: &str, enabled: bool) -> egui::Response {
    ui.add_enabled(enabled, egui::Button::new(RichText::new(s).size(20.0).color(Color32::WHITE)).frame(false).min_size(vec2(44.0, 44.0)))
}

fn icon_colored(ui: &mut egui::Ui, s: &str, c: Color32) -> egui::Response {
    ui.add(egui::Button::new(RichText::new(s).size(18.0).color(c)).min_size(vec2(44.0, 40.0)))
}

fn tool(ui: &mut egui::Ui, s: &str) -> egui::Response {
    let r = ui.add(egui::Button::new(RichText::new(s).size(15.0)).fill(theme::HEADER_BG).min_size(vec2(44.0, 42.0)));
    ui.add_space(4.0);
    r
}

fn toggle(ui: &mut egui::Ui, t: RichText, on: bool) -> egui::Response {
    ui.add(egui::Button::new(t).fill(if on { theme::ACCENT_LIGHT } else { Color32::TRANSPARENT }).stroke(if on { Stroke::new(1.0, theme::ACCENT) } else { Stroke::NONE }).min_size(vec2(44.0, 44.0)))
}

fn primary(ui: &mut egui::Ui, s: &str) -> egui::Response {
    ui.add(egui::Button::new(RichText::new(s).color(Color32::WHITE).strong()).fill(theme::ACCENT).min_size(vec2(96.0, 42.0)))
}

fn swatch(ui: &mut egui::Ui, hex: &str, name: &str, text: bool) -> egui::Response {
    let (rect, r) = ui.allocate_exact_size(vec2(36.0, 44.0), Sense::click());
    let c = parse_hex(hex);
    let box_ = egui::Rect::from_center_size(rect.center(), vec2(26.0, 26.0));
    let p = ui.painter();
    if text {
        p.text(box_.center() - vec2(0.0, 3.0), egui::Align2::CENTER_CENTER, "A", egui::FontId::proportional(18.0), c.unwrap_or(theme::TEXT));
        p.rect_filled(egui::Rect::from_min_size(box_.left_bottom() - vec2(-3.0, 5.0), vec2(20.0, 4.0)), 1.0, c.unwrap_or(theme::TEXT));
    } else {
        p.rect_filled(box_, 6.0, c.unwrap_or(Color32::WHITE));
        p.rect_stroke(box_, 6.0, Stroke::new(1.0, theme::GRIDLINE), egui::StrokeKind::Inside);
        if c.is_none() {
            p.line_segment([box_.left_bottom(), box_.right_top()], Stroke::new(1.5, Color32::from_rgb(0xc0, 0, 0)));
        }
    }
    r.on_hover_text(name)
}

fn parse_hex(s: &str) -> Option<Color32> {
    let h = s.strip_prefix('#')?;
    let v = u32::from_str_radix(h, 16).ok()?;
    Some(Color32::from_rgb((v >> 16) as u8, (v >> 8) as u8, v as u8))
}
