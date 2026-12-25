use arbolog_shared::application::use_case::UseCase;

use super::base_file::base_path;
use super::error::{vault_root, NotesError};
use crate::domain::port::NoteRepository;

pub struct ReadBaseRequest {
    pub vault_root: String,
    pub path: String,
}

/// Reads the text of a base without parsing it, so that one with errors can be corrected.
pub struct ReadBase<R> {
    repository: R,
}

impl<R: NoteRepository> ReadBase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }
}

impl<R: NoteRepository> UseCase for ReadBase<R> {
    type Request = ReadBaseRequest;
    type Response = String;
    type Error = NotesError;

    fn execute(&self, request: Self::Request) -> Result<Self::Response, Self::Error> {
        let root = vault_root(&request.vault_root)?;
        let path = base_path(&request.path)?;
        Ok(self.repository.read_text(&root, &path)?)
    }
}
