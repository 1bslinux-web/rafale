// Tauri application setup; main.rs only calls `run`.
mod commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            commands::app_version,
            commands::read_store,
            commands::write_store,
            commands::delete_store,
            commands::set_aside_store,
            commands::active_keyboard_layout,
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Rafale");
}
