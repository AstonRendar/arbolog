use jade_sync::domain::port::{Clock, DeviceInfo};
use jade_sync::domain::value_object::{DeviceName, Timestamp, UnixTime};

pub struct FixedClock;

impl Clock for FixedClock {
    fn now(&self) -> Timestamp {
        Timestamp::new(2026, 11, 21, 22, 45).expect("valid timestamp")
    }

    fn unix_time(&self) -> UnixTime {
        UnixTime::from_seconds(1_795_301_100)
    }
}

pub struct NamedDevice(pub String);

impl DeviceInfo for NamedDevice {
    fn device_name(&self) -> DeviceName {
        DeviceName::parse(&self.0).expect("valid device name")
    }
}

#[derive(Debug, Default)]
pub struct ScriptedGitHub {
    pub polls:
        std::sync::Mutex<std::collections::VecDeque<jade_sync::domain::port::AuthorizationPoll>>,
    pub refreshed: std::sync::Mutex<Option<jade_sync::domain::model::GrantedTokens>>,
    pub refreshes: std::sync::Mutex<usize>,
    pub repositories: Vec<jade_sync::domain::value_object::HostedRepository>,
}

impl jade_sync::domain::port::AuthorizationServer for ScriptedGitHub {
    fn request_device_code(
        &self,
    ) -> Result<
        jade_sync::domain::value_object::DeviceAuthorization,
        jade_sync::domain::port::HostingError,
    > {
        Ok(jade_sync::domain::value_object::DeviceAuthorization::new(
            "device-code",
            "WDJB-MJHT",
            "https://github.example.com/login/device",
            5,
            900,
        )
        .expect("valid device authorization"))
    }

    fn poll(
        &self,
        _device_code: &str,
    ) -> Result<jade_sync::domain::port::AuthorizationPoll, jade_sync::domain::port::HostingError>
    {
        Ok(self
            .polls
            .lock()
            .expect("polls")
            .pop_front()
            .unwrap_or(jade_sync::domain::port::AuthorizationPoll::Expired))
    }

    fn refresh(
        &self,
        _refresh: &jade_sync::domain::value_object::RefreshToken,
    ) -> Result<jade_sync::domain::model::GrantedTokens, jade_sync::domain::port::HostingError>
    {
        *self.refreshes.lock().expect("refreshes") += 1;
        self.refreshed
            .lock()
            .expect("refreshed")
            .clone()
            .ok_or(jade_sync::domain::port::HostingError::Rejected)
    }
}

impl jade_sync::domain::port::RepositoryCatalog for ScriptedGitHub {
    fn repositories(
        &self,
        _token: &jade_sync::domain::value_object::AccessToken,
    ) -> Result<
        Vec<jade_sync::domain::value_object::HostedRepository>,
        jade_sync::domain::port::HostingError,
    > {
        Ok(self.repositories.clone())
    }
}
