use arbolog_shared::application::use_case::UseCase;

use crate::domain::model::StoredCredential;
use crate::domain::port::{CredentialRepository, CredentialStoreError};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CredentialKind {
    None,
    PersonalToken,
    GitHubSession,
}

pub struct DescribeCredentials<R> {
    repository: R,
}

impl<R: CredentialRepository> DescribeCredentials<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }
}

impl<R: CredentialRepository> UseCase for DescribeCredentials<R> {
    type Request = ();
    type Response = CredentialKind;
    type Error = CredentialStoreError;

    fn execute(&self, _: Self::Request) -> Result<Self::Response, Self::Error> {
        Ok(match self.repository.load()? {
            None => CredentialKind::None,
            Some(StoredCredential::PersonalToken(_)) => CredentialKind::PersonalToken,
            Some(StoredCredential::GitHubSession(_)) => CredentialKind::GitHubSession,
        })
    }
}
