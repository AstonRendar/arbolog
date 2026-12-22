pub mod app;
pub mod editor;
pub mod notes;
pub mod preferences;
pub mod sync;

use std::sync::Arc;

use arbolog_notes::infrastructure::OsTrash;
use arbolog_sync::infrastructure::{
    GitHubClient, HostnameDeviceInfo, KeyringCredentialRepository, SystemClock,
};

use tauri::{AppHandle, Manager};

use crate::errors::ErrorView;
use crate::wiring::Arbolog;

pub type AppArbolog =
    Arbolog<KeyringCredentialRepository, SystemClock, HostnameDeviceInfo, OsTrash, GitHubClient>;

pub async fn blocking<T, F>(arbolog: &Arc<AppArbolog>, task: F) -> Result<T, ErrorView>
where
    T: Send + 'static,
    F: FnOnce(&AppArbolog) -> Result<T, ErrorView> + Send + 'static,
{
    let arbolog = Arc::clone(arbolog);
    tauri::async_runtime::spawn_blocking(move || task(&arbolog))
        .await
        .map_err(|error| ErrorView::unexpected(error.to_string()))?
}

pub fn expose_vault_files(app: &AppHandle, vault: &str) -> Result<(), ErrorView> {
    app.asset_protocol_scope()
        .allow_directory(vault, true)
        .map_err(|error| ErrorView::unexpected(error.to_string()))
}

pub fn percent_decode(text: &str) -> Option<String> {
    let bytes = text.as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] == b'%' {
            let hex = text.get(index + 1..index + 3)?;
            decoded.push(u8::from_str_radix(hex, 16).ok()?);
            index += 3;
        } else {
            decoded.push(bytes[index]);
            index += 1;
        }
    }
    String::from_utf8(decoded).ok()
}
