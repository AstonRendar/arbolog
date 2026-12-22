use std::sync::Arc;

use tauri::State;

use super::{blocking, AppArbolog};
use crate::errors::ErrorView;
use crate::view_models::PreferencesView;

#[tauri::command]
pub async fn preferences_get(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<PreferencesView, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.preferences()).await
}

#[tauri::command]
pub async fn preferences_update(
    arbolog: State<'_, Arc<AppArbolog>>,
    locale: Option<String>,
    theme: String,
    auto_sync_minutes: u32,
    sync_mode: String,
) -> Result<PreferencesView, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.update_preferences(locale, &theme, auto_sync_minutes, &sync_mode)
    })
    .await
}

#[tauri::command]
pub async fn preferences_forget_vault(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
) -> Result<PreferencesView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.forget_vault(&path)).await
}

#[tauri::command]
pub async fn preferences_remember_command(
    arbolog: State<'_, Arc<AppArbolog>>,
    id: String,
) -> Result<PreferencesView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.remember_command(&id)).await
}
