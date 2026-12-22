use super::HostingError;
use crate::domain::value_object::{AccessToken, HostedRepository, RepositoryName};

/// The hosting service as the place where the signed-in account creates repositories.
pub trait RepositoryHost {
    fn create_repository(
        &self,
        name: &RepositoryName,
        private: bool,
        token: &AccessToken,
    ) -> Result<HostedRepository, HostingError>;
}

impl<G: RepositoryHost> RepositoryHost for &G {
    fn create_repository(
        &self,
        name: &RepositoryName,
        private: bool,
        token: &AccessToken,
    ) -> Result<HostedRepository, HostingError> {
        (**self).create_repository(name, private, token)
    }
}
