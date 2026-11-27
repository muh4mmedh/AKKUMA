//! Phone-size screenshots of WordCraft Mobile and a typing round trip through the engine.
//! `cargo test --features desktop --test screens` writes PNGs to `screenshots/`.

use egui_kittest::Harness;
use serde_json::json;
use wordcraft_mobile::{PREVIEW_SIZE, WordApp};

fn shot(name: &str, setup: impl FnOnce(&mut WordApp, &egui::Context)) {
    let ctx = egui::Context::default();
    let mut app = WordApp::new(&ctx);
    setup(&mut app, &ctx);
    let mut h = Harness::builder()
        .with_size(PREVIEW_SIZE)
        .with_pixels_per_point(2.0)
        .wgpu()
        .build_ui_state(|ui, app: &mut WordApp| eframe::App::ui(app, ui, &mut eframe::Frame::_new_kittest()), app);
    h.run_steps(6);
    let img = h.render().expect("render");
    std::fs::create_dir_all("screenshots").unwrap();
    img.save(format!("screenshots/{name}.png")).unwrap();
}

#[test]
fn typing_goes_through_the_engine() {
    let ctx = egui::Context::default();
    let mut app = WordApp::new(&ctx);
    app.command("file.new", json!({"template": "blank"})).unwrap();
    app.type_text(&ctx, "Hello phone");
    app.backspace(&ctx);
    app.backspace(&ctx);
    app.type_text(&ctx, "ne!\nSecond line");
    let text = app.plain_text();
    assert!(text.contains("Hello phone!"), "{text:?}");
    assert!(text.contains("Second line"), "{text:?}");
    app.command("edit.undo", json!({})).unwrap();
}

#[test]
fn screenshots() {
    shot("01-handbook", |_, _| {});
    shot("02-new-letter-typing", |a, ctx| {
        a.command("file.new", json!({"template": "blank"})).unwrap();
        a.command("para.style", json!({"style": "Title"})).unwrap();
        a.type_text(ctx, "Notes from my phone\n");
        a.command("para.style", json!({"style": "Normal"})).unwrap();
        a.type_text(ctx, "WordCraft Mobile drives the real WordCraft engine: ");
        a.command("format.bold", json!({})).unwrap();
        a.type_text(ctx, "bold");
        a.command("format.bold", json!({})).unwrap();
        a.type_text(ctx, ", ");
        a.command("format.italic", json!({})).unwrap();
        a.type_text(ctx, "italic");
        a.command("format.italic", json!({})).unwrap();
        a.type_text(ctx, " and lists all work.\n");
        a.command("para.bullets", json!({})).unwrap();
        a.type_text(ctx, "Tap to place the caret\nType with the phone keyboard\nPinch to zoom");
        a.show_keyboard_button_on();
    });
    shot("03-paragraph-tab", |a, _| {
        a.command("file.new", json!({"template": "resume"})).unwrap();
        a.set_tab("paragraph");
    });
    shot("04-menu", |a, _| a.open_menu());
}

#[test]
fn save_and_reopen_docx() {
    let dir = std::env::temp_dir().join("wordcraft-mobile-test");
    let _ = std::fs::create_dir_all(&dir);
    let path = dir.join("phone.docx");
    let ctx = egui::Context::default();
    let mut app = WordApp::new(&ctx);
    app.command("file.new", json!({"template": "blank"})).unwrap();
    app.type_text(&ctx, "Saved on a phone");
    app.command("file.saveAs", json!({"path": path.to_string_lossy()})).unwrap();
    app.command("file.new", json!({"template": "blank"})).unwrap();
    app.command("file.open", json!({"path": path.to_string_lossy()})).unwrap();
    assert!(app.plain_text().contains("Saved on a phone"));
}
