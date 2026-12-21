#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum HostingError {
    #[error("the hosting service rejected the credentials")]
    Rejected,
    #[error("network error: {0}")]
    Network(String),
    #[error("unexpected response: {0}")]
    Unexpected(String),
}
