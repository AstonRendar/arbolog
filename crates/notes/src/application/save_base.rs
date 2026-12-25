use arbolog_shared::application::use_case::UseCase;

use super::base_file::base_path;
use super::error::{vault_root, NotesError};
use crate::domain::port::NoteRepository;

pub struct SaveBaseRequest {
    pub vault_root: String,
    pub path: String,
    pub content: String,
}

/// Writes the text of a base as it is, errors included, so that work in progress is never lost.
pub struct SaveBase<R> {
    repository: R,
}

impl<R: NoteRepository> SaveBase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }
}

impl<R: NoteRepository> UseCase for SaveBase<R> {
    type Request = SaveBaseRequest;
    type Response = ();
    type Error = NotesError;

    fn execute(&self, request: Self::Request) -> Result<Self::Response, Self::Error> {
        let root = vault_root(&request.vault_root)?;
        let path = base_path(&request.path)?;
        Ok(self
            .repository
            .write_bytes(&root, &path, request.content.as_bytes())?)
    }
}
