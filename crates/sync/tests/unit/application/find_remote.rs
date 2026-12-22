use arbolog_shared::application::use_case::UseCase;
use arbolog_sync::application::find_remote::{FindRemote, FindRemoteError, FindRemoteRequest};
use arbolog_sync::domain::value_object::RemoteUrl;

use crate::support::mocks::MockVersionControl;
use crate::support::mothers::VAULT_DIR;

const URL: &str = "https://git.example.com/me/notes.git";

#[test]
fn finds_the_remote_of_a_repository() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    version_control
        .expect_is_repository()
        .returning(|_| Ok(true));
    version_control
        .expect_remote()
        .returning(|_| Ok(RemoteUrl::parse(URL).ok()));

    // Act
    let remote = FindRemote::new(version_control).execute(request(VAULT_DIR));

    // Assert
    assert_eq!(remote, Ok(RemoteUrl::parse(URL).ok()));
}

#[test]
fn a_plain_folder_has_no_remote() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    version_control
        .expect_is_repository()
        .returning(|_| Ok(false));
    version_control.expect_remote().never();

    // Act
    let remote = FindRemote::new(version_control).execute(request(VAULT_DIR));

    // Assert
    assert_eq!(remote, Ok(None));
}

#[test]
fn rejects_a_relative_folder() {
    // Arrange
    let version_control = MockVersionControl::new();

    // Act
    let remote = FindRemote::new(version_control).execute(request("notes"));

    // Assert
    assert!(matches!(
        remote,
        Err(FindRemoteError::InvalidWorkingDirectory(_))
    ));
}

fn request(working_directory: &str) -> FindRemoteRequest {
    FindRemoteRequest {
        working_directory: working_directory.to_string(),
    }
}
