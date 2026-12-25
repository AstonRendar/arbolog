use super::error::NotesError;
use crate::domain::value_object::VaultPath;

const BASE_EXTENSION: &str = ".base";

pub(crate) fn base_path(path: &str) -> Result<VaultPath, NotesError> {
    let base = VaultPath::parse(path)?;
    if !base.file_name().to_lowercase().ends_with(BASE_EXTENSION) {
        return Err(NotesError::InvalidPath(path.to_string()));
    }
    Ok(base)
}
