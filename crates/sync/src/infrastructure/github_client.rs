use std::time::Duration;

use reqwest::blocking::{Client, RequestBuilder, Response};
use reqwest::{Method, StatusCode};
use serde_json::{json, Value};

use crate::domain::model::GrantedTokens;
use crate::domain::port::{
    AuthorizationPoll, AuthorizationServer, HostingError, RepositoryCatalog, RepositoryHost,
};
use crate::domain::value_object::{
    AccessToken, DeviceAuthorization, HostedRepository, RefreshToken, RemoteUrl, RepositoryName,
};

const USER_AGENT: &str = "Arbolog";
const TIMEOUT: Duration = Duration::from_secs(30);
const PAGE_SIZE: usize = 100;
const DEVICE_GRANT: &str = "urn:ietf:params:oauth:grant-type:device_code";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GitHubEndpoints {
    pub web: String,
    pub api: String,
}

impl Default for GitHubEndpoints {
    fn default() -> Self {
        Self {
            web: "https://github.com".to_string(),
            api: "https://api.github.com".to_string(),
        }
    }
}

/// The Arbolog GitHub App seen from the device: its OAuth device flow and the repositories
/// its installations reach.
#[derive(Debug, Clone)]
pub struct GitHubClient {
    client_id: String,
    endpoints: GitHubEndpoints,
}

impl GitHubClient {
    pub fn new(client_id: &str, endpoints: GitHubEndpoints) -> Self {
        Self {
            client_id: client_id.to_string(),
            endpoints,
        }
    }

    fn http() -> Result<Client, HostingError> {
        Client::builder()
            .user_agent(USER_AGENT)
            .timeout(TIMEOUT)
            .build()
            .map_err(|error| HostingError::Unexpected(error.to_string()))
    }

    fn post_form(&self, path: &str, form: &[(&str, &str)]) -> Result<Value, HostingError> {
        let request = Self::http()?
            .post(format!("{}{path}", self.endpoints.web))
            .header("Accept", "application/json")
            .form(form);
        json_of(send(request)?)
    }

    fn api_request(
        &self,
        method: Method,
        path: &str,
        token: &AccessToken,
    ) -> Result<RequestBuilder, HostingError> {
        Ok(Self::http()?
            .request(method, format!("{}{path}", self.endpoints.api))
            .header("Accept", "application/vnd.github+json")
            .header("X-GitHub-Api-Version", "2022-11-28")
            .bearer_auth(token.expose()))
    }

    fn get_api(&self, path: &str, token: &AccessToken) -> Result<Value, HostingError> {
        let response = send(self.api_request(Method::GET, path, token)?)?;
        if matches!(
            response.status(),
            StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN
        ) {
            return Err(HostingError::Rejected);
        }
        json_of(response)
    }

    fn token_request(&self, form: &[(&str, &str)]) -> Result<TokenReply, HostingError> {
        let reply = self.post_form("/login/oauth/access_token", form)?;
        if let Some(error) = reply.get("error").and_then(Value::as_str) {
            return Ok(TokenReply::Failed(error.to_string(), interval_of(&reply)));
        }
        granted_tokens(&reply).map(TokenReply::Granted)
    }

    fn installation_ids(&self, token: &AccessToken) -> Result<Vec<u64>, HostingError> {
        let mut ids = Vec::new();
        for page in 1.. {
            let reply = self.get_api(
                &format!("/user/installations?per_page={PAGE_SIZE}&page={page}"),
                token,
            )?;
            let installations = list_of(&reply, "installations")?;
            ids.extend(
                installations
                    .iter()
                    .filter_map(|installation| installation.get("id").and_then(Value::as_u64)),
            );
            if installations.len() < PAGE_SIZE {
                break;
            }
        }
        Ok(ids)
    }

    fn installation_repositories(
        &self,
        installation: u64,
        token: &AccessToken,
    ) -> Result<Vec<HostedRepository>, HostingError> {
        let mut repositories = Vec::new();
        for page in 1.. {
            let reply = self.get_api(
                &format!(
                    "/user/installations/{installation}/repositories?per_page={PAGE_SIZE}&page={page}"
                ),
                token,
            )?;
            let listed = list_of(&reply, "repositories")?;
            repositories.extend(listed.iter().filter_map(hosted_repository));
            if listed.len() < PAGE_SIZE {
                break;
            }
        }
        Ok(repositories)
    }
}

enum TokenReply {
    Granted(GrantedTokens),
    Failed(String, Option<u64>),
}

impl AuthorizationServer for GitHubClient {
    fn request_device_code(&self) -> Result<DeviceAuthorization, HostingError> {
        let reply = self.post_form("/login/device/code", &[("client_id", &self.client_id)])?;
        if let Some(error) = reply.get("error").and_then(Value::as_str) {
            return Err(HostingError::Unexpected(error.to_string()));
        }
        DeviceAuthorization::new(
            text_of(&reply, "device_code"),
            text_of(&reply, "user_code"),
            text_of(&reply, "verification_uri"),
            reply.get("interval").and_then(Value::as_u64).unwrap_or(0),
            reply.get("expires_in").and_then(Value::as_u64).unwrap_or(0),
        )
        .map_err(|error| HostingError::Unexpected(error.to_string()))
    }

    fn poll(&self, device_code: &str) -> Result<AuthorizationPoll, HostingError> {
        let reply = self.token_request(&[
            ("client_id", &self.client_id),
            ("device_code", device_code),
            ("grant_type", DEVICE_GRANT),
        ])?;
        Ok(match reply {
            TokenReply::Granted(tokens) => AuthorizationPoll::Granted(tokens),
            TokenReply::Failed(error, interval) => match error.as_str() {
                "authorization_pending" => AuthorizationPoll::Pending,
                "slow_down" => AuthorizationPoll::SlowDown {
                    interval_seconds: interval.unwrap_or(10),
                },
                "access_denied" => AuthorizationPoll::Denied,
                "expired_token" | "incorrect_device_code" | "bad_verification_code" => {
                    AuthorizationPoll::Expired
                }
                _ => return Err(HostingError::Unexpected(error)),
            },
        })
    }

    fn refresh(&self, refresh: &RefreshToken) -> Result<GrantedTokens, HostingError> {
        let reply = self.token_request(&[
            ("client_id", &self.client_id),
            ("grant_type", "refresh_token"),
            ("refresh_token", refresh.expose()),
        ])?;
        match reply {
            TokenReply::Granted(tokens) => Ok(tokens),
            TokenReply::Failed(error, _) if error == "bad_refresh_token" => {
                Err(HostingError::Rejected)
            }
            TokenReply::Failed(error, _) => Err(HostingError::Unexpected(error)),
        }
    }
}

impl RepositoryCatalog for GitHubClient {
    fn repositories(&self, token: &AccessToken) -> Result<Vec<HostedRepository>, HostingError> {
        let mut repositories = Vec::new();
        for installation in self.installation_ids(token)? {
            repositories.extend(self.installation_repositories(installation, token)?);
        }
        Ok(repositories)
    }
}

impl RepositoryHost for GitHubClient {
    fn create_repository(
        &self,
        name: &RepositoryName,
        private: bool,
        token: &AccessToken,
    ) -> Result<HostedRepository, HostingError> {
        let body = json!({ "name": name.as_str(), "private": private });
        let request = self
            .api_request(Method::POST, "/user/repos", token)?
            .header("Content-Type", "application/json")
            .body(body.to_string());
        let response = send(request)?;
        match response.status() {
            StatusCode::UNAUTHORIZED => return Err(HostingError::Rejected),
            StatusCode::FORBIDDEN | StatusCode::NOT_FOUND => {
                return Err(HostingError::CreationNotAllowed)
            }
            StatusCode::UNPROCESSABLE_ENTITY => return Err(refused_creation(&json_of(response)?)),
            _ => {}
        }
        let created = json_of(response)?;
        hosted_repository(&created)
            .ok_or_else(|| HostingError::Unexpected("missing `clone_url`".to_string()))
    }
}

fn refused_creation(reply: &Value) -> HostingError {
    let taken = reply
        .get("errors")
        .and_then(Value::as_array)
        .is_some_and(|errors| {
            errors
                .iter()
                .any(|error| text_of(error, "message").contains("already exists"))
        });
    if taken {
        HostingError::NameTaken
    } else {
        HostingError::Unexpected(text_of(reply, "message").to_string())
    }
}

fn send(request: RequestBuilder) -> Result<Response, HostingError> {
    request
        .send()
        .map_err(|error| HostingError::Network(error.to_string()))
}

fn json_of(response: Response) -> Result<Value, HostingError> {
    let status = response.status();
    let body: Value = response
        .json()
        .map_err(|error| HostingError::Unexpected(error.to_string()))?;
    if status.is_server_error() {
        return Err(HostingError::Network(status.to_string()));
    }
    Ok(body)
}

fn granted_tokens(reply: &Value) -> Result<GrantedTokens, HostingError> {
    let access = AccessToken::new(text_of(reply, "access_token"))
        .map_err(|error| HostingError::Unexpected(error.to_string()))?;
    let refresh = match reply.get("refresh_token").and_then(Value::as_str) {
        Some(raw) => Some(
            RefreshToken::new(raw).map_err(|error| HostingError::Unexpected(error.to_string()))?,
        ),
        None => None,
    };
    Ok(GrantedTokens {
        access,
        expires_in_seconds: reply.get("expires_in").and_then(Value::as_u64),
        refresh,
        refresh_expires_in_seconds: reply
            .get("refresh_token_expires_in")
            .and_then(Value::as_u64),
    })
}

fn hosted_repository(repository: &Value) -> Option<HostedRepository> {
    let full_name = repository.get("full_name").and_then(Value::as_str)?;
    let url = RemoteUrl::parse(repository.get("clone_url").and_then(Value::as_str)?).ok()?;
    let private = repository
        .get("private")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    Some(HostedRepository::new(full_name, url, private))
}

fn list_of<'a>(reply: &'a Value, key: &str) -> Result<&'a Vec<Value>, HostingError> {
    reply
        .get(key)
        .and_then(Value::as_array)
        .ok_or_else(|| HostingError::Unexpected(format!("missing `{key}`")))
}

fn text_of<'a>(reply: &'a Value, key: &str) -> &'a str {
    reply.get(key).and_then(Value::as_str).unwrap_or_default()
}

fn interval_of(reply: &Value) -> Option<u64> {
    reply.get("interval").and_then(Value::as_u64)
}
