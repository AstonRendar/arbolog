use arbolog_notes::application::error::NotesError;
use arbolog_notes::application::list_vaults::{ListVaults, ListVaultsRequest};
use arbolog_notes::domain::port::NoteRepositoryError;
use arbolog_notes::domain::value_object::VaultRoot;
use arbolog_shared::application::use_case::UseCase;

use crate::support::mocks::MockNoteRepository;

#[test]
fn lists_the_vaults_in_the_container_by_name() {
    // Arrange
    let mut repository = MockNoteRepository::new();
    given_the_container_exists(&mut repository);
    given_the_container_holds(
        &mut repository,
        &[
            abs!("/data/vaults/work"),
            abs!("/data/vaults/Diary"),
            abs!("/data/vaults/journal"),
        ],
    );

    // Act
    let vaults = ListVaults::new(repository).execute(request(abs!("/data/vaults")));

    // Assert
    assert_eq!(
        names(vaults),
        Ok(vec!["Diary".into(), "journal".into(), "work".into()])
    );
}

#[test]
fn leaves_hidden_folders_out() {
    // Arrange
    let mut repository = MockNoteRepository::new();
    given_the_container_exists(&mut repository);
    given_the_container_holds(
        &mut repository,
        &[abs!("/data/vaults/.cache"), abs!("/data/vaults/notes")],
    );

    // Act
    let vaults = ListVaults::new(repository).execute(request(abs!("/data/vaults")));

    // Assert
    assert_eq!(names(vaults), Ok(vec!["notes".into()]));
}

#[test]
fn lists_no_vaults_when_the_container_does_not_exist_yet() {
    // Arrange
    let mut repository = MockNoteRepository::new();
    repository.expect_vault_exists().return_const(false);
    repository.expect_child_roots().never();

    // Act
    let vaults = ListVaults::new(repository).execute(request(abs!("/data/vaults")));

    // Assert
    assert_eq!(vaults, Ok(vec![]));
}

#[test]
fn refuses_a_relative_container() {
    // Arrange
    let repository = MockNoteRepository::new();

    // Act
    let vaults = ListVaults::new(repository).execute(request("vaults"));

    // Assert
    assert!(matches!(vaults, Err(NotesError::InvalidVaultRoot(_))));
}

#[test]
fn reports_a_container_that_cannot_be_read() {
    // Arrange
    let mut repository = MockNoteRepository::new();
    given_the_container_exists(&mut repository);
    repository
        .expect_child_roots()
        .returning(|_| Err(NoteRepositoryError::Io("denied".into())));

    // Act
    let vaults = ListVaults::new(repository).execute(request(abs!("/data/vaults")));

    // Assert
    assert!(matches!(vaults, Err(NotesError::Storage(_))));
}

fn request(container: &str) -> ListVaultsRequest {
    ListVaultsRequest {
        container: container.to_string(),
    }
}

fn names<E>(
    vaults: Result<Vec<arbolog_notes::application::open_vault::VaultInfo>, E>,
) -> Result<Vec<String>, E> {
    vaults.map(|vaults| vaults.into_iter().map(|vault| vault.name).collect())
}

fn given_the_container_exists(repository: &mut MockNoteRepository) {
    repository.expect_vault_exists().return_const(true);
}

fn given_the_container_holds(repository: &mut MockNoteRepository, folders: &[&str]) {
    let roots: Vec<VaultRoot> = folders
        .iter()
        .map(|folder| VaultRoot::parse(folder).expect("valid root"))
        .collect();
    repository
        .expect_child_roots()
        .returning(move |_| Ok(roots.clone()));
}
