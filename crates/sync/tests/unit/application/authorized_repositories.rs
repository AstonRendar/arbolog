use arbolog_shared::application::use_case::UseCase;
use arbolog_sync::application::list_authorized_repositories::{
    ListAuthorizedRepositories, ListAuthorizedRepositoriesError,
};
use arbolog_sync::domain::port::HostingError;
use mockall::predicate::eq;

use crate::support::mocks::{MockCredentialStore, MockRepositoryCatalog};
use crate::support::mothers::{SessionMother, SyncMother};

#[test]
fn lists_the_repositories_by_name_without_repeats() {
    // Arrange
    let mut catalog = MockRepositoryCatalog::new();
    catalog
        .expect_repositories()
        .with(eq(SyncMother::token()))
        .returning(|_| {
            Ok(vec![
                SessionMother::repository("team/zeta"),
                SessionMother::repository("Team/Alpha"),
                SessionMother::repository("team/zeta"),
            ])
        });

    // Act
    let repositories = ListAuthorizedRepositories::new(signed_in(), catalog).execute(());

    // Assert
    assert_eq!(
        repositories,
        Ok(vec![
            SessionMother::repository("Team/Alpha"),
            SessionMother::repository("team/zeta")
        ])
    );
}

#[test]
fn asks_to_sign_in_first() {
    // Arrange
    let mut credentials = MockCredentialStore::new();
    credentials.expect_load().returning(|| Ok(None));

    // Act
    let repositories =
        ListAuthorizedRepositories::new(credentials, MockRepositoryCatalog::new()).execute(());

    // Assert
    assert_eq!(
        repositories,
        Err(ListAuthorizedRepositoriesError::SignInRequired)
    );
}

#[test]
fn fails_when_github_rejects_the_token() {
    // Arrange
    let mut catalog = MockRepositoryCatalog::new();
    catalog
        .expect_repositories()
        .returning(|_| Err(HostingError::Rejected));

    // Act
    let repositories = ListAuthorizedRepositories::new(signed_in(), catalog).execute(());

    // Assert
    assert_eq!(
        repositories,
        Err(ListAuthorizedRepositoriesError::Hosting(
            HostingError::Rejected
        ))
    );
}

fn signed_in() -> MockCredentialStore {
    let mut credentials = MockCredentialStore::new();
    credentials
        .expect_load()
        .returning(|| Ok(Some(SyncMother::token())));
    credentials
}
