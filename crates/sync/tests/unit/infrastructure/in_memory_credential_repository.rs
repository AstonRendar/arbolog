use arbolog_sync::domain::model::StoredCredential;
use arbolog_sync::domain::port::CredentialRepository;
use arbolog_sync::infrastructure::InMemoryCredentialRepository;

use crate::support::mothers::SessionMother;

#[test]
fn keeps_the_saved_credential_until_it_is_deleted() {
    // Arrange
    let repository = InMemoryCredentialRepository::default();
    let credential = StoredCredential::GitHubSession(SessionMother::expiring_in(60));

    // Act
    let before = repository.load();
    repository.save(&credential).expect("saved");
    let saved = repository.load();
    repository.delete().expect("deleted");
    let after = repository.load();

    // Assert
    assert_eq!(
        (before, saved, after),
        (Ok(None), Ok(Some(credential)), Ok(None))
    );
}

#[test]
fn can_be_shared_by_reference() {
    // Arrange
    let repository = InMemoryCredentialRepository::default();
    let credential = StoredCredential::GitHubSession(SessionMother::expiring_in(60));

    // Act
    save_through(&repository, &credential);

    // Assert
    assert_eq!(repository.load(), Ok(Some(credential)));
}

fn save_through(repository: impl CredentialRepository, credential: &StoredCredential) {
    repository.save(credential).expect("saved");
    repository.load().expect("loaded");
    repository.delete().expect("deleted");
    repository.save(credential).expect("saved");
}
