use arbolog_shared::application::use_case::UseCase;
use arbolog_sync::application::complete_sign_in::{
    CompleteSignIn, CompleteSignInError, CompleteSignInRequest, SignInProgress,
};
use arbolog_sync::application::describe_credentials::{CredentialKind, DescribeCredentials};
use arbolog_sync::application::list_authorized_repositories::ListAuthorizedRepositories;
use arbolog_sync::application::renewing_credential_store::RenewingCredentialStore;
use arbolog_sync::application::start_sign_in::StartSignIn;
use arbolog_sync::domain::model::{GitHubSession, GrantedTokens, StoredCredential};
use arbolog_sync::domain::port::{AuthorizationPoll, Clock, CredentialRepository, CredentialStore};
use arbolog_sync::domain::value_object::{AccessToken, HostedRepository, RefreshToken, RemoteUrl};
use cucumber::{given, then, when};

use crate::doubles::FixedClock;
use crate::world::SyncWorld;

const MAX_POLLS: usize = 10;

#[given(expr = "GitHub will authorize the device after {int} pending polls")]
fn github_authorizes(world: &mut SyncWorld, pending: usize) {
    let mut polls = world.github.polls.lock().expect("polls");
    polls.extend((0..pending).map(|_| AuthorizationPoll::Pending));
    polls.push_back(AuthorizationPoll::Granted(granted(
        "ghu_first",
        "ghr_first",
    )));
}

#[given(expr = "the connection will be lost for {int} polls")]
fn connection_lost(world: &mut SyncWorld, polls: usize) {
    *world.github.lost_polls.lock().expect("lost polls") = polls;
}

#[given("GitHub will deny the sign-in")]
fn github_denies(world: &mut SyncWorld) {
    world
        .github
        .polls
        .lock()
        .expect("polls")
        .push_back(AuthorizationPoll::Denied);
}

#[given(expr = "the device has a GitHub session that expires in {int} {word}")]
fn session_expiring(world: &mut SyncWorld, amount: u64, unit: String) {
    let seconds = match unit.as_str() {
        "minutes" => amount * 60,
        _ => amount * 3_600,
    };
    let now = FixedClock.unix_time();
    let session = GitHubSession::restore(
        token("ghu_current"),
        Some(now.plus_seconds(seconds)),
        Some(refresh_token("ghr_current")),
        Some(now.plus_seconds(15_897_600)),
    );
    world
        .credentials
        .save(&StoredCredential::GitHubSession(session))
        .expect("session is saved");
}

#[given(expr = "GitHub will refresh it with the access token {string}")]
fn github_refreshes(world: &mut SyncWorld, access: String) {
    *world.github.refreshed.lock().expect("refreshed") = Some(granted(&access, "ghr_renewed"));
}

#[given("GitHub will refuse to refresh it")]
fn github_refuses_to_refresh(world: &mut SyncWorld) {
    *world.github.refreshed.lock().expect("refreshed") = None;
}

#[given(expr = "the Arbolog GitHub App was given {string} and {string}")]
fn app_given_repositories(world: &mut SyncWorld, first: String, second: String) {
    world.github.repositories = vec![repository(&first), repository(&second)];
}

#[when("the device starts signing in with GitHub")]
fn start_signing_in(world: &mut SyncWorld) {
    let authorization = StartSignIn::new(&world.github)
        .execute(())
        .expect("sign-in starts");
    world.user_code = Some(authorization.user_code().to_string());
    world.device_code = Some(authorization.device_code().to_string());
}

#[when("the device polls GitHub until the sign-in ends")]
fn poll_until_done(world: &mut SyncWorld) {
    let device_code = world.device_code.clone().expect("sign-in started");
    let use_case = CompleteSignIn::new(&world.github, &world.credentials, FixedClock);
    for _ in 0..MAX_POLLS {
        let progress = use_case.execute(CompleteSignInRequest {
            device_code: device_code.clone(),
        });
        let done = !matches!(progress, Ok(SignInProgress::Pending));
        world.sign_in = Some(progress);
        if done {
            break;
        }
    }
}

#[when("the device lists the repositories it may reach")]
fn list_repositories(world: &mut SyncWorld) {
    let repositories = ListAuthorizedRepositories::new(git_credentials(world), &world.github)
        .execute(())
        .expect("repositories are listed");
    world.repositories = repositories
        .iter()
        .map(|repository| repository.full_name().to_string())
        .collect();
}

#[then(expr = "the device was shown the code {string}")]
fn shown_code(world: &mut SyncWorld, code: String) {
    assert_eq!(world.user_code.as_deref(), Some(code.as_str()));
}

#[then("the device is signed in with GitHub")]
fn signed_in(world: &mut SyncWorld) {
    assert_eq!(world.sign_in, Some(Ok(SignInProgress::SignedIn)));
    assert_eq!(kind(world), CredentialKind::GitHubSession);
}

#[then("the device is not signed in")]
fn not_signed_in(world: &mut SyncWorld) {
    assert_eq!(kind(world), CredentialKind::None);
}

#[then("the sign-in failed because it was denied")]
fn denied(world: &mut SyncWorld) {
    assert_eq!(world.sign_in, Some(Err(CompleteSignInError::Denied)));
}

#[then(expr = "Git uses the access token {string}")]
fn git_uses(world: &mut SyncWorld, access: String) {
    assert_eq!(git_credentials(world).load(), Ok(Some(token(&access))));
}

#[then("Git has no access token")]
fn git_has_no_token(world: &mut SyncWorld) {
    assert_eq!(git_credentials(world).load(), Ok(None));
}

#[then(expr = "GitHub refreshed the session {int} time(s)")]
fn refreshed_times(world: &mut SyncWorld, times: usize) {
    assert_eq!(*world.github.refreshes.lock().expect("refreshes"), times);
}

#[then(expr = "the repositories are {string}")]
fn repositories_are(world: &mut SyncWorld, expected: String) {
    assert_eq!(world.repositories.join(", "), expected);
}

fn git_credentials(world: &SyncWorld) -> impl CredentialStore + '_ {
    RenewingCredentialStore::new(&world.credentials, &world.github, FixedClock)
}

fn kind(world: &SyncWorld) -> CredentialKind {
    DescribeCredentials::new(&world.credentials)
        .execute(())
        .expect("credentials are described")
}

fn granted(access: &str, refresh: &str) -> GrantedTokens {
    GrantedTokens {
        access: token(access),
        expires_in_seconds: Some(28_800),
        refresh: Some(refresh_token(refresh)),
        refresh_expires_in_seconds: Some(15_897_600),
    }
}

fn token(raw: &str) -> AccessToken {
    AccessToken::new(raw).expect("valid access token")
}

fn refresh_token(raw: &str) -> RefreshToken {
    RefreshToken::new(raw).expect("valid refresh token")
}

fn repository(full_name: &str) -> HostedRepository {
    HostedRepository::new(
        full_name,
        RemoteUrl::parse(&format!("https://git.example.com/{full_name}.git")).expect("valid url"),
        true,
    )
}
