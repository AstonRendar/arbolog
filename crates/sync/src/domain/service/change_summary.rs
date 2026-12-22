use crate::domain::value_object::{CommitMessage, DeviceName, TrackedPath};

const MAX_NAMES: usize = 3;
const NAMES_BEFORE_MORE: usize = 2;
const MAX_NAME_LENGTH: usize = 40;
const NOTE_EXTENSION: &str = ".md";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ChangeKind {
    Added,
    Modified,
    Deleted,
    Renamed,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PendingChange {
    pub path: TrackedPath,
    pub kind: ChangeKind,
}

/// Describes changes the way a person would: "Update Home, Glossary and 3 more".
#[derive(Debug, Clone, Copy, Default)]
pub struct ChangeSummary;

impl ChangeSummary {
    pub fn describe(&self, changes: &[PendingChange], device: &DeviceName) -> CommitMessage {
        let origin = CommitMessage::sync_from(device);
        let Some(first) = changes.first() else {
            return origin;
        };
        let verb = if changes.iter().all(|change| change.kind == first.kind) {
            verb_of(first.kind)
        } else {
            verb_of(ChangeKind::Modified)
        };
        origin.with_subject(&format!("{verb} {}", names_of(changes)))
    }
}

fn verb_of(kind: ChangeKind) -> &'static str {
    match kind {
        ChangeKind::Added => "Add",
        ChangeKind::Modified => "Update",
        ChangeKind::Deleted => "Delete",
        ChangeKind::Renamed => "Rename",
    }
}

fn names_of(changes: &[PendingChange]) -> String {
    let mut paths: Vec<&TrackedPath> = changes.iter().map(|change| &change.path).collect();
    paths.sort_by_key(|path| (is_hidden(path), !path.as_str().ends_with(NOTE_EXTENSION)));
    let names: Vec<String> = paths.into_iter().map(name_of).collect();
    if names.len() > MAX_NAMES {
        let shown = names[..NAMES_BEFORE_MORE].join(", ");
        return format!("{shown} and {} more", names.len() - NAMES_BEFORE_MORE);
    }
    match names.split_last() {
        Some((last, rest)) if !rest.is_empty() => format!("{} and {last}", rest.join(", ")),
        _ => names.concat(),
    }
}

fn is_hidden(path: &TrackedPath) -> bool {
    path.as_str()
        .split('/')
        .any(|segment| segment.starts_with('.'))
}

fn name_of(path: &TrackedPath) -> String {
    let file_name = path.file_name();
    let name = file_name.strip_suffix(NOTE_EXTENSION).unwrap_or(file_name);
    let mut short: String = name
        .chars()
        .map(|c| if c.is_control() { ' ' } else { c })
        .take(MAX_NAME_LENGTH)
        .collect();
    if name.chars().count() > MAX_NAME_LENGTH {
        short.push('…');
    }
    short
}
