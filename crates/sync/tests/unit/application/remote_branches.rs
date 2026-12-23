use arbolog_shared::application::use_case::UseCase;
use arbolog_sync::application::list_remote_branches::{
    ListRemoteBranches, ListRemoteBranchesError, ListRemoteBranchesRequest,
};
use arbolog_sync::domain::port::{
    CredentialStoreError, Credentials, RemoteBranches, VersionControlError,
};
use arbolog_sync::domain::value_object::BranchName;
use mockall::predicate::eq;

use crate::support::mocks::{MockCredentialStore, MockVersionControl};
use crate::support::mothers::{SyncMother, REMOTE};

#[test]
fn lists_the_branches_of_a_remote_with_the_stored_token() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    let mut credentials = MockCredentialStore::new();
    credentials
        .expect_load()
        .returning(|| Ok(Some(SyncMother::token())));
    version_control
        .expect_remote_branches()
        .with(
            eq(SyncMother::remote()),
            eq(Credentials::Token(SyncMother::token())),
        )
        .times(1)
        .returning(|_, _| Ok(branches()));

    // Act
    let result = ListRemoteBranches::new(version_control, credentials).execute(request(REMOTE));

    // Assert
    assert_eq!(result, Ok(branches()));
}

#[test]
fn reports_why_the_branches_are_unknown() {
    // Arrange
    let mut unreachable = MockVersionControl::new();
    unreachable
        .expect_remote_branches()
        .returning(|_, _| Err(VersionControlError::Network("down".to_string())));
    let mut anonymous = MockCredentialStore::new();
    anonymous.expect_load().returning(|| Ok(None));
    let mut locked = MockCredentialStore::new();
    locked
        .expect_load()
        .returning(|| Err(CredentialStoreError("locked".to_string())));

    // Act
    let unreachable = ListRemoteBranches::new(unreachable, anonymous).execute(request(REMOTE));
    let locked =
        ListRemoteBranches::new(MockVersionControl::new(), locked).execute(request(REMOTE));
    let unsupported =
        ListRemoteBranches::new(MockVersionControl::new(), MockCredentialStore::new())
            .execute(request("ftp://x/y.git"));

    // Assert
    assert_eq!(
        unreachable,
        Err(ListRemoteBranchesError::VersionControl(
            VersionControlError::Network("down".to_string())
        ))
    );
    assert!(matches!(
        locked,
        Err(ListRemoteBranchesError::Credentials(_))
    ));
    assert!(matches!(
        unsupported,
        Err(ListRemoteBranchesError::InvalidRemoteUrl(_))
    ));
}

fn request(url: &str) -> ListRemoteBranchesRequest {
    ListRemoteBranchesRequest {
        url: url.to_string(),
    }
}

fn branches() -> RemoteBranches {
    let branch = |name: &str| BranchName::parse(name).expect("valid branch");
    RemoteBranches {
        default: Some(branch("main")),
        branches: vec![branch("develop"), branch("main")],
    }
}
