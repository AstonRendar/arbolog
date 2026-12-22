/// Whether local changes are uploaded on their own or only when the user asks.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum SyncMode {
    #[default]
    Automatic,
    Manual,
}

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
#[error("unknown sync mode `{0}`")]
pub struct UnknownSyncModeError(pub String);

impl SyncMode {
    pub fn parse(raw: &str) -> Result<Self, UnknownSyncModeError> {
        match raw {
            "automatic" => Ok(Self::Automatic),
            "manual" => Ok(Self::Manual),
            _ => Err(UnknownSyncModeError(raw.to_string())),
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Automatic => "automatic",
            Self::Manual => "manual",
        }
    }
}
