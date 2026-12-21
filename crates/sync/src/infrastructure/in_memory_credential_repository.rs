use std::sync::Mutex;

use crate::domain::model::StoredCredential;
use crate::domain::port::{CredentialRepository, CredentialStoreError};

#[derive(Debug, Default)]
pub struct InMemoryCredentialRepository {
    credential: Mutex<Option<StoredCredential>>,
}

impl InMemoryCredentialRepository {
    fn with_credential<T>(
        &self,
        action: impl FnOnce(&mut Option<StoredCredential>) -> T,
    ) -> Result<T, CredentialStoreError> {
        let mut credential = self
            .credential
            .lock()
            .map_err(|error| CredentialStoreError(error.to_string()))?;
        Ok(action(&mut credential))
    }
}

impl CredentialRepository for InMemoryCredentialRepository {
    fn load(&self) -> Result<Option<StoredCredential>, CredentialStoreError> {
        self.with_credential(|credential| credential.clone())
    }

    fn save(&self, credential: &StoredCredential) -> Result<(), CredentialStoreError> {
        self.with_credential(|stored| *stored = Some(credential.clone()))
    }

    fn delete(&self) -> Result<(), CredentialStoreError> {
        self.with_credential(|stored| *stored = None)
    }
}
