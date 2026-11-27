//! WordCraft Mobile: a touch-first front end for the WordCraft word processor engine.
//!
//! The engine (`wordcraft-engine`) is used unchanged: every action on this screen is one of the
//! engine's commands (`text.insert`, `format.bold`, `para.style`…), exactly as the desktop
//! ribbon, the CLI and MCP drive it; pages are drawn by WordCraft's own rasteriser. Only the
//! interface is new: a phone layout with fit-to-width pages, tap-to-place caret and a toolbar.

mod app;
mod docview;
pub mod platform;
mod theme;

pub use app::WordApp;

/// Phone-sized window for the desktop preview (a Pixel 8-class screen in logical points).
pub const PREVIEW_SIZE: [f32; 2] = [412.0, 892.0];

/// Runs the app in a desktop window, for development (`cargo run --features desktop`).
#[cfg(not(target_os = "android"))]
pub fn run_desktop() -> eframe::Result {
    let opts = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default().with_inner_size(PREVIEW_SIZE).with_title("WordCraft Mobile (preview)"),
        ..Default::default()
    };
    eframe::run_native("WordCraft Mobile", opts, Box::new(|cc| Ok(Box::new(WordApp::new(&cc.egui_ctx)))))
}

#[cfg(target_os = "android")]
#[unsafe(no_mangle)]
fn android_main(app: winit::platform::android::activity::AndroidApp) {
    android_logger::init_once(android_logger::Config::default().with_max_level(log::LevelFilter::Info).with_tag("wordcraft"));
    platform::init_android(&app);
    let opts = eframe::NativeOptions { android_app: Some(app), ..Default::default() };
    if let Err(e) = eframe::run_native("WordCraft", opts, Box::new(|cc| Ok(Box::new(WordApp::new(&cc.egui_ctx))))) {
        log::error!("WordCraft stopped: {e}");
    }
}
