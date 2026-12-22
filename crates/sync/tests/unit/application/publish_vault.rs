use arbolog_shared::application::use_case::UseCase;
use arbolog_sync::application::publish_vault::{
    PublishVault, PublishVaultError, PublishVaultRequest,
};
use arbolog_sync::domain::port::{
    CredentialStoreError, FolderContents, HostingError, VersionControlError,
};
use arbolog_sync::domain::value_object::{RepositoryName, TrackedPath};
use mockall::predicate::eq;

use crate::support::mocks::{MockCredentialStore, MockRepositoryHost, MockVersionControl};
use crate::support::mothers::{SessionMother, SyncMother, VAULT_DIR};

#[test]
fn turns_a_plain_folder_into_a_repository_of_the_account() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    given_a_plain_folder(&mut version_control);
    given_nothing_oversized(&mut version_control);
    expect_initialised(&mut version_control);
    expect_connected(&mut version_control);
    let mut host = MockRepositoryHost::new();
    expect_private_repository_created(&mut host);

    // Act
    let result = PublishVault::new(version_control, signed_in(), host).execute(request("notes"));

    // Assert
    assert_eq!(result, Ok(SessionMother::repository("me/notes")));
}

#[test]
fn keeps_the_history_of_a_local_repository() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    given_a_repository_with_remote(&mut version_control, false);
    given_nothing_oversized(&mut version_control);
    version_control.expect_init().never();
    expect_connected(&mut version_control);
    let mut host = MockRepositoryHost::new();
    expect_private_repository_created(&mut host);

    // Act
    let result = PublishVault::new(version_control, signed_in(), host).execute(request("notes"));

    // Assert
    assert_eq!(result, Ok(SessionMother::repository("me/notes")));
}

#[test]
fn refuses_a_vault_that_already_has_a_remote() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    given_a_repository_with_remote(&mut version_control, true);

    // Act
    let result =
        PublishVault::new(version_control, signed_in(), untouched_host()).execute(request("notes"));

    // Assert
    assert_eq!(result, Err(PublishVaultError::AlreadyPublished));
}

#[test]
fn creates_nothing_when_a_file_is_too_large() {
    // Arrange
    let video = TrackedPath::parse("video.mp4").expect("valid path");
    let mut version_control = MockVersionControl::new();
    given_a_plain_folder(&mut version_control);
    given_oversized(&mut version_control, vec![video.clone()]);

    // Act
    let result =
        PublishVault::new(version_control, signed_in(), untouched_host()).execute(request("notes"));

    // Assert
    assert_eq!(
        result,
        Err(PublishVaultError::VersionControl(
            VersionControlError::FileTooLarge(video)
        ))
    );
}

#[test]
fn asks_to_sign_in_first() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    given_a_plain_folder(&mut version_control);
    given_nothing_oversized(&mut version_control);
    let mut credentials = MockCredentialStore::new();
    credentials.expect_load().returning(|| Ok(None));

    // Act
    let result =
        PublishVault::new(version_control, credentials, untouched_host()).execute(request("notes"));

    // Assert
    assert_eq!(result, Err(PublishVaultError::SignInRequired));
}

#[test]
fn leaves_the_folder_alone_when_the_repository_is_not_created() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    given_a_plain_folder(&mut version_control);
    given_nothing_oversized(&mut version_control);
    version_control.expect_init().never();
    let mut host = MockRepositoryHost::new();
    host.expect_create_repository()
        .returning(|_, _, _| Err(HostingError::NameTaken));

    // Act
    let result = PublishVault::new(version_control, signed_in(), host).execute(request("notes"));

    // Assert
    assert_eq!(
        result,
        Err(PublishVaultError::Hosting(HostingError::NameTaken))
    );
}

#[test]
fn fails_when_the_credentials_cannot_be_read() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    given_a_plain_folder(&mut version_control);
    given_nothing_oversized(&mut version_control);
    let mut credentials = MockCredentialStore::new();
    credentials
        .expect_load()
        .returning(|| Err(CredentialStoreError("locked".to_string())));

    // Act
    let result =
        PublishVault::new(version_control, credentials, untouched_host()).execute(request("notes"));

    // Assert
    assert_eq!(
        result,
        Err(PublishVaultError::Credentials(CredentialStoreError(
            "locked".to_string()
        )))
    );
}

#[test]
fn rejects_invalid_requests() {
    // Arrange
    let publish = || {
        PublishVault::new(
            MockVersionControl::new(),
            MockCredentialStore::new(),
            untouched_host(),
        )
    };
    let relative = PublishVaultRequest {
        working_directory: "notes".to_string(),
        ..request("notes")
    };

    // Act
    let results = (
        publish().execute(request("my notes")),
        publish().execute(relative),
    );

    // Assert
    assert!(matches!(
        results,
        (
            Err(PublishVaultError::InvalidName(_)),
            Err(PublishVaultError::InvalidWorkingDirectory(_))
        )
    ));
}

fn given_a_plain_folder(version_control: &mut MockVersionControl) {
    version_control
        .expect_is_repository()
        .returning(|_| Ok(false));
}

fn given_a_repository_with_remote(version_control: &mut MockVersionControl, connected: bool) {
    version_control
        .expect_is_repository()
        .returning(|_| Ok(true));
    version_control
        .expect_remote()
        .returning(move |_| Ok(connected.then(SyncMother::remote)));
}

fn given_nothing_oversized(version_control: &mut MockVersionControl) {
    given_oversized(version_control, Vec::new());
}

fn given_oversized(version_control: &mut MockVersionControl, oversized: Vec<TrackedPath>) {
    version_control
        .expect_folder_contents()
        .returning(move |_| {
            Ok(FolderContents {
                files: 3,
                oversized: oversized.clone(),
            })
        });
}

fn expect_initialised(version_control: &mut MockVersionControl) {
    version_control
        .expect_init()
        .with(
            eq(SyncMother::working_directory()),
            eq(SyncMother::main_branch()),
        )
        .times(1)
        .returning(|_, _| Ok(()));
}

fn expect_connected(version_control: &mut MockVersionControl) {
    version_control
        .expect_set_remote()
        .with(
            eq(SyncMother::working_directory()),
            eq(SessionMother::repository("me/notes").url().clone()),
        )
        .times(1)
        .returning(|_, _| Ok(()));
}

fn expect_private_repository_created(host: &mut MockRepositoryHost) {
    host.expect_create_repository()
        .with(
            eq(RepositoryName::parse("notes").expect("valid name")),
            eq(true),
            eq(SyncMother::token()),
        )
        .times(1)
        .returning(|_, _, _| Ok(SessionMother::repository("me/notes")));
}

fn untouched_host() -> MockRepositoryHost {
    let mut host = MockRepositoryHost::new();
    host.expect_create_repository().never();
    host
}

fn signed_in() -> MockCredentialStore {
    let mut credentials = MockCredentialStore::new();
    credentials
        .expect_load()
        .returning(|| Ok(Some(SyncMother::token())));
    credentials
}

fn request(name: &str) -> PublishVaultRequest {
    PublishVaultRequest {
        working_directory: VAULT_DIR.to_string(),
        name: name.to_string(),
        private: true,
    }
}
