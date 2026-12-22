use arbolog_shared::application::use_case::UseCase;

use crate::domain::port::{VersionControl, VersionControlError};
use crate::domain::value_object::{InvalidWorkingDirectoryError, RemoteUrl, WorkingDirectory};

pub struct FindRemoteRequest {
    pub working_directory: String,
}

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum FindRemoteError {
    #[error(transparent)]
    InvalidWorkingDirectory(#[from] InvalidWorkingDirectoryError),
    #[error(transparent)]
    VersionControl(#[from] VersionControlError),
}

/// The remote repository a folder is saved in, if any.
pub struct FindRemote<V> {
    version_control: V,
}

impl<V: VersionControl> FindRemote<V> {
    pub fn new(version_control: V) -> Self {
        Self { version_control }
    }
}

impl<V: VersionControl> UseCase for FindRemote<V> {
    type Request = FindRemoteRequest;
    type Response = Option<RemoteUrl>;
    type Error = FindRemoteError;

    fn execute(&self, request: Self::Request) -> Result<Self::Response, Self::Error> {
        let dir = WorkingDirectory::parse(&request.working_directory)?;
        if !self.version_control.is_repository(&dir)? {
            return Ok(None);
        }
        Ok(self.version_control.remote(&dir)?)
    }
}
