use serde_json::{json, Map, Value};

use crate::domain::model::{GitHubSession, StoredCredential};
use crate::domain::value_object::{AccessToken, RefreshToken, UnixTime};

const GITHUB_SESSION: &str = "github_session";

/// How a credential is written to the credential store: a pasted token as itself, as
/// earlier versions stored it, and a GitHub session as a JSON document.
pub fn encode_credential(credential: &StoredCredential) -> String {
    match credential {
        StoredCredential::PersonalToken(token) => token.expose().to_string(),
        StoredCredential::GitHubSession(session) => json!({
            "kind": GITHUB_SESSION,
            "access": session.access().expose(),
            "accessExpiresAt": session.access_expires_at().map(|time| time.seconds()),
            "refresh": session.refresh().map(RefreshToken::expose),
            "refreshExpiresAt": session.refresh_expires_at().map(|time| time.seconds()),
        })
        .to_string(),
    }
}

pub fn decode_credential(stored: &str) -> Result<StoredCredential, String> {
    if !stored.starts_with('{') {
        return AccessToken::new(stored)
            .map(StoredCredential::PersonalToken)
            .map_err(|error| error.to_string());
    }
    let document: Map<String, Value> =
        serde_json::from_str(stored).map_err(|error| error.to_string())?;
    if document.get("kind").and_then(Value::as_str) != Some(GITHUB_SESSION) {
        return Err("unknown credential kind".to_string());
    }
    let access = document
        .get("access")
        .and_then(Value::as_str)
        .ok_or("missing access token")
        .and_then(|raw| AccessToken::new(raw).map_err(|_| "invalid access token"))?;
    let refresh = match document.get("refresh").and_then(Value::as_str) {
        Some(raw) => Some(RefreshToken::new(raw).map_err(|error| error.to_string())?),
        None => None,
    };
    Ok(StoredCredential::GitHubSession(GitHubSession::restore(
        access,
        time_of(&document, "accessExpiresAt"),
        refresh,
        time_of(&document, "refreshExpiresAt"),
    )))
}

fn time_of(document: &Map<String, Value>, key: &str) -> Option<UnixTime> {
    document
        .get(key)
        .and_then(Value::as_u64)
        .map(UnixTime::from_seconds)
}
