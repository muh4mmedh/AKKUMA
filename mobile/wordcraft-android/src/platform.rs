//! The little the app needs from the operating system: where documents live and how much of the
//! screen the system bars and the soft keyboard cover.

use std::path::PathBuf;
use std::sync::OnceLock;

static DOCS: OnceLock<PathBuf> = OnceLock::new();

#[cfg(target_os = "android")]
static APP: OnceLock<winit::platform::android::activity::AndroidApp> = OnceLock::new();

#[cfg(target_os = "android")]
pub fn init_android(app: &winit::platform::android::activity::AndroidApp) {
    let base = app.internal_data_path().unwrap_or_else(|| PathBuf::from("/data/local/tmp"));
    let _ = DOCS.set(base.join("Documents"));
    let _ = APP.set(app.clone());
}

/// The folder documents are saved to and opened from (created on first use).
pub fn documents_dir() -> PathBuf {
    let dir = DOCS.get().cloned().unwrap_or_else(|| {
        std::env::var_os("WORDCRAFT_MOBILE_DOCS").map(PathBuf::from).unwrap_or_else(|| PathBuf::from("mobile-documents"))
    });
    let _ = std::fs::create_dir_all(&dir);
    dir
}

/// Documents in [`documents_dir`], newest first.
pub fn list_documents() -> Vec<PathBuf> {
    let mut files: Vec<(std::time::SystemTime, PathBuf)> = std::fs::read_dir(documents_dir())
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| {
            let p = e.path();
            matches!(p.extension().and_then(|x| x.to_str()).map(str::to_ascii_lowercase).as_deref(), Some("docx" | "odt" | "rtf" | "md" | "txt" | "html" | "doc"))
        })
        .map(|e| (e.metadata().and_then(|m| m.modified()).unwrap_or(std::time::UNIX_EPOCH), e.path()))
        .collect();
    files.sort_by(|a, b| b.0.cmp(&a.0));
    files.into_iter().map(|(_, p)| p).collect()
}

/// Screen insets in physical pixels (top: status bar, bottom: navigation bar or soft keyboard).
#[derive(Clone, Copy, Default, Debug)]
pub struct Insets {
    pub top: f32,
    pub bottom: f32,
}

#[cfg(target_os = "android")]
pub fn insets(screen_px: egui::Vec2) -> Insets {
    let Some(app) = APP.get() else { return Insets::default() };
    let r = app.content_rect();
    let top = r.top.max(0) as f32;
    let bottom = (screen_px.y - r.bottom as f32).max(0.0);
    Insets { top, bottom }
}

#[cfg(not(target_os = "android"))]
pub fn insets(_screen_px: egui::Vec2) -> Insets {
    Insets::default()
}
