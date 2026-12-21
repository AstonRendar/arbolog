use std::fmt;

const DEFAULT_INTERVAL_SECONDS: u64 = 5;

/// A pending device flow sign-in: the user enters `user_code` at `verification_uri`
/// while the app polls with `device_code` every `interval_seconds`.
#[derive(Clone, PartialEq, Eq)]
pub struct DeviceAuthorization {
    device_code: String,
    user_code: String,
    verification_uri: String,
    interval_seconds: u64,
    expires_in_seconds: u64,
}

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
#[error("invalid device authorization")]
pub struct InvalidDeviceAuthorizationError;

impl DeviceAuthorization {
    pub fn new(
        device_code: &str,
        user_code: &str,
        verification_uri: &str,
        interval_seconds: u64,
        expires_in_seconds: u64,
    ) -> Result<Self, InvalidDeviceAuthorizationError> {
        if device_code.trim().is_empty()
            || user_code.trim().is_empty()
            || !verification_uri.starts_with("https://")
        {
            return Err(InvalidDeviceAuthorizationError);
        }
        Ok(Self {
            device_code: device_code.to_string(),
            user_code: user_code.to_string(),
            verification_uri: verification_uri.to_string(),
            interval_seconds: if interval_seconds == 0 {
                DEFAULT_INTERVAL_SECONDS
            } else {
                interval_seconds
            },
            expires_in_seconds,
        })
    }

    pub fn device_code(&self) -> &str {
        &self.device_code
    }

    pub fn user_code(&self) -> &str {
        &self.user_code
    }

    pub fn verification_uri(&self) -> &str {
        &self.verification_uri
    }

    pub fn interval_seconds(&self) -> u64 {
        self.interval_seconds
    }

    pub fn expires_in_seconds(&self) -> u64 {
        self.expires_in_seconds
    }
}

impl fmt::Debug for DeviceAuthorization {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("DeviceAuthorization")
            .field("device_code", &"***")
            .field("user_code", &self.user_code)
            .field("verification_uri", &self.verification_uri)
            .field("interval_seconds", &self.interval_seconds)
            .field("expires_in_seconds", &self.expires_in_seconds)
            .finish()
    }
}
