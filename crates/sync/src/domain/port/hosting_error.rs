#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum HostingError {
    #[error("the hosting service rejected the credentials")]
    Rejected,
    #[error("the account has not let the app create repositories")]
    CreationNotAllowed,
    #[error("the account already has a repository with that name")]
    NameTaken,
    #[error("network error: {0}")]
    Network(String),
    #[error("unexpected response: {0}")]
    Unexpected(String),
}
