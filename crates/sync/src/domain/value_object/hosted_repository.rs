use super::RemoteUrl;

/// A repository the signed-in account has given Arbolog access to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HostedRepository {
    full_name: String,
    url: RemoteUrl,
    private: bool,
}

impl HostedRepository {
    pub fn new(full_name: &str, url: RemoteUrl, private: bool) -> Self {
        Self {
            full_name: full_name.to_string(),
            url,
            private,
        }
    }

    pub fn full_name(&self) -> &str {
        &self.full_name
    }

    pub fn url(&self) -> &RemoteUrl {
        &self.url
    }

    pub fn is_private(&self) -> bool {
        self.private
    }
}
