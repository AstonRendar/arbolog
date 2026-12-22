const MAX_LENGTH: usize = 100;
const RESERVED_SUFFIX: &str = ".git";

/// The name of a repository on the hosting service, without its owner.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RepositoryName(String);

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
#[error("invalid repository name `{0}`")]
pub struct InvalidRepositoryNameError(pub String);

impl RepositoryName {
    pub fn parse(raw: &str) -> Result<Self, InvalidRepositoryNameError> {
        let name = raw.trim();
        if is_valid(name) {
            Ok(Self(name.to_string()))
        } else {
            Err(InvalidRepositoryNameError(raw.to_string()))
        }
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

fn is_valid(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= MAX_LENGTH
        && name.chars().all(is_allowed)
        && name.chars().any(|c| c != '.')
        && !name.to_ascii_lowercase().ends_with(RESERVED_SUFFIX)
}

fn is_allowed(character: char) -> bool {
    character.is_ascii_alphanumeric() || matches!(character, '-' | '_' | '.')
}
