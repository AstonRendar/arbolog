use crate::domain::value_object::{AccessToken, RefreshToken, UnixTime};

const RENEWAL_MARGIN_SECONDS: u64 = 5 * 60;

/// Tokens GitHub grants when a sign-in completes or a session is refreshed.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GrantedTokens {
    pub access: AccessToken,
    pub expires_in_seconds: Option<u64>,
    pub refresh: Option<RefreshToken>,
    pub refresh_expires_in_seconds: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GitHubSession {
    access: AccessToken,
    access_expires_at: Option<UnixTime>,
    refresh: Option<RefreshToken>,
    refresh_expires_at: Option<UnixTime>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Renewal {
    Current(AccessToken),
    Due(RefreshToken),
    Ended,
}

impl GitHubSession {
    pub fn restore(
        access: AccessToken,
        access_expires_at: Option<UnixTime>,
        refresh: Option<RefreshToken>,
        refresh_expires_at: Option<UnixTime>,
    ) -> Self {
        Self {
            access,
            access_expires_at,
            refresh,
            refresh_expires_at,
        }
    }

    pub fn granted(tokens: GrantedTokens, now: UnixTime) -> Self {
        Self {
            access: tokens.access,
            access_expires_at: tokens.expires_in_seconds.map(|s| now.plus_seconds(s)),
            refresh_expires_at: tokens
                .refresh
                .as_ref()
                .and(tokens.refresh_expires_in_seconds)
                .map(|s| now.plus_seconds(s)),
            refresh: tokens.refresh,
        }
    }

    /// What the session allows at `now`: its access token while it has more than five
    /// minutes left, a refresh when that is near and the refresh token still lives, or
    /// the end of the session once both have expired.
    pub fn renewal(&self, now: UnixTime) -> Renewal {
        let Some(expires_at) = self.access_expires_at else {
            return Renewal::Current(self.access.clone());
        };
        if now
            .plus_seconds(RENEWAL_MARGIN_SECONDS)
            .is_before(&expires_at)
        {
            return Renewal::Current(self.access.clone());
        }
        match &self.refresh {
            Some(refresh) if self.refresh_is_alive(now) => Renewal::Due(refresh.clone()),
            _ if now.is_before(&expires_at) => Renewal::Current(self.access.clone()),
            _ => Renewal::Ended,
        }
    }

    pub fn access(&self) -> &AccessToken {
        &self.access
    }

    pub fn access_expires_at(&self) -> Option<UnixTime> {
        self.access_expires_at
    }

    pub fn refresh(&self) -> Option<&RefreshToken> {
        self.refresh.as_ref()
    }

    pub fn refresh_expires_at(&self) -> Option<UnixTime> {
        self.refresh_expires_at
    }

    fn refresh_is_alive(&self, now: UnixTime) -> bool {
        self.refresh_expires_at
            .is_none_or(|expires_at| now.is_before(&expires_at))
    }
}
