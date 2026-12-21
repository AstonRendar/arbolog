use super::GitHubSession;
use crate::domain::value_object::AccessToken;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StoredCredential {
    PersonalToken(AccessToken),
    GitHubSession(GitHubSession),
}
