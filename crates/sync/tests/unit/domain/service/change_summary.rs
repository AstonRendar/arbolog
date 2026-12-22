use arbolog_sync::domain::service::{ChangeKind, ChangeSummary, PendingChange};
use arbolog_sync::domain::value_object::DeviceName;

use crate::support::mothers::TrackedPathMother;

#[test]
fn names_a_single_note() {
    // Arrange
    let changes = changes(ChangeKind::Modified, &["Work/Plan.md"]);

    // Act
    let message = describe(&changes);

    // Assert
    assert_eq!(message, "Update Plan\n\nSync from laptop");
}

#[test]
fn lists_up_to_three_names() {
    // Arrange
    let changes = changes(ChangeKind::Added, &["A.md", "B.md", "C.md"]);

    // Act
    let message = describe(&changes);

    // Assert
    assert_eq!(subject(&message), "Add A, B and C");
}

#[test]
fn counts_the_rest_when_there_are_many() {
    // Arrange
    let changes = changes(
        ChangeKind::Modified,
        &["Home.md", "Glossary.md", "C.md", "D.md", "E.md"],
    );

    // Act
    let message = describe(&changes);

    // Assert
    assert_eq!(subject(&message), "Update Home, Glossary and 3 more");
}

#[test]
fn tells_deletions_and_renames() {
    // Arrange
    let deleted = changes(ChangeKind::Deleted, &["Old.md", "Older.md"]);
    let renamed = changes(ChangeKind::Renamed, &["New.md"]);

    // Act
    let messages = [describe(&deleted), describe(&renamed)];

    // Assert
    assert_eq!(subject(&messages[0]), "Delete Old and Older");
    assert_eq!(subject(&messages[1]), "Rename New");
}

#[test]
fn calls_mixed_changes_an_update() {
    // Arrange
    let mut mixed = changes(ChangeKind::Added, &["A.md"]);
    mixed.extend(changes(ChangeKind::Deleted, &["B.md"]));

    // Act
    let message = describe(&mixed);

    // Assert
    assert_eq!(subject(&message), "Update A and B");
}

#[test]
fn names_notes_before_attachments_and_settings() {
    // Arrange
    let changes = changes(
        ChangeKind::Modified,
        &[".obsidian/app.json", "photo.png", "Trip.md"],
    );

    // Act
    let message = describe(&changes);

    // Assert
    assert_eq!(subject(&message), "Update Trip, photo.png and app.json");
}

#[test]
fn shortens_very_long_names() {
    // Arrange
    let name = format!("{}.md", "a".repeat(80));

    // Act
    let message = describe(&changes(ChangeKind::Added, &[&name]));

    // Assert
    assert_eq!(subject(&message), format!("Add {}…", "a".repeat(40)));
}

#[test]
fn only_names_the_device_without_changes() {
    // Arrange
    // Act
    let message = describe(&[]);

    // Assert
    assert_eq!(message, "Sync from laptop");
}

fn describe(changes: &[PendingChange]) -> String {
    let device = DeviceName::parse("laptop").expect("valid");
    ChangeSummary
        .describe(changes, &device)
        .as_str()
        .to_string()
}

fn subject(message: &str) -> &str {
    message.lines().next().unwrap_or_default()
}

fn changes(kind: ChangeKind, paths: &[&str]) -> Vec<PendingChange> {
    paths
        .iter()
        .map(|path| PendingChange {
            path: TrackedPathMother::of(path),
            kind,
        })
        .collect()
}
