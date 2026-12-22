use arbolog_sync::domain::model::{GitHubSession, StoredCredential};
use arbolog_sync::infrastructure::{decode_credential, encode_credential};

use crate::support::mothers::{SessionMother, SyncMother};

#[test]
fn stores_a_pasted_token_as_itself_like_earlier_versions() {
    // Arrange
    let credential = StoredCredential::PersonalToken(SyncMother::token());

    // Act
    let stored = encode_credential(&credential);

    // Assert
    assert_eq!(stored, "token-123");
}

#[test]
fn reads_a_token_stored_by_earlier_versions() {
    // Arrange
    let stored = "token-123";

    // Act
    let credential = decode_credential(stored);

    // Assert
    assert_eq!(
        credential,
        Ok(StoredCredential::PersonalToken(SyncMother::token()))
    );
}

#[test]
fn reads_back_a_stored_session() {
    // Arrange
    let credential = StoredCredential::GitHubSession(SessionMother::expiring_in(60));

    // Act
    let read = decode_credential(&encode_credential(&credential));

    // Assert
    assert_eq!(read, Ok(credential));
}

#[test]
fn reads_back_a_session_without_expiry_or_refresh_token() {
    // Arrange
    let credential = StoredCredential::GitHubSession(GitHubSession::restore(
        SessionMother::access("ghu_forever"),
        None,
        None,
        None,
    ));

    // Act
    let read = decode_credential(&encode_credential(&credential));

    // Assert
    assert_eq!(read, Ok(credential));
}

#[test]
fn refuses_documents_it_does_not_understand() {
    // Arrange
    let documents = [
        "{not json",
        r#"{"kind":"other","access":"a"}"#,
        r#"{"kind":"github_session"}"#,
        r#"{"kind":"github_session","access":"a","refresh":"has space"}"#,
        "has space",
    ];

    // Act
    let read = documents
        .into_iter()
        .filter(|document| decode_credential(document).is_ok())
        .count();

    // Assert
    assert_eq!(read, 0);
}
