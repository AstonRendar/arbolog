use std::collections::BTreeMap;

use arbolog_notes::application::error::NotesError;
use arbolog_preferences::application::error::PreferencesError;
use arbolog_sync::application::clone_repository::CloneRepositoryError;
use arbolog_sync::application::complete_sign_in::CompleteSignInError;
use arbolog_sync::application::connect_remote::ConnectRemoteError;
use arbolog_sync::application::get_repository_status::GetRepositoryStatusError;
use arbolog_sync::application::init_repository::InitRepositoryError;
use arbolog_sync::application::list_authorized_repositories::ListAuthorizedRepositoriesError;
use arbolog_sync::application::list_branches::ListBranchesError;
use arbolog_sync::application::list_note_history::ListNoteHistoryError;
use arbolog_sync::application::list_remote_branches::ListRemoteBranchesError;
use arbolog_sync::application::preview_publication::PreviewPublicationError;
use arbolog_sync::application::publish_vault::PublishVaultError;
use arbolog_sync::application::read_note_revision::ReadNoteRevisionError;
use arbolog_sync::application::store_access_token::StoreAccessTokenError;
use arbolog_sync::application::switch_branch::SwitchBranchError;
use arbolog_sync::application::synchronize_vault::SynchronizeVaultError;
use arbolog_sync::domain::port::{CredentialStoreError, HostingError, VersionControlError};
use serde::Serialize;
use ts_rs::TS;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ErrorCode {
    VaultNotOpen,
    VaultNotFound,
    InvalidPath,
    AlreadyExists,
    NotFound,
    InvalidMove,
    EmptyQuery,
    InvalidUrl,
    InvalidToken,
    InvalidPreference,
    InvalidBase,
    InvalidProperty,
    InvalidDate,
    InvalidBookmarks,
    InvalidSettings,
    InvalidCanvas,
    NotARepository,
    AlreadyARepository,
    AlreadyPublished,
    InvalidRepositoryName,
    RepositoryNameTaken,
    RepositoryCreationNotAllowed,
    AuthRequired,
    AuthFailed,
    Network,
    FileTooLarge,
    PushRejected,
    CredentialsUnavailable,
    SignInDenied,
    SignInExpired,
    Io,
    Unexpected,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct ErrorView {
    pub code: ErrorCode,
    pub params: BTreeMap<String, String>,
}

impl ErrorView {
    pub fn new(code: ErrorCode) -> Self {
        Self {
            code,
            params: BTreeMap::new(),
        }
    }

    pub fn with(code: ErrorCode, key: &str, value: impl Into<String>) -> Self {
        Self {
            code,
            params: BTreeMap::from([(key.to_string(), value.into())]),
        }
    }

    pub fn unexpected(detail: impl Into<String>) -> Self {
        Self::with(ErrorCode::Unexpected, "detail", detail)
    }
}

impl From<NotesError> for ErrorView {
    fn from(error: NotesError) -> Self {
        match error {
            NotesError::InvalidVaultRoot(path) | NotesError::InvalidPath(path) => {
                Self::with(ErrorCode::InvalidPath, "path", path)
            }
            NotesError::VaultNotFound => Self::new(ErrorCode::VaultNotFound),
            NotesError::EmptyQuery => Self::new(ErrorCode::EmptyQuery),
            NotesError::AlreadyExists(path) => {
                Self::with(ErrorCode::AlreadyExists, "path", path.as_str())
            }
            NotesError::NotFound(path) => Self::with(ErrorCode::NotFound, "path", path.as_str()),
            NotesError::SnapshotNotFound => Self::new(ErrorCode::NotFound),
            NotesError::InvalidMove => Self::new(ErrorCode::InvalidMove),
            NotesError::InvalidProperty(value) => {
                Self::with(ErrorCode::InvalidProperty, "value", value)
            }
            NotesError::InvalidDate(value) => Self::with(ErrorCode::InvalidDate, "value", value),
            NotesError::InvalidBookmarks(detail) => {
                Self::with(ErrorCode::InvalidBookmarks, "detail", detail)
            }
            NotesError::InvalidSettings(detail) => {
                Self::with(ErrorCode::InvalidSettings, "detail", detail)
            }
            NotesError::InvalidCanvas(detail) => {
                Self::with(ErrorCode::InvalidCanvas, "detail", detail)
            }
            NotesError::InvalidBase(detail) => Self::with(ErrorCode::InvalidBase, "detail", detail),
            NotesError::Storage(detail) => Self::with(ErrorCode::Io, "detail", detail),
        }
    }
}

impl From<VersionControlError> for ErrorView {
    fn from(error: VersionControlError) -> Self {
        match error {
            VersionControlError::NotARepository => Self::new(ErrorCode::NotARepository),
            VersionControlError::AuthenticationRequired => Self::new(ErrorCode::AuthRequired),
            VersionControlError::AuthenticationFailed => Self::new(ErrorCode::AuthFailed),
            VersionControlError::Network(detail) => {
                Self::with(ErrorCode::Network, "detail", detail)
            }
            VersionControlError::FileTooLarge(path) => {
                Self::with(ErrorCode::FileTooLarge, "path", path.as_str())
            }
            VersionControlError::PathNotFound(path) => {
                Self::with(ErrorCode::NotFound, "path", path.as_str())
            }
            VersionControlError::BranchNotFound(branch) => {
                Self::with(ErrorCode::NotFound, "path", branch.as_str())
            }
            VersionControlError::Backend(detail) => Self::unexpected(detail),
        }
    }
}

impl From<CredentialStoreError> for ErrorView {
    fn from(error: CredentialStoreError) -> Self {
        Self::with(ErrorCode::CredentialsUnavailable, "detail", error.0)
    }
}

impl From<HostingError> for ErrorView {
    fn from(error: HostingError) -> Self {
        match error {
            HostingError::Rejected => Self::new(ErrorCode::AuthFailed),
            HostingError::CreationNotAllowed => Self::new(ErrorCode::RepositoryCreationNotAllowed),
            HostingError::NameTaken => Self::new(ErrorCode::RepositoryNameTaken),
            HostingError::Network(detail) => Self::with(ErrorCode::Network, "detail", detail),
            HostingError::Unexpected(detail) => Self::unexpected(detail),
        }
    }
}

impl From<CompleteSignInError> for ErrorView {
    fn from(error: CompleteSignInError) -> Self {
        match error {
            CompleteSignInError::Denied => Self::new(ErrorCode::SignInDenied),
            CompleteSignInError::Expired => Self::new(ErrorCode::SignInExpired),
            CompleteSignInError::Hosting(error) => error.into(),
            CompleteSignInError::Credentials(error) => error.into(),
        }
    }
}

impl From<ListAuthorizedRepositoriesError> for ErrorView {
    fn from(error: ListAuthorizedRepositoriesError) -> Self {
        match error {
            ListAuthorizedRepositoriesError::SignInRequired => Self::new(ErrorCode::AuthRequired),
            ListAuthorizedRepositoriesError::Hosting(error) => error.into(),
            ListAuthorizedRepositoriesError::Credentials(error) => error.into(),
        }
    }
}

impl From<PreviewPublicationError> for ErrorView {
    fn from(error: PreviewPublicationError) -> Self {
        match error {
            PreviewPublicationError::InvalidWorkingDirectory(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            PreviewPublicationError::VersionControl(error) => error.into(),
        }
    }
}

impl From<PublishVaultError> for ErrorView {
    fn from(error: PublishVaultError) -> Self {
        match error {
            PublishVaultError::InvalidWorkingDirectory(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            PublishVaultError::InvalidName(error) => {
                Self::with(ErrorCode::InvalidRepositoryName, "value", error.0)
            }
            PublishVaultError::SignInRequired => Self::new(ErrorCode::AuthRequired),
            PublishVaultError::AlreadyPublished => Self::new(ErrorCode::AlreadyPublished),
            PublishVaultError::Hosting(error) => error.into(),
            PublishVaultError::VersionControl(error) => error.into(),
            PublishVaultError::Credentials(error) => error.into(),
        }
    }
}

impl From<PreferencesError> for ErrorView {
    fn from(error: PreferencesError) -> Self {
        match error {
            PreferencesError::InvalidLocale(value)
            | PreferencesError::InvalidTheme(value)
            | PreferencesError::InvalidSyncMode(value) => {
                Self::with(ErrorCode::InvalidPreference, "value", value)
            }
            PreferencesError::InvalidAutoSync(minutes) => {
                Self::with(ErrorCode::InvalidPreference, "value", minutes.to_string())
            }
            PreferencesError::InvalidVaultPath(path) => {
                Self::with(ErrorCode::InvalidPath, "path", path)
            }
            PreferencesError::Storage(detail) => Self::with(ErrorCode::Io, "detail", detail),
        }
    }
}

impl From<SynchronizeVaultError> for ErrorView {
    fn from(error: SynchronizeVaultError) -> Self {
        match error {
            SynchronizeVaultError::InvalidWorkingDirectory(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            SynchronizeVaultError::VersionControl(error) => error.into(),
            SynchronizeVaultError::Credentials(error) => error.into(),
            SynchronizeVaultError::PushRejected => Self::new(ErrorCode::PushRejected),
        }
    }
}

impl From<InitRepositoryError> for ErrorView {
    fn from(error: InitRepositoryError) -> Self {
        match error {
            InitRepositoryError::InvalidWorkingDirectory(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            InitRepositoryError::AlreadyARepository => Self::new(ErrorCode::AlreadyARepository),
            InitRepositoryError::VersionControl(error) => error.into(),
        }
    }
}

impl From<CloneRepositoryError> for ErrorView {
    fn from(error: CloneRepositoryError) -> Self {
        match error {
            CloneRepositoryError::InvalidWorkingDirectory(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            CloneRepositoryError::InvalidRemoteUrl(error) => {
                Self::with(ErrorCode::InvalidUrl, "url", error.0)
            }
            CloneRepositoryError::InvalidBranch(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            CloneRepositoryError::VersionControl(error) => error.into(),
            CloneRepositoryError::Credentials(error) => error.into(),
        }
    }
}

impl From<ListRemoteBranchesError> for ErrorView {
    fn from(error: ListRemoteBranchesError) -> Self {
        match error {
            ListRemoteBranchesError::InvalidRemoteUrl(error) => {
                Self::with(ErrorCode::InvalidUrl, "url", error.0)
            }
            ListRemoteBranchesError::VersionControl(error) => error.into(),
            ListRemoteBranchesError::Credentials(error) => error.into(),
        }
    }
}

impl From<ConnectRemoteError> for ErrorView {
    fn from(error: ConnectRemoteError) -> Self {
        match error {
            ConnectRemoteError::InvalidWorkingDirectory(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            ConnectRemoteError::InvalidRemoteUrl(error) => {
                Self::with(ErrorCode::InvalidUrl, "url", error.0)
            }
            ConnectRemoteError::NotARepository => Self::new(ErrorCode::NotARepository),
            ConnectRemoteError::VersionControl(error) => error.into(),
        }
    }
}

impl From<GetRepositoryStatusError> for ErrorView {
    fn from(error: GetRepositoryStatusError) -> Self {
        match error {
            GetRepositoryStatusError::InvalidWorkingDirectory(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            GetRepositoryStatusError::VersionControl(error) => error.into(),
        }
    }
}

impl From<ListNoteHistoryError> for ErrorView {
    fn from(error: ListNoteHistoryError) -> Self {
        match error {
            ListNoteHistoryError::InvalidWorkingDirectory(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            ListNoteHistoryError::InvalidPath(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            ListNoteHistoryError::VersionControl(error) => error.into(),
        }
    }
}

impl From<ReadNoteRevisionError> for ErrorView {
    fn from(error: ReadNoteRevisionError) -> Self {
        match error {
            ReadNoteRevisionError::InvalidWorkingDirectory(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            ReadNoteRevisionError::InvalidPath(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            ReadNoteRevisionError::InvalidCommitId(error) => {
                Self::with(ErrorCode::NotFound, "commit", error.0)
            }
            ReadNoteRevisionError::VersionControl(error) => error.into(),
        }
    }
}

impl From<StoreAccessTokenError> for ErrorView {
    fn from(error: StoreAccessTokenError) -> Self {
        match error {
            StoreAccessTokenError::InvalidToken(_) => Self::new(ErrorCode::InvalidToken),
            StoreAccessTokenError::Credentials(error) => error.into(),
        }
    }
}

impl From<ListBranchesError> for ErrorView {
    fn from(error: ListBranchesError) -> Self {
        match error {
            ListBranchesError::InvalidWorkingDirectory(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            ListBranchesError::VersionControl(error) => error.into(),
            ListBranchesError::Credentials(error) => error.into(),
        }
    }
}

impl From<SwitchBranchError> for ErrorView {
    fn from(error: SwitchBranchError) -> Self {
        match error {
            SwitchBranchError::InvalidWorkingDirectory(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            SwitchBranchError::InvalidBranch(error) => {
                Self::with(ErrorCode::InvalidPath, "path", error.0)
            }
            SwitchBranchError::VersionControl(error) => error.into(),
            SwitchBranchError::Credentials(error) => error.into(),
        }
    }
}
