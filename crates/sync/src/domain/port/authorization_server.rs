use super::HostingError;
use crate::domain::model::GrantedTokens;
use crate::domain::value_object::{DeviceAuthorization, RefreshToken};

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum AuthorizationPoll {
    Pending,
    SlowDown { interval_seconds: u64 },
    Granted(GrantedTokens),
    Denied,
    Expired,
}

/// GitHub's OAuth device flow for the Arbolog GitHub App.
pub trait AuthorizationServer {
    fn request_device_code(&self) -> Result<DeviceAuthorization, HostingError>;
    fn poll(&self, device_code: &str) -> Result<AuthorizationPoll, HostingError>;
    fn refresh(&self, refresh: &RefreshToken) -> Result<GrantedTokens, HostingError>;
}

impl<A: AuthorizationServer> AuthorizationServer for &A {
    fn request_device_code(&self) -> Result<DeviceAuthorization, HostingError> {
        (**self).request_device_code()
    }

    fn poll(&self, device_code: &str) -> Result<AuthorizationPoll, HostingError> {
        (**self).poll(device_code)
    }

    fn refresh(&self, refresh: &RefreshToken) -> Result<GrantedTokens, HostingError> {
        (**self).refresh(refresh)
    }
}
