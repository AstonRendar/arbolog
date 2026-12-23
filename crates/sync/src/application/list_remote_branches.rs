use arbolog_shared::application::use_case::UseCase;

use crate::domain::port::{
    CredentialStore, CredentialStoreError, Credentials, RemoteBranches, VersionControl,
    VersionControlError,
};
use crate::domain::value_object::{RemoteUrl, UnsupportedRemoteUrlError};

pub struct ListRemoteBranchesRequest {
    pub url: String,
}

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum ListRemoteBranchesError {
    #[error(transparent)]
    InvalidRemoteUrl(#[from] UnsupportedRemoteUrlError),
    #[error(transparent)]
    VersionControl(#[from] VersionControlError),
    #[error(transparent)]
    Credentials(#[from] CredentialStoreError),
}

/// The branches of a repository that is not on this device yet.
pub struct ListRemoteBranches<V, C> {
    version_control: V,
    credentials: C,
}

impl<V: VersionControl, C: CredentialStore> ListRemoteBranches<V, C> {
    pub fn new(version_control: V, credentials: C) -> Self {
        Self {
            version_control,
            credentials,
        }
    }
}

impl<V: VersionControl, C: CredentialStore> UseCase for ListRemoteBranches<V, C> {
    type Request = ListRemoteBranchesRequest;
    type Response = RemoteBranches;
    type Error = ListRemoteBranchesError;

    fn execute(&self, request: Self::Request) -> Result<Self::Response, Self::Error> {
        let url = RemoteUrl::parse(&request.url)?;
        let credentials = Credentials::from(self.credentials.load()?);
        Ok(self.version_control.remote_branches(&url, &credentials)?)
    }
}
