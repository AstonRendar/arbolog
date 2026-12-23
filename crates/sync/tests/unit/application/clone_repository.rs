use arbolog_shared::application::use_case::UseCase;
use arbolog_sync::application::clone_repository::{
    CloneRepository, CloneRepositoryError, CloneRepositoryRequest,
};
use arbolog_sync::domain::port::Credentials;
use arbolog_sync::domain::value_object::BranchName;

use crate::support::mocks::{MockCredentialStore, MockVersionControl};
use crate::support::mothers::{SyncMother, REMOTE, VAULT_DIR};

#[test]
fn clones_with_the_stored_token() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    let mut credentials = MockCredentialStore::new();
    given_a_stored_token(&mut credentials);
    expect_clone_with(
        &mut version_control,
        Credentials::Token(SyncMother::token()),
    );

    // Act
    let result = CloneRepository::new(version_control, credentials).execute(request(REMOTE));

    // Assert
    assert_eq!(result, Ok(()));
}

#[test]
fn clones_anonymously_without_a_stored_token() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    let mut credentials = MockCredentialStore::new();
    credentials.expect_load().returning(|| Ok(None));
    expect_clone_with(&mut version_control, Credentials::Anonymous);

    // Act
    let result = CloneRepository::new(version_control, credentials).execute(request(REMOTE));

    // Assert
    assert_eq!(result, Ok(()));
}

#[test]
fn rejects_an_unsupported_url() {
    // Arrange
    let version_control = MockVersionControl::new();
    let credentials = MockCredentialStore::new();

    // Act
    let result =
        CloneRepository::new(version_control, credentials).execute(request("ftp://x/y.git"));

    // Assert
    assert!(matches!(
        result,
        Err(CloneRepositoryError::InvalidRemoteUrl(_))
    ));
}

#[test]
fn clones_the_requested_branch() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    let mut credentials = MockCredentialStore::new();
    credentials.expect_load().returning(|| Ok(None));
    version_control
        .expect_clone_from()
        .withf(|_, branch, _, _| branch.map(BranchName::as_str) == Some("develop"))
        .times(1)
        .returning(|_, _, _, _| Ok(()));

    // Act
    let result = CloneRepository::new(version_control, credentials).execute(request_for("develop"));

    // Assert
    assert_eq!(result, Ok(()));
}

#[test]
fn rejects_an_impossible_branch_name() {
    // Arrange
    let version_control = MockVersionControl::new();
    let credentials = MockCredentialStore::new();

    // Act
    let result =
        CloneRepository::new(version_control, credentials).execute(request_for("not a branch"));

    // Assert
    assert!(matches!(
        result,
        Err(CloneRepositoryError::InvalidBranch(_))
    ));
}

fn request_for(branch: &str) -> CloneRepositoryRequest {
    CloneRepositoryRequest {
        branch: Some(branch.to_string()),
        ..request(REMOTE)
    }
}

fn request(url: &str) -> CloneRepositoryRequest {
    CloneRepositoryRequest {
        url: url.to_string(),
        branch: None,
        working_directory: VAULT_DIR.to_string(),
    }
}

fn given_a_stored_token(credentials: &mut MockCredentialStore) {
    credentials
        .expect_load()
        .returning(|| Ok(Some(SyncMother::token())));
}

fn expect_clone_with(version_control: &mut MockVersionControl, credentials: Credentials) {
    version_control
        .expect_clone_from()
        .withf(move |url, branch, dir, used| {
            *url == SyncMother::remote()
                && branch.is_none()
                && *dir == SyncMother::working_directory()
                && *used == credentials
        })
        .times(1)
        .returning(|_, _, _, _| Ok(()));
}
