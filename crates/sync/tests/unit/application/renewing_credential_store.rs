use arbolog_sync::application::renewing_credential_store::RenewingCredentialStore;
use arbolog_sync::domain::model::{GitHubSession, StoredCredential};
use arbolog_sync::domain::port::{CredentialStore, CredentialStoreError, HostingError};
use mockall::predicate::eq;

use crate::support::mocks::{MockAuthorizationServer, MockClock, MockCredentialRepository};
use crate::support::mothers::{SessionMother, SyncMother};

struct Ports {
    repository: MockCredentialRepository,
    server: MockAuthorizationServer,
    clock: MockClock,
}

#[test]
fn has_no_token_when_nothing_is_stored() {
    // Arrange
    let mut ports = ports();
    given_stored(&mut ports.repository, None);

    // Act
    let token = store(ports).load();

    // Assert
    assert_eq!(token, Ok(None));
}

#[test]
fn uses_a_pasted_token_as_it_is() {
    // Arrange
    let mut ports = ports();
    given_stored(
        &mut ports.repository,
        Some(StoredCredential::PersonalToken(SyncMother::token())),
    );

    // Act
    let token = store(ports).load();

    // Assert
    assert_eq!(token, Ok(Some(SyncMother::token())));
}

#[test]
fn uses_the_access_token_of_a_session_that_is_still_fresh() {
    // Arrange
    let mut ports = ports();
    given_a_session_expiring_in(&mut ports, 3_600);

    // Act
    let token = store(ports).load();

    // Assert
    assert_eq!(token, Ok(Some(SessionMother::access("ghu_current"))));
}

#[test]
fn refreshes_a_session_about_to_expire_and_keeps_the_new_tokens() {
    // Arrange
    let mut ports = ports();
    given_a_session_expiring_in(&mut ports, 60);
    given_github_refreshes_the_session(&mut ports.server);
    expect_the_refreshed_session_is_saved(&mut ports.repository);

    // Act
    let token = store(ports).load();

    // Assert
    assert_eq!(token, Ok(Some(SessionMother::access("ghu_renewed"))));
}

#[test]
fn forgets_a_session_github_no_longer_refreshes() {
    // Arrange
    let mut ports = ports();
    given_a_session_expiring_in(&mut ports, 60);
    ports
        .server
        .expect_refresh()
        .returning(|_| Err(HostingError::Rejected));
    expect_the_credential_is_deleted(&mut ports.repository);

    // Act
    let token = store(ports).load();

    // Assert
    assert_eq!(token, Ok(None));
}

#[test]
fn forgets_a_session_whose_tokens_have_all_expired() {
    // Arrange
    let mut ports = ports();
    given_stored(
        &mut ports.repository,
        Some(StoredCredential::GitHubSession(GitHubSession::restore(
            SessionMother::access("ghu_old"),
            Some(SessionMother::now()),
            None,
            None,
        ))),
    );
    given_now(&mut ports.clock);
    expect_the_credential_is_deleted(&mut ports.repository);

    // Act
    let token = store(ports).load();

    // Assert
    assert_eq!(token, Ok(None));
}

#[test]
fn fails_when_github_cannot_be_reached_to_refresh() {
    // Arrange
    let mut ports = ports();
    given_a_session_expiring_in(&mut ports, 60);
    ports
        .server
        .expect_refresh()
        .returning(|_| Err(HostingError::Network("offline".to_string())));

    // Act
    let token = store(ports).load();

    // Assert
    assert!(matches!(token, Err(CredentialStoreError(detail)) if detail.contains("offline")));
}

#[test]
fn stores_a_pasted_token() {
    // Arrange
    let mut ports = ports();
    ports
        .repository
        .expect_save()
        .with(eq(StoredCredential::PersonalToken(SyncMother::token())))
        .times(1)
        .returning(|_| Ok(()));

    // Act
    let result = store(ports).save(&SyncMother::token());

    // Assert
    assert_eq!(result, Ok(()));
}

#[test]
fn deletes_whatever_is_stored() {
    // Arrange
    let mut ports = ports();
    expect_the_credential_is_deleted(&mut ports.repository);

    // Act
    let result = store(ports).delete();

    // Assert
    assert_eq!(result, Ok(()));
}

#[test]
fn exposes_its_repository() {
    // Arrange
    let mut ports = ports();
    given_stored(&mut ports.repository, None);

    // Act
    let stored = arbolog_sync::domain::port::CredentialRepository::load(store(ports).repository());

    // Assert
    assert_eq!(stored, Ok(None));
}

fn ports() -> Ports {
    Ports {
        repository: MockCredentialRepository::new(),
        server: MockAuthorizationServer::new(),
        clock: MockClock::new(),
    }
}

fn store(
    ports: Ports,
) -> RenewingCredentialStore<MockCredentialRepository, MockAuthorizationServer, MockClock> {
    RenewingCredentialStore::new(ports.repository, ports.server, ports.clock)
}

fn given_stored(repository: &mut MockCredentialRepository, credential: Option<StoredCredential>) {
    repository
        .expect_load()
        .returning(move || Ok(credential.clone()));
}

fn given_now(clock: &mut MockClock) {
    clock.expect_unix_time().returning(SessionMother::now);
}

fn given_a_session_expiring_in(ports: &mut Ports, seconds: u64) {
    given_stored(
        &mut ports.repository,
        Some(StoredCredential::GitHubSession(SessionMother::expiring_in(
            seconds,
        ))),
    );
    given_now(&mut ports.clock);
}

fn given_github_refreshes_the_session(server: &mut MockAuthorizationServer) {
    server
        .expect_refresh()
        .with(eq(SessionMother::refresh("ghr_current")))
        .returning(|_| Ok(SessionMother::granted("ghu_renewed", "ghr_renewed")));
}

fn expect_the_refreshed_session_is_saved(repository: &mut MockCredentialRepository) {
    let renewed = GitHubSession::granted(
        SessionMother::granted("ghu_renewed", "ghr_renewed"),
        SessionMother::now(),
    );
    repository
        .expect_save()
        .with(eq(StoredCredential::GitHubSession(renewed)))
        .times(1)
        .returning(|_| Ok(()));
}

fn expect_the_credential_is_deleted(repository: &mut MockCredentialRepository) {
    repository.expect_delete().times(1).returning(|| Ok(()));
}
