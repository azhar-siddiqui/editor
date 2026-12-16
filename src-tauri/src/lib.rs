use std::{thread, time::Duration};
use tauri::Manager;

mod data_table;
mod tasks;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        // Data tables: native save dialog + file writes for export, and saved table preferences.
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .setup(|app| {
            // Demo database for the Tasks screen; opened on first use.
            let tasks_db = app.path().app_data_dir()?.join("tasks-demo.sqlite");
            app.manage(tasks::TasksDb::new(tasks_db));
            // The main window starts hidden and the frontend shows it after the first themed
            // paint (src/main.tsx). Safety net: show it anyway if that never happens.
            if let Some(window) = app.get_webview_window("main") {
                thread::spawn(move || {
                    thread::sleep(Duration::from_secs(3));
                    if !window.is_visible().unwrap_or(true) {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            tasks::get_tasks,
            tasks::get_task_ids,
            tasks::update_tasks,
            tasks::delete_tasks,
            tasks::duplicate_task
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
