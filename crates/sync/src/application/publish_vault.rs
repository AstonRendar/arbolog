use arbolog_shared::application::use_case::UseCase;

use crate::domain::port::{
    CredentialStore, CredentialStoreError, HostingError, RepositoryHost, VersionControl,
    VersionControlError,
};
use crate::domain::value_object::{
    BranchName, HostedRepository, InvalidRepositoryNameError, InvalidWorkingDirectoryError,
    RepositoryName, WorkingDirectory,
};

pub struct PublishVaultRequest {
    pub working_directory: String,
    pub name: String,
    pub private: bool,
}

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum PublishVaultError {
    #[error(transparent)]
    InvalidWorkingDirectory(#[from] InvalidWorkingDirectoryError),
    #[error(transparent)]
    InvalidName(#[from] InvalidRepositoryNameError),
    #[error("sign in to create a repository")]
    SignInRequired,
    #[error("the vault already has a remote")]
    AlreadyPublished,
    #[error(transparent)]
    Hosting(#[from] HostingError),
    #[error(transparent)]
    VersionControl(#[from] VersionControlError),
    #[error(transparent)]
    Credentials(#[from] CredentialStoreError),
}

pub struct PublishVault<V, C, G> {
    version_control: V,
    credentials: C,
    host: G,
}

impl<V: VersionControl, C: CredentialStore, G: RepositoryHost> PublishVault<V, C, G> {
    pub fn new(version_control: V, credentials: C, host: G) -> Self {
        Self {
            version_control,
            credentials,
            host,
        }
    }

    fn reject_published_vault(
        &self,
        dir: &WorkingDirectory,
        is_repository: bool,
    ) -> Result<(), PublishVaultError> {
        if is_repository && self.version_control.remote(dir)?.is_some() {
            return Err(PublishVaultError::AlreadyPublished);
        }
        Ok(())
    }

    fn reject_oversized_files(&self, dir: &WorkingDirectory) -> Result<(), PublishVaultError> {
        match self
            .version_control
            .folder_contents(dir)?
            .oversized
            .into_iter()
            .next()
        {
            Some(path) => Err(VersionControlError::FileTooLarge(path).into()),
            None => Ok(()),
        }
    }
}

/// Creates an empty hosted repository and makes it the remote of the vault. The next
/// synchronisation uploads the notes.
impl<V: VersionControl, C: CredentialStore, G: RepositoryHost> UseCase for PublishVault<V, C, G> {
    type Request = PublishVaultRequest;
    type Response = HostedRepository;
    type Error = PublishVaultError;

    fn execute(&self, request: Self::Request) -> Result<Self::Response, Self::Error> {
        let dir = WorkingDirectory::parse(&request.working_directory)?;
        let name = RepositoryName::parse(&request.name)?;
        let is_repository = self.version_control.is_repository(&dir)?;
        self.reject_published_vault(&dir, is_repository)?;
        self.reject_oversized_files(&dir)?;
        let token = self
            .credentials
            .load()?
            .ok_or(PublishVaultError::SignInRequired)?;
        let repository = self
            .host
            .create_repository(&name, request.private, &token)?;
        if !is_repository {
            self.version_control.init(&dir, &BranchName::main())?;
        }
        self.version_control.set_remote(&dir, repository.url())?;
        Ok(repository)
    }
}
