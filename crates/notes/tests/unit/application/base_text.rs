use arbolog_notes::application::error::NotesError;
use arbolog_notes::application::read_base::{ReadBase, ReadBaseRequest};
use arbolog_notes::application::save_base::{SaveBase, SaveBaseRequest};
use arbolog_notes::domain::port::NoteRepositoryError;
use arbolog_shared::application::use_case::UseCase;
use mockall::predicate::eq;

use crate::support::mocks::MockNoteRepository;
use crate::support::mothers::{NoteMother, VAULT};

const BROKEN: &str = "views: [";

#[test]
fn reads_the_text_of_a_base_as_it_is_even_when_it_is_malformed() {
    // Arrange
    let repository = given_the_base_reads(BROKEN);

    // Act
    let text = ReadBase::new(repository).execute(read_request("Lists/Index.base"));

    // Assert
    assert_eq!(text, Ok(BROKEN.to_string()));
}

#[test]
fn saves_the_text_of_a_base_as_it_is_even_when_it_is_malformed() {
    // Arrange
    let repository = expect_the_base_is_written(BROKEN);

    // Act
    let result = SaveBase::new(repository).execute(save_request("Lists/Index.base"));

    // Assert
    assert_eq!(result, Ok(()));
}

#[test]
fn only_reads_and_saves_bases_inside_the_vault() {
    // Arrange
    let paths = ["ideas.md", "../Index.base"];

    // Act
    let read =
        paths.map(|path| ReadBase::new(MockNoteRepository::new()).execute(read_request(path)));
    let saved =
        paths.map(|path| SaveBase::new(MockNoteRepository::new()).execute(save_request(path)));

    // Assert
    assert!(read
        .iter()
        .all(|result| matches!(result, Err(NotesError::InvalidPath(_)))));
    assert!(saved
        .iter()
        .all(|result| matches!(result, Err(NotesError::InvalidPath(_)))));
}

#[test]
fn reports_a_base_that_is_gone_or_cannot_be_written() {
    // Arrange
    let gone = given_the_base_is_missing();
    let read_only = given_the_vault_cannot_be_written();

    // Act
    let read = ReadBase::new(gone).execute(read_request("Lists/Index.base"));
    let saved = SaveBase::new(read_only).execute(save_request("Lists/Index.base"));

    // Assert
    assert_eq!(
        read,
        Err(NotesError::NotFound(NoteMother::vault_path(
            "Lists/Index.base"
        )))
    );
    assert!(matches!(saved, Err(NotesError::Storage(_))));
}

fn given_the_base_reads(text: &'static str) -> MockNoteRepository {
    let mut repository = MockNoteRepository::new();
    repository
        .expect_read_text()
        .with(
            eq(NoteMother::root()),
            eq(NoteMother::vault_path("Lists/Index.base")),
        )
        .returning(move |_, _| Ok(text.to_string()));
    repository
}

fn given_the_base_is_missing() -> MockNoteRepository {
    let mut repository = MockNoteRepository::new();
    repository
        .expect_read_text()
        .returning(|_, path| Err(NoteRepositoryError::NotFound(path.clone())));
    repository
}

fn given_the_vault_cannot_be_written() -> MockNoteRepository {
    let mut repository = MockNoteRepository::new();
    repository
        .expect_write_bytes()
        .returning(|_, _, _| Err(NoteRepositoryError::Io("read-only".to_string())));
    repository
}

fn expect_the_base_is_written(text: &'static str) -> MockNoteRepository {
    let mut repository = MockNoteRepository::new();
    repository
        .expect_write_bytes()
        .withf(move |root, path, content| {
            *root == NoteMother::root()
                && path.as_str() == "Lists/Index.base"
                && content == text.as_bytes()
        })
        .times(1)
        .returning(|_, _, _| Ok(()));
    repository
}

fn read_request(path: &str) -> ReadBaseRequest {
    ReadBaseRequest {
        vault_root: VAULT.to_string(),
        path: path.to_string(),
    }
}

fn save_request(path: &str) -> SaveBaseRequest {
    SaveBaseRequest {
        vault_root: VAULT.to_string(),
        path: path.to_string(),
        content: BROKEN.to_string(),
    }
}
