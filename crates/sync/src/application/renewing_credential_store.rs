use std::sync::{Mutex, MutexGuard};

use crate::domain::model::{GitHubSession, Renewal, StoredCredential};
use crate::domain::port::{
    AuthorizationServer, Clock, CredentialRepository, CredentialStore, CredentialStoreError,
    HostingError,
};
use crate::domain::value_object::{AccessToken, RefreshToken};

/// The credential every Git operation uses: a pasted token as it is, or the access token
/// of a GitHub session, refreshed first when it is about to expire. A session GitHub no
/// longer refreshes is forgotten, so the operation asks to sign in again.
pub struct RenewingCredentialStore<R, A, K> {
    repository: R,
    server: A,
    clock: K,
    renewing: Mutex<()>,
}

impl<R, A, K> RenewingCredentialStore<R, A, K>
where
    R: CredentialRepository,
    A: AuthorizationServer,
    K: Clock,
{
    pub fn new(repository: R, server: A, clock: K) -> Self {
        Self {
            repository,
            server,
            clock,
            renewing: Mutex::new(()),
        }
    }

    pub fn repository(&self) -> &R {
        &self.repository
    }

    fn lock(&self) -> Result<MutexGuard<'_, ()>, CredentialStoreError> {
        self.renewing
            .lock()
            .map_err(|error| CredentialStoreError(error.to_string()))
    }

    fn current(
        &self,
        session: &GitHubSession,
    ) -> Result<Option<AccessToken>, CredentialStoreError> {
        match session.renewal(self.clock.unix_time()) {
            Renewal::Current(access) => Ok(Some(access)),
            Renewal::Due(refresh) => self.renew(&refresh),
            Renewal::Ended => self.forget(),
        }
    }

    fn renew(&self, refresh: &RefreshToken) -> Result<Option<AccessToken>, CredentialStoreError> {
        match self.server.refresh(refresh) {
            Ok(tokens) => {
                let session = GitHubSession::granted(tokens, self.clock.unix_time());
                let access = session.access().clone();
                self.repository
                    .save(&StoredCredential::GitHubSession(session))?;
                Ok(Some(access))
            }
            Err(HostingError::Rejected) => self.forget(),
            Err(error) => Err(CredentialStoreError(error.to_string())),
        }
    }

    fn forget(&self) -> Result<Option<AccessToken>, CredentialStoreError> {
        self.repository.delete()?;
        Ok(None)
    }
}

impl<R, A, K> CredentialStore for RenewingCredentialStore<R, A, K>
where
    R: CredentialRepository,
    A: AuthorizationServer,
    K: Clock,
{
    fn load(&self) -> Result<Option<AccessToken>, CredentialStoreError> {
        let _renewing = self.lock()?;
        match self.repository.load()? {
            None => Ok(None),
            Some(StoredCredential::PersonalToken(token)) => Ok(Some(token)),
            Some(StoredCredential::GitHubSession(session)) => self.current(&session),
        }
    }

    fn save(&self, token: &AccessToken) -> Result<(), CredentialStoreError> {
        let _renewing = self.lock()?;
        self.repository
            .save(&StoredCredential::PersonalToken(token.clone()))
    }

    fn delete(&self) -> Result<(), CredentialStoreError> {
        let _renewing = self.lock()?;
        self.repository.delete()
    }
}
