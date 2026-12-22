use arbolog_shared::application::use_case::UseCase;

use crate::domain::port::{FolderContents, VersionControl, VersionControlError};
use crate::domain::value_object::{InvalidWorkingDirectoryError, WorkingDirectory};

pub struct PreviewPublicationRequest {
    pub working_directory: String,
}

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum PreviewPublicationError {
    #[error(transparent)]
    InvalidWorkingDirectory(#[from] InvalidWorkingDirectoryError),
    #[error(transparent)]
    VersionControl(#[from] VersionControlError),
}

pub struct PreviewPublication<V> {
    version_control: V,
}

impl<V: VersionControl> PreviewPublication<V> {
    pub fn new(version_control: V) -> Self {
        Self { version_control }
    }
}

impl<V: VersionControl> UseCase for PreviewPublication<V> {
    type Request = PreviewPublicationRequest;
    type Response = FolderContents;
    type Error = PreviewPublicationError;

    fn execute(&self, request: Self::Request) -> Result<Self::Response, Self::Error> {
        let dir = WorkingDirectory::parse(&request.working_directory)?;
        Ok(self.version_control.folder_contents(&dir)?)
    }
}
