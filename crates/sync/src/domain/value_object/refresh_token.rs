use std::fmt;

#[derive(Clone, PartialEq, Eq)]
pub struct RefreshToken(String);

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
#[error("refresh token is empty or contains whitespace")]
pub struct InvalidRefreshTokenError;

impl RefreshToken {
    pub fn new(raw: &str) -> Result<Self, InvalidRefreshTokenError> {
        if raw.is_empty() || raw.chars().any(char::is_whitespace) {
            return Err(InvalidRefreshTokenError);
        }
        Ok(Self(raw.to_string()))
    }

    pub fn expose(&self) -> &str {
        &self.0
    }
}

impl fmt::Debug for RefreshToken {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("RefreshToken(***)")
    }
}
