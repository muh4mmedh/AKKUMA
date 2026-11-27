//! Phone-size screenshots of GridCraft Mobile, rendered with the real wgpu renderer.
//! `cargo test --test screens -- --nocapture` writes PNGs to `screenshots/`.

use egui_kittest::Harness;
use gridcraft_mobile::{GridApp, PREVIEW_SIZE};
use serde_json::json;

fn shot(name: &str, setup: impl FnOnce(&mut GridApp)) {
    let ctx = egui::Context::default();
    let mut app = GridApp::new(&ctx);
    setup(&mut app);
    let mut h = Harness::builder()
        .with_size(PREVIEW_SIZE)
        .with_pixels_per_point(2.0)
        .wgpu()
        .build_ui_state(|ui, app: &mut GridApp| {
            eframe::App::ui(app, ui, &mut eframe::Frame::_new_kittest());
        }, app);
    h.run_steps(4);
    let img = h.render().expect("render");
    std::fs::create_dir_all("screenshots").unwrap();
    img.save(format!("screenshots/{name}.png")).unwrap();
}

#[test]
fn screenshots() {
    shot("01-budget", |a| {
        a.command("selection.set", json!({"range": "B4"})).unwrap();
    });
    shot("02-editing-formula", |a| {
        a.command("selection.set", json!({"range": "D12"})).unwrap();
        a.start_editing("=SUM(B4:B11)");
    });
    shot("03-sales-number-tab", |a| {
        a.command("file.new", json!({"sample": "sales"})).unwrap();
        a.command("selection.set", json!({"range": "B2:E6", "active": "B2"})).unwrap();
        a.set_tab("number");
    });
    shot("04-menu", |a| a.open_menu());
}

#[test]
fn formulas_save_and_reopen_xlsx() {
    let dir = std::env::temp_dir().join("gridcraft-mobile-test");
    let _ = std::fs::create_dir_all(&dir);
    let path = dir.join("phone.xlsx");
    let ctx = egui::Context::default();
    let mut app = GridApp::new(&ctx);
    app.command("file.new", json!({})).unwrap();
    app.command("cell.set", json!({"cell": "A1", "input": "2"})).unwrap();
    app.command("cell.set", json!({"cell": "A2", "input": "40"})).unwrap();
    app.command("cell.set", json!({"cell": "A3", "input": "=SUM(A1:A2)"})).unwrap();
    assert_eq!(app.cell_text("A3"), "42");
    app.command("file.saveAs", json!({"path": path.to_string_lossy()})).unwrap();
    app.command("file.open", json!({"path": path.to_string_lossy()})).unwrap();
    assert_eq!(app.cell_text("A3"), "42");
}
