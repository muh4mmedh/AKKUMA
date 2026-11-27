//! GridCraft's green, sized for fingers.

use egui::{Color32, CornerRadius, FontFamily, FontId, Stroke, TextStyle, Vec2};

pub const ACCENT: Color32 = Color32::from_rgb(0x14, 0x7a, 0x40);
pub const ACCENT_LIGHT: Color32 = Color32::from_rgb(0xe3, 0xf3, 0xe8);
pub const HEADER_BG: Color32 = Color32::from_rgb(0xf3, 0xf4, 0xf6);
pub const HEADER_SEL: Color32 = Color32::from_rgb(0xd2, 0xec, 0xdb);
pub const GRIDLINE: Color32 = Color32::from_rgb(0xe1, 0xe3, 0xe6);
pub const TEXT: Color32 = Color32::from_rgb(0x1f, 0x23, 0x28);
pub const MUTED: Color32 = Color32::from_rgb(0x60, 0x66, 0x6e);

pub fn apply(ctx: &egui::Context) {
    ctx.set_visuals(egui::Visuals::light());
    ctx.global_style_mut(|s| {
        s.spacing.interact_size = Vec2::new(44.0, 44.0);
        s.spacing.button_padding = Vec2::new(12.0, 8.0);
        s.spacing.item_spacing = Vec2::new(6.0, 6.0);
        s.text_styles = [
            (TextStyle::Small, FontId::new(12.0, FontFamily::Proportional)),
            (TextStyle::Body, FontId::new(16.0, FontFamily::Proportional)),
            (TextStyle::Button, FontId::new(16.0, FontFamily::Proportional)),
            (TextStyle::Heading, FontId::new(20.0, FontFamily::Proportional)),
            (TextStyle::Monospace, FontId::new(15.0, FontFamily::Monospace)),
        ]
        .into();
        let v = &mut s.visuals;
        v.selection.bg_fill = ACCENT_LIGHT;
        v.selection.stroke = Stroke::new(1.5, ACCENT);
        v.widgets.inactive.corner_radius = CornerRadius::same(8);
        v.widgets.hovered.corner_radius = CornerRadius::same(8);
        v.widgets.active.corner_radius = CornerRadius::same(8);
        v.widgets.inactive.weak_bg_fill = Color32::TRANSPARENT;
        v.panel_fill = Color32::WHITE;
        v.window_corner_radius = CornerRadius::same(14);
        v.override_text_color = Some(TEXT);
        // Touch screens have no hover: keep scroll bars visible and thin.
        s.spacing.scroll = egui::style::ScrollStyle::thin();
    });
}
