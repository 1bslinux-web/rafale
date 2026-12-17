// Tauri application setup; main.rs only calls `run`.
mod commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            commands::app_version,
            commands::desktop_info,
            commands::config_dir,
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Rafale");
}
