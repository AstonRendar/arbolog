use arbolog_shared::application::use_case::UseCase;
use arbolog_sync::application::preview_publication::{
    PreviewPublication, PreviewPublicationError, PreviewPublicationRequest,
};
use arbolog_sync::domain::port::{FolderContents, VersionControlError};
use mockall::predicate::eq;

use crate::support::mocks::MockVersionControl;
use crate::support::mothers::{SyncMother, VAULT_DIR};

#[test]
fn tells_what_would_be_uploaded() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    version_control
        .expect_folder_contents()
        .with(eq(SyncMother::working_directory()))
        .returning(|_| Ok(contents()));

    // Act
    let preview = PreviewPublication::new(version_control).execute(request(VAULT_DIR));

    // Assert
    assert_eq!(preview, Ok(contents()));
}

#[test]
fn fails_when_the_folder_cannot_be_read() {
    // Arrange
    let mut version_control = MockVersionControl::new();
    version_control
        .expect_folder_contents()
        .returning(|_| Err(VersionControlError::Backend("denied".to_string())));

    // Act
    let preview = PreviewPublication::new(version_control).execute(request(VAULT_DIR));

    // Assert
    assert_eq!(
        preview,
        Err(PreviewPublicationError::VersionControl(
            VersionControlError::Backend("denied".to_string())
        ))
    );
}

#[test]
fn rejects_a_relative_folder() {
    // Arrange
    let version_control = MockVersionControl::new();

    // Act
    let preview = PreviewPublication::new(version_control).execute(request("notes"));

    // Assert
    assert!(matches!(
        preview,
        Err(PreviewPublicationError::InvalidWorkingDirectory(_))
    ));
}

fn request(working_directory: &str) -> PreviewPublicationRequest {
    PreviewPublicationRequest {
        working_directory: working_directory.to_string(),
    }
}

fn contents() -> FolderContents {
    FolderContents {
        files: 3,
        oversized: Vec::new(),
    }
}
