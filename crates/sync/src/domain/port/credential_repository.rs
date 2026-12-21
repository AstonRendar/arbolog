use super::CredentialStoreError;
use crate::domain::model::StoredCredential;

/// Where the credential of the device is kept: a pasted token or a GitHub session.
pub trait CredentialRepository {
    fn load(&self) -> Result<Option<StoredCredential>, CredentialStoreError>;
    fn save(&self, credential: &StoredCredential) -> Result<(), CredentialStoreError>;
    fn delete(&self) -> Result<(), CredentialStoreError>;
}

impl<R: CredentialRepository> CredentialRepository for &R {
    fn load(&self) -> Result<Option<StoredCredential>, CredentialStoreError> {
        (**self).load()
    }

    fn save(&self, credential: &StoredCredential) -> Result<(), CredentialStoreError> {
        (**self).save(credential)
    }

    fn delete(&self) -> Result<(), CredentialStoreError> {
        (**self).delete()
    }
}
