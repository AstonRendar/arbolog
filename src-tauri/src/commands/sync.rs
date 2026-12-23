use std::sync::Arc;

use tauri::{AppHandle, Emitter, Manager, State};

use super::{blocking, expose_vault_files, AppArbolog};
use crate::errors::ErrorView;
use crate::flush::{FlushCoordinator, FlushRequestView, FLUSH_REQUESTED, FLUSH_TIMEOUT};
use crate::view_models::{
    AuthorizedRepositoriesView, BranchListView, CredentialKindView, HostedRepositoryView,
    PublicationPreviewView, RemoteBranchesView, RepositoryStatusView, RevisionView,
    SignInProgressView, SignInView, SyncReportView, VaultView,
};
use crate::watcher::VaultWatcher;

pub const SYNC_STARTED: &str = "sync://started";
pub const SYNC_FINISHED: &str = "sync://finished";
pub const SYNC_FAILED: &str = "sync://failed";

pub fn synchronize_and_notify(
    app: &AppHandle,
    arbolog: &AppArbolog,
    flush: &FlushCoordinator,
    synchronize: impl FnOnce(&AppArbolog) -> Result<SyncReportView, ErrorView>,
) -> Result<SyncReportView, ErrorView> {
    flush.request(
        |id| {
            let _ = app.emit(FLUSH_REQUESTED, FlushRequestView { id });
        },
        app.webview_windows().len(),
        FLUSH_TIMEOUT,
    );
    let _ = app.emit(SYNC_STARTED, ());
    let result = synchronize(arbolog);
    let _ = match &result {
        Ok(report) => app.emit(SYNC_FINISHED, report),
        Err(error) => app.emit(SYNC_FAILED, error),
    };
    result
}

#[tauri::command]
pub async fn sync_synchronize(
    app: AppHandle,
    arbolog: State<'_, Arc<AppArbolog>>,
    flush: State<'_, Arc<FlushCoordinator>>,
    message: Option<String>,
) -> Result<SyncReportView, ErrorView> {
    let flush = Arc::clone(&flush);
    blocking(&arbolog, move |arbolog| {
        synchronize_and_notify(&app, arbolog, &flush, |arbolog| {
            arbolog.synchronize(message)
        })
    })
    .await
}

#[tauri::command]
pub async fn sync_get_status(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<RepositoryStatusView, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.repository_status()).await
}

#[tauri::command]
pub async fn sync_list_branches(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<BranchListView, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.list_branches()).await
}

#[tauri::command]
pub async fn sync_switch_branch(
    arbolog: State<'_, Arc<AppArbolog>>,
    branch: String,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.switch_branch(&branch)).await
}

#[tauri::command]
pub async fn sync_init_repository(arbolog: State<'_, Arc<AppArbolog>>) -> Result<(), ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.init_repository()).await
}

#[tauri::command]
pub async fn sync_preview_publication(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<PublicationPreviewView, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.preview_publication()).await
}

#[tauri::command]
pub async fn sync_publish_vault(
    arbolog: State<'_, Arc<AppArbolog>>,
    name: String,
    private: bool,
) -> Result<HostedRepositoryView, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.publish_vault(&name, private)
    })
    .await
}

#[tauri::command]
pub async fn sync_connect_remote(
    arbolog: State<'_, Arc<AppArbolog>>,
    url: String,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.connect_remote(&url)).await
}

#[tauri::command]
pub async fn sync_list_remote_branches(
    arbolog: State<'_, Arc<AppArbolog>>,
    url: String,
) -> Result<RemoteBranchesView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.remote_branches(&url)).await
}

#[tauri::command]
pub async fn sync_clone_repository(
    app: AppHandle,
    arbolog: State<'_, Arc<AppArbolog>>,
    watcher: State<'_, VaultWatcher>,
    url: String,
    branch: Option<String>,
    parent: String,
) -> Result<VaultView, ErrorView> {
    let vault = blocking(&arbolog, move |arbolog| {
        arbolog.clone_repository(&url, branch.as_deref(), &parent)
    })
    .await?;
    expose_vault_files(&app, &vault.path)?;
    watcher.watch(app, &vault.path)?;
    Ok(vault)
}

#[tauri::command]
pub async fn sync_list_note_history(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
) -> Result<Vec<RevisionView>, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.note_history(&path)).await
}

#[tauri::command]
pub async fn sync_read_note_revision(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
    commit: String,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.note_revision(&path, &commit)
    })
    .await
}

#[tauri::command]
pub async fn sync_store_access_token(
    arbolog: State<'_, Arc<AppArbolog>>,
    token: String,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.store_access_token(&token)).await
}

#[tauri::command]
pub async fn sync_has_access_token(arbolog: State<'_, Arc<AppArbolog>>) -> Result<bool, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.has_access_token()).await
}

#[tauri::command]
pub async fn sync_get_credential_kind(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<CredentialKindView, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.credential_kind()).await
}

#[tauri::command]
pub async fn sync_start_sign_in(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<SignInView, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.start_sign_in()).await
}

#[tauri::command]
pub async fn sync_poll_sign_in(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<SignInProgressView, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.poll_sign_in()).await
}

#[tauri::command]
pub async fn sync_sign_out(arbolog: State<'_, Arc<AppArbolog>>) -> Result<(), ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.sign_out()).await
}

#[tauri::command]
pub async fn sync_list_authorized_repositories(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<AuthorizedRepositoriesView, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.authorized_repositories()).await
}
