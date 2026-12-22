use arbolog_notes::domain::port::{SystemTrash, SystemTrashError};
use arbolog_notes::domain::value_object::{VaultPath, VaultRoot};
use std::collections::VecDeque;
use std::sync::{Arc, Mutex};

use arbolog_sync::domain::model::GrantedTokens;
use arbolog_sync::domain::port::{
    AuthorizationPoll, AuthorizationServer, Clock, DeviceInfo, HostingError, RepositoryCatalog,
    RepositoryHost,
};
use arbolog_sync::domain::value_object::{
    AccessToken, DeviceAuthorization, DeviceName, HostedRepository, RefreshToken, RemoteUrl,
    RepositoryName, Timestamp, UnixTime,
};

#[derive(Clone)]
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

pub struct NoSystemTrash;

impl SystemTrash for NoSystemTrash {
    fn discard(&self, _root: &VaultRoot, _path: &VaultPath) -> Result<(), SystemTrashError> {
        Err(SystemTrashError("no system trash in tests".to_string()))
    }
}

#[derive(Clone, Default)]
pub struct ScriptedGitHub {
    polls: Arc<Mutex<VecDeque<AuthorizationPoll>>>,
    repositories: Arc<Mutex<Vec<HostedRepository>>>,
    new_repository_url: Arc<Mutex<Option<String>>>,
}

impl ScriptedGitHub {
    pub fn authorize_after(&self, pending: usize) {
        let mut polls = self.polls.lock().expect("polls");
        polls.extend((0..pending).map(|_| AuthorizationPoll::Pending));
        polls.push_back(AuthorizationPoll::Granted(GrantedTokens {
            access: AccessToken::new("ghu_app").expect("valid token"),
            expires_in_seconds: Some(28_800),
            refresh: Some(RefreshToken::new("ghr_app").expect("valid token")),
            refresh_expires_in_seconds: Some(15_897_600),
        }));
    }

    pub fn create_repositories_at(&self, url: &str) {
        *self.new_repository_url.lock().expect("url") = Some(url.to_string());
    }

    pub fn give_access_to(&self, full_name: &str) {
        let url = RemoteUrl::parse(&format!("https://git.example.com/{full_name}.git"))
            .expect("valid url");
        self.repositories
            .lock()
            .expect("repositories")
            .push(HostedRepository::new(full_name, url, true));
    }
}

impl AuthorizationServer for ScriptedGitHub {
    fn request_device_code(&self) -> Result<DeviceAuthorization, HostingError> {
        Ok(DeviceAuthorization::new(
            "device-code",
            "WDJB-MJHT",
            "https://github.example.com/login/device",
            5,
            900,
        )
        .expect("valid device authorization"))
    }

    fn poll(&self, _device_code: &str) -> Result<AuthorizationPoll, HostingError> {
        Ok(self
            .polls
            .lock()
            .expect("polls")
            .pop_front()
            .unwrap_or(AuthorizationPoll::Expired))
    }

    fn refresh(&self, _refresh: &RefreshToken) -> Result<GrantedTokens, HostingError> {
        Err(HostingError::Rejected)
    }
}

impl RepositoryCatalog for ScriptedGitHub {
    fn repositories(&self, _token: &AccessToken) -> Result<Vec<HostedRepository>, HostingError> {
        Ok(self.repositories.lock().expect("repositories").clone())
    }
}

impl RepositoryHost for ScriptedGitHub {
    fn create_repository(
        &self,
        name: &RepositoryName,
        private: bool,
        _token: &AccessToken,
    ) -> Result<HostedRepository, HostingError> {
        let url = self.new_repository_url.lock().expect("url").clone();
        let url = url.ok_or(HostingError::CreationNotAllowed)?;
        Ok(HostedRepository::new(
            &format!("me/{}", name.as_str()),
            RemoteUrl::parse(&url).expect("valid url"),
            private,
        ))
    }
}
