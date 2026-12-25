pub mod activity;
pub mod commands;
pub mod errors;
pub mod flush;
pub mod github_app;
pub mod platform;
pub mod scheduler;
pub mod view_models;
pub mod watcher;
pub mod wiring;

use std::sync::Arc;

use arbolog_notes::infrastructure::OsTrash;
use arbolog_sync::infrastructure::{
    GitHubClient, GitHubEndpoints, HostnameDeviceInfo, KeyringCredentialRepository, SystemClock,
};
use tauri::Manager;

use crate::commands::{app as app_commands, editor, notes, preferences, sync, AppArbolog};
use crate::flush::FlushCoordinator;
use crate::watcher::VaultWatcher;
use crate::wiring::Arbolog;

const PREFERENCES_FILE: &str = "preferences.json";
const SNAPSHOTS_FOLDER: &str = "snapshots";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let result = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .setup(|app| {
            #[cfg(any(target_os = "linux", windows))]
            register_arbolog_links(app);
            #[cfg(target_os = "android")]
            arbolog_sync::infrastructure::SystemCertificates::trust_android_store();
            let preferences_file = app.path().app_config_dir()?.join(PREFERENCES_FILE);
            let snapshots_folder = app.path().app_data_dir()?.join(SNAPSHOTS_FOLDER);
            let arbolog: Arc<AppArbolog> = Arc::new(Arbolog::new(
                preferences_file,
                snapshots_folder,
                KeyringCredentialRepository::new(&app.config().identifier),
                SystemClock,
                HostnameDeviceInfo,
                OsTrash,
                GitHubClient::new(github_app::CLIENT_ID, GitHubEndpoints::default()),
            ));
            app.manage(Arc::clone(&arbolog));
            let flush = Arc::new(FlushCoordinator::default());
            app.manage(Arc::clone(&flush));
            app.manage(VaultWatcher::default());
            scheduler::spawn(app.handle().clone(), arbolog, flush);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_commands::app_capabilities,
            app_commands::app_print,
            notes::notes_open_vault,
            notes::notes_create_vault,
            notes::notes_list_entries,
            notes::notes_read_note,
            notes::notes_save_note,
            notes::notes_create_note,
            notes::notes_create_base,
            notes::notes_create_canvas,
            notes::notes_read_canvas,
            notes::notes_save_canvas,
            notes::notes_create_folder,
            notes::notes_rename_entry,
            notes::notes_merge_note,
            notes::notes_delete_entry,
            notes::notes_delete_vault,
            notes::notes_list_vaults,
            notes::notes_search,
            notes::notes_read_base,
            notes::notes_save_base,
            notes::notes_query_base,
            notes::notes_add_note_to_base,
            notes::notes_edit_base_view,
            notes::notes_query_embedded_base,
            notes::notes_resolve_files,
            notes::notes_save_attachment,
            notes::notes_read_properties,
            notes::notes_write_properties,
            notes::notes_list_properties,
            notes::notes_set_note_property,
            notes::notes_list_tags,
            notes::notes_list_bookmarks,
            notes::notes_add_bookmark,
            notes::notes_remove_bookmark,
            notes::notes_move_bookmark,
            notes::notes_list_templates,
            notes::notes_insert_template,
            notes::notes_rename_property,
            notes::notes_get_properties_display,
            notes::notes_set_properties_display,
            notes::notes_get_editor_settings,
            notes::notes_set_editor_setting,
            notes::notes_get_files_and_links,
            notes::notes_set_files_and_links,
            notes::notes_get_appearance,
            notes::notes_set_appearance,
            notes::notes_read_snippet,
            notes::notes_get_hotkeys,
            notes::notes_set_hotkeys,
            notes::notes_get_pinned_commands,
            notes::notes_set_pinned_commands,
            notes::notes_set_property_type,
            notes::notes_find_backlinks,
            notes::notes_graph,
            notes::notes_list_snapshots,
            notes::notes_read_snapshot,
            notes::notes_find_unlinked_mentions,
            notes::notes_find_outgoing_mentions,
            notes::notes_link_mention,
            notes::notes_write_link,
            notes::notes_resolve_links,
            notes::notes_list_workspaces,
            notes::notes_save_workspace,
            notes::notes_load_workspace,
            notes::notes_delete_workspace,
            notes::notes_list_outgoing_links,
            notes::notes_follow_link,
            notes::notes_open_daily_note,
            notes::notes_create_unique_note,
            sync::sync_synchronize,
            sync::sync_get_status,
            sync::sync_list_branches,
            sync::sync_switch_branch,
            sync::sync_init_repository,
            sync::sync_connect_remote,
            sync::sync_preview_publication,
            sync::sync_publish_vault,
            sync::sync_list_remote_branches,
            sync::sync_clone_repository,
            sync::sync_list_note_history,
            sync::sync_read_note_revision,
            sync::sync_store_access_token,
            sync::sync_has_access_token,
            sync::sync_get_credential_kind,
            sync::sync_start_sign_in,
            sync::sync_poll_sign_in,
            sync::sync_sign_out,
            sync::sync_list_authorized_repositories,
            preferences::preferences_get,
            preferences::preferences_update,
            preferences::preferences_forget_vault,
            preferences::preferences_remember_command,
            editor::editor_flush_completed,
        ])
        .build(tauri::generate_context!());
    match result {
        Ok(app) => app.run(on_run_event),
        Err(error) => {
            eprintln!("Arbolog failed to start: {error}");
            std::process::exit(1);
        }
    }
}

#[cfg(target_os = "android")]
fn on_run_event(app: &tauri::AppHandle, event: tauri::RunEvent) {
    if let tauri::RunEvent::ActivityRequested { activity_id, .. } = event {
        if let Err(error) = activity::attach_window(app, activity_id) {
            eprintln!("Android activity left without a window: {error}");
        }
    }
}

#[cfg(not(target_os = "android"))]
fn on_run_event(_: &tauri::AppHandle, _: tauri::RunEvent) {}

#[cfg(any(target_os = "linux", windows))]
fn register_arbolog_links(app: &tauri::App) {
    use tauri_plugin_deep_link::DeepLinkExt;
    if let Err(error) = app.deep_link().register_all() {
        eprintln!("arbolog:// links not registered: {error}");
    }
}
