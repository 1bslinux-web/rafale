// Commands callable from the interface through `invoke`.
//
// Tauri v2 capabilities only restrict plugin and core APIs; application commands defined
// here need no capability entry.

use serde::Serialize;
use tauri::Manager;

/// Application version (from tauri.conf.json `version`).
#[tauri::command]
pub fn app_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

/// Runtime information, used for diagnostics.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopInfo {
    pub os: String,
    pub arch: String,
    pub app_version: String,
    pub tauri_version: String,
}

#[tauri::command]
pub fn desktop_info(app: tauri::AppHandle) -> DesktopInfo {
    DesktopInfo {
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        app_version: app.package_info().version.to_string(),
        tauri_version: tauri::VERSION.to_string(),
    }
}

/// Per-user configuration directory where settings and history will be stored.
#[tauri::command]
pub fn config_dir(app: tauri::AppHandle) -> Result<String, String> {
    app.path()
        .app_config_dir()
        .map(|p| p.to_string_lossy().into_owned())
        .map_err(|e| e.to_string())
}
