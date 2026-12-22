use super::HostingError;
use crate::domain::value_object::{AccessToken, HostedRepository};

/// The repositories an account has let the Arbolog GitHub App reach.
pub trait RepositoryCatalog {
    fn repositories(&self, token: &AccessToken) -> Result<Vec<HostedRepository>, HostingError>;
}

impl<G: RepositoryCatalog> RepositoryCatalog for &G {
    fn repositories(&self, token: &AccessToken) -> Result<Vec<HostedRepository>, HostingError> {
        (**self).repositories(token)
    }
}
