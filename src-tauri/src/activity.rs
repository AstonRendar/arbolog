use tauri::utils::config::WindowConfig;

/// The main window for an activity that Android creates on its own while the process is
/// alive. The window of the previous activity may still exist, so its label is taken.
pub fn window_for(main: &WindowConfig, activity_id: i32) -> WindowConfig {
    WindowConfig {
        label: format!("{}-{activity_id}", main.label),
        ..main.clone()
    }
}

/// Without a window of its own the new activity stays blank, and the app exits as soon as
/// the previous activity, the only one with a window, is destroyed.
#[cfg(target_os = "android")]
pub fn attach_window(app: &tauri::AppHandle, activity_id: i32) -> tauri::Result<()> {
    if let Some(main) = app.config().app.windows.first() {
        tauri::WebviewWindowBuilder::from_config(app, &window_for(main, activity_id))?
            .activity_id(activity_id)
            .build()?;
    }
    Ok(())
}
