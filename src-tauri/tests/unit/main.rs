use std::path::Path;

use arbolog_lib::errors::{ErrorCode, ErrorView};
use arbolog_lib::watcher::visible_relative;
use arbolog_notes::application::error::NotesError;
use arbolog_sync::application::synchronize_vault::SynchronizeVaultError;
use arbolog_sync::domain::port::VersionControlError;

#[test]
fn reports_changed_notes_relative_to_the_vault() {
    // Arrange
    let root = Path::new("/vaults/notes");

    // Act
    let changed = visible_relative(root, Path::new("/vaults/notes/projects/plan.md"));

    // Assert
    assert_eq!(changed.as_deref(), Some("projects/plan.md"));
}

#[test]
fn ignores_hidden_and_outside_paths() {
    // Arrange
    let root = Path::new("/vaults/notes");
    let paths = [
        "/vaults/notes/.git/index",
        "/vaults/notes/.obsidian/workspace.json",
        "/elsewhere/plan.md",
        "/vaults/notes",
    ];

    // Act
    let changed: Vec<Option<String>> = paths
        .iter()
        .map(|path| visible_relative(root, Path::new(path)))
        .collect();

    // Assert
    assert_eq!(changed, vec![None, None, None, None]);
}

#[test]
fn maps_errors_to_codes_without_user_facing_text() {
    // Arrange
    let errors: Vec<ErrorView> = vec![
        NotesError::VaultNotFound.into(),
        NotesError::InvalidMove.into(),
        SynchronizeVaultError::PushRejected.into(),
        SynchronizeVaultError::VersionControl(VersionControlError::AuthenticationRequired).into(),
        VersionControlError::Network("timeout".to_string()).into(),
    ];

    // Act
    let codes: Vec<ErrorCode> = errors.iter().map(|error| error.code).collect();

    // Assert
    assert_eq!(
        codes,
        vec![
            ErrorCode::VaultNotFound,
            ErrorCode::InvalidMove,
            ErrorCode::PushRejected,
            ErrorCode::AuthRequired,
            ErrorCode::Network,
        ]
    );
}

#[test]
fn carries_the_affected_path_as_a_parameter() {
    // Arrange
    let path = arbolog_notes::domain::value_object::VaultPath::parse("ideas.md").expect("valid");

    // Act
    let error: ErrorView = NotesError::AlreadyExists(path).into();

    // Assert
    assert_eq!(
        error.params.get("path").map(String::as_str),
        Some("ideas.md")
    );
}

#[test]
fn maps_every_version_control_failure() {
    // Arrange
    let path = arbolog_sync::domain::value_object::TrackedPath::parse("big.bin").expect("valid");
    let errors = vec![
        VersionControlError::NotARepository,
        VersionControlError::AuthenticationRequired,
        VersionControlError::AuthenticationFailed,
        VersionControlError::Network("down".to_string()),
        VersionControlError::FileTooLarge(path.clone()),
        VersionControlError::PathNotFound(path),
        VersionControlError::BranchNotFound(
            arbolog_sync::domain::value_object::BranchName::parse("develop").expect("valid"),
        ),
        VersionControlError::Backend("boom".to_string()),
    ];

    // Act
    let codes: Vec<ErrorCode> = errors
        .into_iter()
        .map(|error| ErrorView::from(error).code)
        .collect();

    // Assert
    assert_eq!(
        codes,
        vec![
            ErrorCode::NotARepository,
            ErrorCode::AuthRequired,
            ErrorCode::AuthFailed,
            ErrorCode::Network,
            ErrorCode::FileTooLarge,
            ErrorCode::NotFound,
            ErrorCode::NotFound,
            ErrorCode::Unexpected,
        ]
    );
}

#[test]
fn maps_every_notes_failure() {
    // Arrange
    let path = arbolog_notes::domain::value_object::VaultPath::parse("a.md").expect("valid");
    let errors = vec![
        NotesError::InvalidVaultRoot("x".to_string()),
        NotesError::InvalidPath("x".to_string()),
        NotesError::EmptyQuery,
        NotesError::NotFound(path),
        NotesError::Storage("disk".to_string()),
        NotesError::InvalidBase("views".to_string()),
        NotesError::InvalidProperty("a".to_string()),
    ];

    // Act
    let codes: Vec<ErrorCode> = errors
        .into_iter()
        .map(|error| ErrorView::from(error).code)
        .collect();

    // Assert
    assert_eq!(
        codes,
        vec![
            ErrorCode::InvalidPath,
            ErrorCode::InvalidPath,
            ErrorCode::EmptyQuery,
            ErrorCode::NotFound,
            ErrorCode::Io,
            ErrorCode::InvalidBase,
            ErrorCode::InvalidProperty,
        ]
    );
}

#[test]
fn maps_preferences_and_credential_failures() {
    // Arrange
    use arbolog_preferences::application::error::PreferencesError;
    use arbolog_sync::domain::port::CredentialStoreError;
    let errors: Vec<ErrorView> = vec![
        PreferencesError::InvalidLocale("fr".to_string()).into(),
        PreferencesError::InvalidAutoSync(9999).into(),
        PreferencesError::InvalidVaultPath("x".to_string()).into(),
        PreferencesError::Storage("disk".to_string()).into(),
        CredentialStoreError("locked".to_string()).into(),
    ];

    // Act
    let codes: Vec<ErrorCode> = errors.iter().map(|error| error.code).collect();

    // Assert
    assert_eq!(
        codes,
        vec![
            ErrorCode::InvalidPreference,
            ErrorCode::InvalidPreference,
            ErrorCode::InvalidPath,
            ErrorCode::Io,
            ErrorCode::CredentialsUnavailable,
        ]
    );
}

#[test]
fn maps_every_sign_in_failure() {
    // Arrange
    use arbolog_sync::application::complete_sign_in::CompleteSignInError;
    use arbolog_sync::application::list_authorized_repositories::ListAuthorizedRepositoriesError;
    use arbolog_sync::domain::port::{CredentialStoreError, HostingError};
    let errors: Vec<ErrorView> = vec![
        CompleteSignInError::Denied.into(),
        CompleteSignInError::Expired.into(),
        CompleteSignInError::Hosting(HostingError::Network("offline".to_string())).into(),
        CompleteSignInError::Credentials(CredentialStoreError("locked".to_string())).into(),
        ListAuthorizedRepositoriesError::SignInRequired.into(),
        ListAuthorizedRepositoriesError::Hosting(HostingError::Rejected).into(),
        ListAuthorizedRepositoriesError::Hosting(HostingError::Unexpected("odd".to_string()))
            .into(),
        ListAuthorizedRepositoriesError::Credentials(CredentialStoreError("locked".to_string()))
            .into(),
    ];

    // Act
    let codes: Vec<ErrorCode> = errors.iter().map(|error| error.code).collect();

    // Assert
    assert_eq!(
        codes,
        vec![
            ErrorCode::SignInDenied,
            ErrorCode::SignInExpired,
            ErrorCode::Network,
            ErrorCode::CredentialsUnavailable,
            ErrorCode::AuthRequired,
            ErrorCode::AuthFailed,
            ErrorCode::Unexpected,
            ErrorCode::CredentialsUnavailable,
        ]
    );
}

#[test]
fn maps_every_publication_failure() {
    // Arrange
    use arbolog_sync::application::preview_publication::PreviewPublicationError;
    use arbolog_sync::application::publish_vault::PublishVaultError;
    use arbolog_sync::domain::port::{CredentialStoreError, HostingError, VersionControlError};
    use arbolog_sync::domain::value_object::{
        InvalidRepositoryNameError, InvalidWorkingDirectoryError,
    };
    let relative = || InvalidWorkingDirectoryError("notes".to_string());
    let errors: Vec<ErrorView> = vec![
        PreviewPublicationError::InvalidWorkingDirectory(relative()).into(),
        PreviewPublicationError::VersionControl(VersionControlError::NotARepository).into(),
        PublishVaultError::InvalidWorkingDirectory(relative()).into(),
        PublishVaultError::InvalidName(InvalidRepositoryNameError("a b".to_string())).into(),
        PublishVaultError::SignInRequired.into(),
        PublishVaultError::AlreadyPublished.into(),
        PublishVaultError::Hosting(HostingError::NameTaken).into(),
        PublishVaultError::Hosting(HostingError::CreationNotAllowed).into(),
        PublishVaultError::VersionControl(VersionControlError::NotARepository).into(),
        PublishVaultError::Credentials(CredentialStoreError("locked".to_string())).into(),
    ];

    // Act
    let codes: Vec<ErrorCode> = errors.iter().map(|error| error.code).collect();

    // Assert
    assert_eq!(
        codes,
        vec![
            ErrorCode::InvalidPath,
            ErrorCode::NotARepository,
            ErrorCode::InvalidPath,
            ErrorCode::InvalidRepositoryName,
            ErrorCode::AuthRequired,
            ErrorCode::AlreadyPublished,
            ErrorCode::RepositoryNameTaken,
            ErrorCode::RepositoryCreationNotAllowed,
            ErrorCode::NotARepository,
            ErrorCode::CredentialsUnavailable,
        ]
    );
}

#[test]
fn a_flush_request_completes_when_the_editor_acknowledges_it() {
    // Arrange
    let coordinator = std::sync::Arc::new(arbolog_lib::flush::FlushCoordinator::default());
    let acknowledger = std::sync::Arc::clone(&coordinator);

    // Act
    let acknowledged = coordinator.request(
        move |id| {
            std::thread::spawn(move || acknowledger.acknowledge(id));
        },
        1,
        std::time::Duration::from_secs(5),
    );

    // Assert
    assert!(acknowledged);
}

#[test]
fn a_flush_request_gives_up_when_nobody_answers() {
    // Arrange
    let coordinator = arbolog_lib::flush::FlushCoordinator::default();

    // Act
    let acknowledged = coordinator.request(|_| {}, 1, std::time::Duration::from_millis(20));

    // Assert
    assert!(!acknowledged);
}

#[test]
fn a_flush_request_waits_for_every_window() {
    // Arrange
    let coordinator = std::sync::Arc::new(arbolog_lib::flush::FlushCoordinator::default());
    let acknowledger = std::sync::Arc::clone(&coordinator);

    // Act
    let only_one = coordinator.request(
        move |id| acknowledger.acknowledge(id),
        2,
        std::time::Duration::from_millis(50),
    );
    let both_answer = std::sync::Arc::clone(&coordinator);
    let both = coordinator.request(
        move |id| {
            both_answer.acknowledge(id);
            both_answer.acknowledge(id);
        },
        2,
        std::time::Duration::from_secs(5),
    );

    // Assert
    assert!(!only_one);
    assert!(both);
}

#[test]
fn acknowledging_an_unknown_request_is_harmless() {
    // Arrange
    let coordinator = arbolog_lib::flush::FlushCoordinator::default();

    // Act
    coordinator.acknowledge(42);

    // Assert
    assert!(!coordinator.request(|_| {}, 1, std::time::Duration::from_millis(1)));
}

#[test]
fn desktop_opens_any_folder_and_mobile_keeps_vaults_in_app_storage() {
    // Arrange
    let data = std::path::Path::new("/data/arbolog");

    // Act
    let desktop = arbolog_lib::platform::capabilities(false, data);
    let mobile = arbolog_lib::platform::capabilities(true, data);

    // Assert
    assert!(desktop.can_open_folders);
    assert!(desktop.can_print);
    assert!(desktop.can_open_windows);
    assert_eq!(desktop.managed_vaults_folder, None);
    assert_eq!(desktop.version, env!("CARGO_PKG_VERSION"));
    assert_eq!(
        desktop.system,
        format!("{} {}", std::env::consts::OS, std::env::consts::ARCH)
    );
    assert!(!mobile.can_open_folders);
    assert!(!mobile.can_print);
    assert!(!mobile.can_open_windows);
    assert_eq!(
        mobile.managed_vaults_folder,
        Some(data.join("vaults").display().to_string())
    );
}

#[test]
fn an_activity_created_by_android_gets_the_main_window_under_its_own_label() {
    // Arrange
    let main = tauri::utils::config::WindowConfig {
        title: "Arbolog".to_string(),
        ..Default::default()
    };

    // Act
    let window = arbolog_lib::activity::window_for(&main, 42);

    // Assert
    assert_ne!(window.label, main.label);
    assert_eq!(
        window,
        tauri::utils::config::WindowConfig {
            label: "main-42".to_string(),
            ..main
        }
    );
}

#[test]
fn the_window_of_an_activity_has_the_permissions_of_the_main_window() {
    // Arrange
    let capability: serde_json::Value =
        serde_json::from_str(include_str!("../../capabilities/default.json")).expect("valid");
    let windows = capability["windows"].as_array().expect("windows");

    // Act
    let allowed = windows.contains(&"main-*".into());

    // Assert
    assert!(allowed);
}
