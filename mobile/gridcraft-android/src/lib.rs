//! GridCraft Mobile: a touch-first front end for the GridCraft spreadsheet engine.
//!
//! The engine (`gridcraft-engine`) is used unchanged: every action on this screen is one of the
//! engine's commands (`cell.set`, `home.bold`, `formulas.autoSum`…), exactly as the desktop
//! ribbon, the CLI and MCP drive it. Only the interface is new: a phone layout with a formula
//! bar, a pinch-zoomable grid, a tabbed bottom toolbar and a sheet strip.

mod app;
mod grid;
pub mod platform;
mod theme;

pub use app::GridApp;

/// Phone-sized window for the desktop preview (a Pixel 8-class screen in logical points).
pub const PREVIEW_SIZE: [f32; 2] = [412.0, 892.0];

/// Runs the app in a desktop window, for development (`cargo run --features desktop`).
#[cfg(not(target_os = "android"))]
pub fn run_desktop() -> eframe::Result {
    let opts = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default().with_inner_size(PREVIEW_SIZE).with_title("GridCraft Mobile (preview)"),
        ..Default::default()
    };
    eframe::run_native("GridCraft Mobile", opts, Box::new(|cc| Ok(Box::new(GridApp::new(&cc.egui_ctx)))))
}

#[cfg(target_os = "android")]
#[unsafe(no_mangle)]
fn android_main(app: winit::platform::android::activity::AndroidApp) {
    android_logger::init_once(android_logger::Config::default().with_max_level(log::LevelFilter::Info).with_tag("gridcraft"));
    platform::init_android(&app);
    let opts = eframe::NativeOptions { android_app: Some(app), ..Default::default() };
    if let Err(e) = eframe::run_native("GridCraft", opts, Box::new(|cc| Ok(Box::new(GridApp::new(&cc.egui_ctx))))) {
        log::error!("GridCraft stopped: {e}");
    }
}
