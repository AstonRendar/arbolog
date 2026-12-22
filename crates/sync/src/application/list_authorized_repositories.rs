use arbolog_shared::application::use_case::UseCase;

use crate::domain::port::{CredentialStore, CredentialStoreError, HostingError, RepositoryCatalog};
use crate::domain::value_object::HostedRepository;

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum ListAuthorizedRepositoriesError {
    #[error("sign in to list repositories")]
    SignInRequired,
    #[error(transparent)]
    Hosting(#[from] HostingError),
    #[error(transparent)]
    Credentials(#[from] CredentialStoreError),
}

pub struct ListAuthorizedRepositories<C, G> {
    credentials: C,
    catalog: G,
}

impl<C: CredentialStore, G: RepositoryCatalog> ListAuthorizedRepositories<C, G> {
    pub fn new(credentials: C, catalog: G) -> Self {
        Self {
            credentials,
            catalog,
        }
    }
}

impl<C: CredentialStore, G: RepositoryCatalog> UseCase for ListAuthorizedRepositories<C, G> {
    type Request = ();
    type Response = Vec<HostedRepository>;
    type Error = ListAuthorizedRepositoriesError;

    fn execute(&self, _: Self::Request) -> Result<Self::Response, Self::Error> {
        let token = self
            .credentials
            .load()?
            .ok_or(ListAuthorizedRepositoriesError::SignInRequired)?;
        let mut repositories = self.catalog.repositories(&token)?;
        repositories.sort_by_key(|repository| repository.full_name().to_lowercase());
        repositories.dedup_by(|a, b| a.full_name() == b.full_name());
        Ok(repositories)
    }
}
