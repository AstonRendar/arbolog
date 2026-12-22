use arbolog_shared::application::use_case::UseCase;

use super::error::{vault_root, NotesError};
use super::open_vault::VaultInfo;
use crate::domain::port::NoteRepository;

/// Lists the vault folders kept directly inside `container`, sorted by name.
pub struct ListVaultsRequest {
    pub container: String,
}

pub struct ListVaults<R> {
    repository: R,
}

impl<R: NoteRepository> ListVaults<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }
}

impl<R: NoteRepository> UseCase for ListVaults<R> {
    type Request = ListVaultsRequest;
    type Response = Vec<VaultInfo>;
    type Error = NotesError;

    fn execute(&self, request: Self::Request) -> Result<Self::Response, Self::Error> {
        let container = vault_root(&request.container)?;
        if !self.repository.vault_exists(&container) {
            return Ok(Vec::new());
        }
        let mut vaults: Vec<VaultInfo> = self
            .repository
            .child_roots(&container)?
            .into_iter()
            .map(|root| VaultInfo {
                name: root.name(),
                root,
            })
            .filter(|vault| !vault.name.starts_with('.'))
            .collect();
        vaults.sort_by_cached_key(|vault| vault.name.to_lowercase());
        Ok(vaults)
    }
}
