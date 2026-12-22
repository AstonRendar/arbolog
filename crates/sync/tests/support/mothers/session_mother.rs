use arbolog_sync::domain::model::{GitHubSession, GrantedTokens};
use arbolog_sync::domain::value_object::{
    AccessToken, DeviceAuthorization, HostedRepository, RefreshToken, RemoteUrl, UnixTime,
};

const NOW: u64 = 1_800_000_000;
pub const EIGHT_HOURS: u64 = 28_800;
pub const SIX_MONTHS: u64 = 15_897_600;

pub struct SessionMother;

impl SessionMother {
    pub fn now() -> UnixTime {
        UnixTime::from_seconds(NOW)
    }

    pub fn access(raw: &str) -> AccessToken {
        AccessToken::new(raw).expect("valid access token")
    }

    pub fn refresh(raw: &str) -> RefreshToken {
        RefreshToken::new(raw).expect("valid refresh token")
    }

    pub fn granted(access: &str, refresh: &str) -> GrantedTokens {
        GrantedTokens {
            access: Self::access(access),
            expires_in_seconds: Some(EIGHT_HOURS),
            refresh: Some(Self::refresh(refresh)),
            refresh_expires_in_seconds: Some(SIX_MONTHS),
        }
    }

    pub fn expiring_in(seconds: u64) -> GitHubSession {
        GitHubSession::restore(
            Self::access("ghu_current"),
            Some(Self::now().plus_seconds(seconds)),
            Some(Self::refresh("ghr_current")),
            Some(Self::now().plus_seconds(SIX_MONTHS)),
        )
    }

    pub fn device_authorization() -> DeviceAuthorization {
        DeviceAuthorization::new(
            "device-code-1",
            "WDJB-MJHT",
            "https://github.example.com/login/device",
            5,
            900,
        )
        .expect("valid device authorization")
    }

    pub fn repository(full_name: &str) -> HostedRepository {
        HostedRepository::new(
            full_name,
            RemoteUrl::parse(&format!("https://git.example.com/{full_name}.git"))
                .expect("valid remote"),
            true,
        )
    }
}
