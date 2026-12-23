use arbolog_shared::application::use_case::UseCase;

use crate::domain::model::{GitHubSession, StoredCredential};
use crate::domain::port::{
    AuthorizationPoll, AuthorizationServer, Clock, CredentialRepository, CredentialStoreError,
    HostingError,
};

pub struct CompleteSignInRequest {
    pub device_code: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SignInProgress {
    Pending,
    SlowDown { interval_seconds: u64 },
    SignedIn,
}

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum CompleteSignInError {
    #[error("the sign-in was denied")]
    Denied,
    #[error("the sign-in code expired")]
    Expired,
    #[error(transparent)]
    Hosting(#[from] HostingError),
    #[error(transparent)]
    Credentials(#[from] CredentialStoreError),
}

/// Asks once whether the user has authorized the device. Losing the connection is not an answer:
/// phones cut the network of an app while its user is in the browser.
pub struct CompleteSignIn<A, R, K> {
    server: A,
    repository: R,
    clock: K,
}

impl<A, R, K> CompleteSignIn<A, R, K>
where
    A: AuthorizationServer,
    R: CredentialRepository,
    K: Clock,
{
    pub fn new(server: A, repository: R, clock: K) -> Self {
        Self {
            server,
            repository,
            clock,
        }
    }
}

impl<A, R, K> UseCase for CompleteSignIn<A, R, K>
where
    A: AuthorizationServer,
    R: CredentialRepository,
    K: Clock,
{
    type Request = CompleteSignInRequest;
    type Response = SignInProgress;
    type Error = CompleteSignInError;

    fn execute(&self, request: Self::Request) -> Result<Self::Response, Self::Error> {
        let poll = match self.server.poll(&request.device_code) {
            Err(HostingError::Network(_)) => AuthorizationPoll::Pending,
            answer => answer?,
        };
        match poll {
            AuthorizationPoll::Pending => Ok(SignInProgress::Pending),
            AuthorizationPoll::SlowDown { interval_seconds } => {
                Ok(SignInProgress::SlowDown { interval_seconds })
            }
            AuthorizationPoll::Denied => Err(CompleteSignInError::Denied),
            AuthorizationPoll::Expired => Err(CompleteSignInError::Expired),
            AuthorizationPoll::Granted(tokens) => {
                let session = GitHubSession::granted(tokens, self.clock.unix_time());
                self.repository
                    .save(&StoredCredential::GitHubSession(session))?;
                Ok(SignInProgress::SignedIn)
            }
        }
    }
}
