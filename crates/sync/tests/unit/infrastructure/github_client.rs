use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpListener;
use std::sync::{Arc, Mutex};
use std::thread;

use arbolog_sync::domain::port::{
    AuthorizationPoll, AuthorizationServer, HostingError, RepositoryCatalog, RepositoryHost,
};
use arbolog_sync::domain::value_object::RepositoryName;
use arbolog_sync::infrastructure::{GitHubClient, GitHubEndpoints};

use crate::support::mothers::SessionMother;

struct FakeGitHub {
    endpoints: GitHubEndpoints,
    requests: Arc<Mutex<Vec<String>>>,
}

#[test]
fn requests_a_device_code_for_the_app() {
    // Arrange
    let github = fake_github(vec![(
        200,
        r#"{"device_code":"dc","user_code":"WDJB-MJHT","verification_uri":"https://github.example.com/login/device","expires_in":900,"interval":5}"#,
    )]);

    // Act
    let authorization = client(&github).request_device_code().expect("device code");

    // Assert
    assert_eq!(
        (
            authorization.user_code(),
            github.requests()[0].starts_with("POST /login/device/code"),
            github.requests()[0].contains("client_id=Iv1.example")
        ),
        ("WDJB-MJHT", true, true)
    );
}

#[test]
fn reports_a_refused_device_code_request() {
    // Arrange
    let github = fake_github(vec![(200, r#"{"error":"device_flow_disabled"}"#)]);

    // Act
    let authorization = client(&github).request_device_code();

    // Assert
    assert_eq!(
        authorization,
        Err(HostingError::Unexpected("device_flow_disabled".to_string()))
    );
}

#[test]
fn translates_every_polling_answer() {
    // Arrange
    let github = fake_github(vec![
        (200, r#"{"error":"authorization_pending"}"#),
        (200, r#"{"error":"slow_down","interval":10}"#),
        (200, r#"{"error":"access_denied"}"#),
        (200, r#"{"error":"expired_token"}"#),
        (
            200,
            r#"{"access_token":"ghu_a","expires_in":28800,"refresh_token":"ghr_a","refresh_token_expires_in":15897600,"token_type":"bearer","scope":""}"#,
        ),
        (200, r#"{"error":"unsupported_grant_type"}"#),
    ]);
    let client = client(&github);

    // Act
    let answers: Vec<_> = (0..6).map(|_| client.poll("dc")).collect();

    // Assert
    assert_eq!(
        answers,
        vec![
            Ok(AuthorizationPoll::Pending),
            Ok(AuthorizationPoll::SlowDown {
                interval_seconds: 10
            }),
            Ok(AuthorizationPoll::Denied),
            Ok(AuthorizationPoll::Expired),
            Ok(AuthorizationPoll::Granted(SessionMother::granted(
                "ghu_a", "ghr_a"
            ))),
            Err(HostingError::Unexpected(
                "unsupported_grant_type".to_string()
            )),
        ]
    );
}

#[test]
fn refreshes_a_session_with_its_refresh_token() {
    // Arrange
    let github = fake_github(vec![(
        200,
        r#"{"access_token":"ghu_b","expires_in":28800,"refresh_token":"ghr_b","refresh_token_expires_in":15897600}"#,
    )]);

    // Act
    let tokens = client(&github).refresh(&SessionMother::refresh("ghr_a"));

    // Assert
    assert_eq!(
        (
            tokens,
            github.requests()[0].contains("grant_type=refresh_token"),
            github.requests()[0].contains("refresh_token=ghr_a")
        ),
        (Ok(SessionMother::granted("ghu_b", "ghr_b")), true, true)
    );
}

#[test]
fn reports_a_refresh_token_github_no_longer_accepts() {
    // Arrange
    let github = fake_github(vec![
        (200, r#"{"error":"bad_refresh_token"}"#),
        (200, r#"{"error":"unsupported_grant_type"}"#),
    ]);
    let client = client(&github);

    // Act
    let answers = (
        client.refresh(&SessionMother::refresh("ghr_a")),
        client.refresh(&SessionMother::refresh("ghr_a")),
    );

    // Assert
    assert_eq!(
        answers,
        (
            Err(HostingError::Rejected),
            Err(HostingError::Unexpected(
                "unsupported_grant_type".to_string()
            ))
        )
    );
}

#[test]
fn lists_the_repositories_of_every_installation() {
    // Arrange
    let github = fake_github(vec![
        (
            200,
            r#"{"total_count":2,"installations":[{"id":1},{"id":2}]}"#,
        ),
        (
            200,
            r#"{"total_count":1,"repositories":[{"full_name":"team/vault","clone_url":"https://git.example.com/team/vault.git","private":true}]}"#,
        ),
        (
            200,
            r#"{"total_count":2,"repositories":[{"full_name":"me/notes","clone_url":"https://git.example.com/me/notes.git","private":false},{"full_name":"broken"}]}"#,
        ),
    ]);

    // Act
    let repositories = client(&github).repositories(&SessionMother::access("ghu_a"));

    // Assert
    let names: Vec<String> = repositories
        .expect("repositories")
        .iter()
        .map(|repository| repository.full_name().to_string())
        .collect();
    assert_eq!(
        (
            names,
            github.requests()[1].starts_with("GET /user/installations/1/repositories"),
            github.requests()[0]
                .to_lowercase()
                .contains("authorization: bearer ghu_a")
        ),
        (
            vec!["team/vault".to_string(), "me/notes".to_string()],
            true,
            true
        )
    );
}

#[test]
fn reports_a_rejected_token_when_listing() {
    // Arrange
    let github = fake_github(vec![(401, r#"{"message":"Bad credentials"}"#)]);

    // Act
    let repositories = client(&github).repositories(&SessionMother::access("ghu_a"));

    // Assert
    assert_eq!(repositories, Err(HostingError::Rejected));
}

#[test]
fn creates_a_repository_for_the_account() {
    // Arrange
    let github = fake_github(vec![(
        201,
        r#"{"full_name":"me/notes","clone_url":"https://git.example.com/me/notes.git","private":true}"#,
    )]);

    // Act
    let repository =
        client(&github).create_repository(&name(), true, &SessionMother::access("ghu_a"));

    // Assert
    let request = github.requests()[0].clone();
    assert_eq!(
        (
            repository,
            request.starts_with("POST /user/repos"),
            request.contains(r#""name":"notes""#),
            request.contains(r#""private":true"#)
        ),
        (Ok(SessionMother::repository("me/notes")), true, true, true)
    );
}

#[test]
fn explains_why_a_repository_was_not_created() {
    // Arrange
    let github = fake_github(vec![
        (401, r#"{"message":"Bad credentials"}"#),
        (
            403,
            r#"{"message":"Resource not accessible by integration"}"#,
        ),
        (
            422,
            r#"{"message":"Repository creation failed.","errors":[{"message":"name already exists on this account"}]}"#,
        ),
        (422, r#"{"message":"Validation Failed"}"#),
        (201, r#"{"id":1}"#),
    ]);
    let client = client(&github);
    let token = SessionMother::access("ghu_a");

    // Act
    let answers: Vec<_> = (0..5)
        .map(|_| client.create_repository(&name(), true, &token))
        .collect();

    // Assert
    assert_eq!(
        answers,
        vec![
            Err(HostingError::Rejected),
            Err(HostingError::CreationNotAllowed),
            Err(HostingError::NameTaken),
            Err(HostingError::Unexpected("Validation Failed".to_string())),
            Err(HostingError::Unexpected("missing `clone_url`".to_string())),
        ]
    );
}

#[test]
fn reports_server_errors_and_malformed_replies() {
    // Arrange
    let github = fake_github(vec![
        (502, r#"{"message":"Bad gateway"}"#),
        (502, "<html>Bad gateway</html>"),
        (200, r#"{"unexpected":true}"#),
        (200, "not json"),
    ]);
    let client = client(&github);
    let token = SessionMother::access("ghu_a");

    // Act
    let answers = (
        client.repositories(&token),
        client.repositories(&token),
        client.repositories(&token),
        client.poll("dc"),
    );

    // Assert
    assert!(matches!(
        answers,
        (
            Err(HostingError::Network(_)),
            Err(HostingError::Network(_)),
            Err(HostingError::Unexpected(_)),
            Err(HostingError::Unexpected(_))
        )
    ));
}

#[test]
fn reports_an_unreachable_github_as_a_network_error() {
    // Arrange
    let endpoints = GitHubEndpoints {
        web: "http://127.0.0.1:9".to_string(),
        api: "http://127.0.0.1:9".to_string(),
    };

    // Act
    let answer = GitHubClient::new("Iv1.example", endpoints).poll("dc");

    // Assert
    assert!(matches!(answer, Err(HostingError::Network(_))));
}

#[test]
fn talks_to_github_by_default() {
    // Arrange
    let endpoints = GitHubEndpoints::default();

    // Act
    let hosts = (endpoints.web.as_str(), endpoints.api.as_str());

    // Assert
    assert_eq!(hosts, ("https://github.com", "https://api.github.com"));
}

impl FakeGitHub {
    fn requests(&self) -> Vec<String> {
        self.requests.lock().expect("requests").clone()
    }
}

fn name() -> RepositoryName {
    RepositoryName::parse("notes").expect("valid name")
}

fn client(github: &FakeGitHub) -> GitHubClient {
    GitHubClient::new("Iv1.example", github.endpoints.clone())
}

fn fake_github(replies: Vec<(u16, &'static str)>) -> FakeGitHub {
    let listener = TcpListener::bind("127.0.0.1:0").expect("listener");
    let address = format!("http://{}", listener.local_addr().expect("address"));
    let requests = Arc::new(Mutex::new(Vec::new()));
    let recorded = Arc::clone(&requests);
    thread::spawn(move || {
        for (status, body) in replies {
            let (mut stream, _) = listener.accept().expect("connection");
            let request = read_request(&mut stream);
            recorded.lock().expect("requests").push(request);
            let reply = format!(
                "HTTP/1.1 {status} OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                body.len()
            );
            stream.write_all(reply.as_bytes()).expect("reply");
        }
    });
    FakeGitHub {
        endpoints: GitHubEndpoints {
            web: address.clone(),
            api: address,
        },
        requests,
    }
}

fn read_request(stream: &mut std::net::TcpStream) -> String {
    let mut reader = BufReader::new(stream);
    let mut head = String::new();
    let mut length = 0;
    loop {
        let mut line = String::new();
        reader.read_line(&mut line).expect("header");
        if let Some(value) = line.to_lowercase().strip_prefix("content-length:") {
            length = value.trim().parse().unwrap_or(0);
        }
        head.push_str(&line);
        if line == "\r\n" || line.is_empty() {
            break;
        }
    }
    let mut body = vec![0; length];
    reader.read_exact(&mut body).expect("body");
    head + &String::from_utf8_lossy(&body)
}
