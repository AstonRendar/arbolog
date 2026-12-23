use arbolog_sync::domain::port::{Clock, DeviceInfo};
use arbolog_sync::domain::value_object::{DeviceName, Timestamp, UnixTime};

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
        std::sync::Mutex<std::collections::VecDeque<arbolog_sync::domain::port::AuthorizationPoll>>,
    pub lost_polls: std::sync::Mutex<usize>,
    pub refreshed: std::sync::Mutex<Option<arbolog_sync::domain::model::GrantedTokens>>,
    pub refreshes: std::sync::Mutex<usize>,
    pub repositories: Vec<arbolog_sync::domain::value_object::HostedRepository>,
    pub new_repository_url: Option<String>,
}

impl arbolog_sync::domain::port::AuthorizationServer for ScriptedGitHub {
    fn request_device_code(
        &self,
    ) -> Result<
        arbolog_sync::domain::value_object::DeviceAuthorization,
        arbolog_sync::domain::port::HostingError,
    > {
        Ok(
            arbolog_sync::domain::value_object::DeviceAuthorization::new(
                "device-code",
                "WDJB-MJHT",
                "https://github.example.com/login/device",
                5,
                900,
            )
            .expect("valid device authorization"),
        )
    }

    fn poll(
        &self,
        _device_code: &str,
    ) -> Result<
        arbolog_sync::domain::port::AuthorizationPoll,
        arbolog_sync::domain::port::HostingError,
    > {
        let mut lost = self.lost_polls.lock().expect("lost polls");
        if *lost > 0 {
            *lost -= 1;
            return Err(arbolog_sync::domain::port::HostingError::Network(
                "offline".to_string(),
            ));
        }
        Ok(self
            .polls
            .lock()
            .expect("polls")
            .pop_front()
            .unwrap_or(arbolog_sync::domain::port::AuthorizationPoll::Expired))
    }

    fn refresh(
        &self,
        _refresh: &arbolog_sync::domain::value_object::RefreshToken,
    ) -> Result<arbolog_sync::domain::model::GrantedTokens, arbolog_sync::domain::port::HostingError>
    {
        *self.refreshes.lock().expect("refreshes") += 1;
        self.refreshed
            .lock()
            .expect("refreshed")
            .clone()
            .ok_or(arbolog_sync::domain::port::HostingError::Rejected)
    }
}

impl arbolog_sync::domain::port::RepositoryCatalog for ScriptedGitHub {
    fn repositories(
        &self,
        _token: &arbolog_sync::domain::value_object::AccessToken,
    ) -> Result<
        Vec<arbolog_sync::domain::value_object::HostedRepository>,
        arbolog_sync::domain::port::HostingError,
    > {
        Ok(self.repositories.clone())
    }
}

impl arbolog_sync::domain::port::RepositoryHost for ScriptedGitHub {
    fn create_repository(
        &self,
        name: &arbolog_sync::domain::value_object::RepositoryName,
        private: bool,
        _token: &arbolog_sync::domain::value_object::AccessToken,
    ) -> Result<
        arbolog_sync::domain::value_object::HostedRepository,
        arbolog_sync::domain::port::HostingError,
    > {
        let url = self
            .new_repository_url
            .as_ref()
            .ok_or(arbolog_sync::domain::port::HostingError::NameTaken)?;
        Ok(arbolog_sync::domain::value_object::HostedRepository::new(
            &format!("me/{}", name.as_str()),
            arbolog_sync::domain::value_object::RemoteUrl::parse(url).expect("valid url"),
            private,
        ))
    }
}
