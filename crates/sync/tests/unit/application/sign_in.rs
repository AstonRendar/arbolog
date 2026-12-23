use arbolog_shared::application::use_case::UseCase;
use arbolog_sync::application::complete_sign_in::{
    CompleteSignIn, CompleteSignInError, CompleteSignInRequest, SignInProgress,
};
use arbolog_sync::application::describe_credentials::{CredentialKind, DescribeCredentials};
use arbolog_sync::application::start_sign_in::StartSignIn;
use arbolog_sync::domain::model::{GitHubSession, StoredCredential};
use arbolog_sync::domain::port::{AuthorizationPoll, CredentialStoreError, HostingError};
use mockall::predicate::eq;

use crate::support::mocks::{MockAuthorizationServer, MockClock, MockCredentialRepository};
use crate::support::mothers::{SessionMother, SyncMother};

#[test]
fn starts_a_sign_in_with_a_device_code() {
    // Arrange
    let mut server = MockAuthorizationServer::new();
    server
        .expect_request_device_code()
        .returning(|| Ok(SessionMother::device_authorization()));

    // Act
    let authorization = StartSignIn::new(server).execute(());

    // Assert
    assert_eq!(authorization, Ok(SessionMother::device_authorization()));
}

#[test]
fn fails_to_start_when_github_cannot_be_reached() {
    // Arrange
    let mut server = MockAuthorizationServer::new();
    server
        .expect_request_device_code()
        .returning(|| Err(HostingError::Network("offline".to_string())));

    // Act
    let authorization = StartSignIn::new(server).execute(());

    // Assert
    assert_eq!(
        authorization,
        Err(HostingError::Network("offline".to_string()))
    );
}

#[test]
fn keeps_waiting_while_the_user_has_not_entered_the_code() {
    // Arrange
    let server = github_answering(AuthorizationPoll::Pending);

    // Act
    let progress = complete(server, MockCredentialRepository::new());

    // Assert
    assert_eq!(progress, Ok(SignInProgress::Pending));
}

#[test]
fn keeps_waiting_when_the_connection_is_lost() {
    // Arrange
    let mut server = MockAuthorizationServer::new();
    server
        .expect_poll()
        .returning(|_| Err(HostingError::Network("offline".to_string())));

    // Act
    let progress = complete(server, MockCredentialRepository::new());

    // Assert
    assert_eq!(progress, Ok(SignInProgress::Pending));
}

#[test]
fn slows_down_when_github_asks_for_it() {
    // Arrange
    let server = github_answering(AuthorizationPoll::SlowDown {
        interval_seconds: 10,
    });

    // Act
    let progress = complete(server, MockCredentialRepository::new());

    // Assert
    assert_eq!(
        progress,
        Ok(SignInProgress::SlowDown {
            interval_seconds: 10
        })
    );
}

#[test]
fn saves_the_session_once_the_user_authorizes_arbolog() {
    // Arrange
    let server = github_answering(AuthorizationPoll::Granted(SessionMother::granted(
        "ghu_new", "ghr_new",
    )));
    let mut repository = MockCredentialRepository::new();
    expect_the_new_session_is_saved(&mut repository);

    // Act
    let progress = complete(server, repository);

    // Assert
    assert_eq!(progress, Ok(SignInProgress::SignedIn));
}

#[test]
fn fails_when_the_user_denies_access() {
    // Arrange
    let server = github_answering(AuthorizationPoll::Denied);

    // Act
    let progress = complete(server, MockCredentialRepository::new());

    // Assert
    assert_eq!(progress, Err(CompleteSignInError::Denied));
}

#[test]
fn fails_when_the_code_expired() {
    // Arrange
    let server = github_answering(AuthorizationPoll::Expired);

    // Act
    let progress = complete(server, MockCredentialRepository::new());

    // Assert
    assert_eq!(progress, Err(CompleteSignInError::Expired));
}

#[test]
fn fails_when_the_session_cannot_be_saved() {
    // Arrange
    let server = github_answering(AuthorizationPoll::Granted(SessionMother::granted(
        "ghu_new", "ghr_new",
    )));
    let mut repository = MockCredentialRepository::new();
    repository
        .expect_save()
        .returning(|_| Err(CredentialStoreError("locked".to_string())));

    // Act
    let progress = complete(server, repository);

    // Assert
    assert_eq!(
        progress,
        Err(CompleteSignInError::Credentials(CredentialStoreError(
            "locked".to_string()
        )))
    );
}

#[test]
fn describes_which_credential_is_stored() {
    // Arrange
    let stored = [
        None,
        Some(StoredCredential::PersonalToken(SyncMother::token())),
        Some(StoredCredential::GitHubSession(SessionMother::expiring_in(
            60,
        ))),
    ];

    // Act
    let kinds: Vec<_> = stored
        .into_iter()
        .map(|credential| DescribeCredentials::new(repository_with(credential)).execute(()))
        .collect();

    // Assert
    assert_eq!(
        kinds,
        vec![
            Ok(CredentialKind::None),
            Ok(CredentialKind::PersonalToken),
            Ok(CredentialKind::GitHubSession)
        ]
    );
}

fn complete(
    server: MockAuthorizationServer,
    repository: MockCredentialRepository,
) -> Result<SignInProgress, CompleteSignInError> {
    let mut clock = MockClock::new();
    clock.expect_unix_time().returning(SessionMother::now);
    CompleteSignIn::new(server, repository, clock).execute(CompleteSignInRequest {
        device_code: "device-code-1".to_string(),
    })
}

fn github_answering(answer: AuthorizationPoll) -> MockAuthorizationServer {
    let mut server = MockAuthorizationServer::new();
    server
        .expect_poll()
        .with(eq("device-code-1"))
        .returning(move |_| Ok(answer.clone()));
    server
}

fn repository_with(credential: Option<StoredCredential>) -> MockCredentialRepository {
    let mut repository = MockCredentialRepository::new();
    repository
        .expect_load()
        .returning(move || Ok(credential.clone()));
    repository
}

fn expect_the_new_session_is_saved(repository: &mut MockCredentialRepository) {
    let session = GitHubSession::granted(
        SessionMother::granted("ghu_new", "ghr_new"),
        SessionMother::now(),
    );
    repository
        .expect_save()
        .with(eq(StoredCredential::GitHubSession(session)))
        .times(1)
        .returning(|_| Ok(()));
}
