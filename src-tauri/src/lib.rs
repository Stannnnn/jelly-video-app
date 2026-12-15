mod storage;
#[cfg(target_os = "windows")]
use std::path::PathBuf;
use tauri::{Manager, PhysicalSize, Size};
use tauri_plugin_window_state::StateFlags;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut context = tauri::generate_context!();

    #[cfg(target_os = "windows")]
    {
        if let Some(app_data_root) = std::env::var_os("APPDATA").map(PathBuf::from) {
            let app_data_dir = app_data_root.join(&context.config().identifier);
            let scrollbar_style = if storage::load_fluent_scrollbars_enabled(&app_data_dir) {
                tauri::utils::config::ScrollBarStyle::FluentOverlay
            } else {
                tauri::utils::config::ScrollBarStyle::Default
            };
            for window in &mut context.config_mut().app.windows {
                window.scroll_bar_style = scrollbar_style.clone();
            }
        } else {
            eprintln!("APPDATA is unavailable; using the default scrollbar style");
        }
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_window_state::Builder::new().with_state_flags(StateFlags::all() & !StateFlags::VISIBLE).build())
        .plugin(tauri_plugin_libmpv::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .manage(storage::DownloadManager::default())
        .setup(|app| {
            let window = app.get_webview_window("main").unwrap();

            if let Ok(Some(monitor)) = window.current_monitor() {
                let mon_size = monitor.size();

                let config = app.config();
                let win_cfg = &config.app.windows[0];

                let def_w = win_cfg.width as u32;
                let def_h = win_cfg.height as u32;
                let min_w = win_cfg.min_width.unwrap_or(600.0) as u32;
                let min_h = win_cfg.min_height.unwrap_or(600.0) as u32;

                let avail_w = (mon_size.width as f64 * 0.86) as u32;
                let avail_h = (mon_size.height as f64 * 0.86) as u32;

                let w = def_w.min(avail_w).max(min_w);
                let h = def_h.min(avail_h).max(min_h);

                let _ = window.set_size(Size::Physical(PhysicalSize { width: w, height: h }));

                if w < def_w || h < def_h {
                    let _ = window.center();
                }
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            storage::storage_save_track,
            storage::storage_get_track,
            storage::storage_has_track,
            storage::storage_has_tracks,
            storage::storage_remove_track,
            storage::storage_get_file_path,
            storage::storage_get_thumbnail,
            storage::storage_get_track_count,
            storage::storage_clear_all,
            storage::storage_get_page,
            storage::storage_search_items,
            storage::storage_get_stats,
            storage::storage_abort_downloads,
            storage::get_storage_path,
            storage::get_fluent_scrollbars_enabled,
            storage::set_fluent_scrollbars_enabled,
            storage::mpv_config_read,
            storage::mpv_config_write,
            storage::mpv_config_path,
        ])
        .run(context)
        .expect("error while running tauri application");
}
