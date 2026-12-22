use arbolog_notes::application::create_folder::{CreateFolder, CreateFolderRequest};
use arbolog_notes::application::create_note::{CreateNote, CreateNoteRequest};
use arbolog_notes::application::delete_entry::{DeleteEntry, DeleteEntryRequest};
use arbolog_notes::application::error::NotesError;
use arbolog_notes::application::list_vault_entries::{ListVaultEntries, ListVaultEntriesRequest};
use arbolog_notes::application::list_vaults::{ListVaults, ListVaultsRequest};
use arbolog_notes::application::merge_note::{MergeNote, MergeNoteRequest};
use arbolog_notes::application::open_vault::{OpenVault, OpenVaultRequest};
use arbolog_notes::application::read_note::{ReadNote, ReadNoteRequest};
use arbolog_notes::application::rename_entry::{RenameEntry, RenameEntryRequest};
use arbolog_notes::application::save_note::{SaveNote, SaveNoteRequest};
use arbolog_notes::domain::model::{EntryKind, VaultEntry};
use arbolog_notes::domain::value_object::VaultPath;
use arbolog_notes::infrastructure::{FsNoteRepository, YamlDataFormat};
use arbolog_shared::application::use_case::UseCase;
use cucumber::{given, then, when};

use crate::doubles::NoSystemTrash;
use crate::world::NotesWorld;

#[given("an empty vault")]
fn an_empty_vault(_world: &mut NotesWorld) {}

#[when("the vault is opened")]
fn the_vault_is_opened(world: &mut NotesWorld) {
    let result = OpenVault::new(FsNoteRepository).execute(OpenVaultRequest {
        vault_root: world.root(),
    });
    world.opened = world.record(result);
}

#[when("a missing folder is opened as a vault")]
fn a_missing_folder_is_opened(world: &mut NotesWorld) {
    let result = OpenVault::new(FsNoteRepository).execute(OpenVaultRequest {
        vault_root: format!("{}/missing", world.root()),
    });
    world.opened = world.record(result);
}

#[then("the vault is named after its folder")]
fn the_vault_is_named_after_its_folder(world: &mut NotesWorld) {
    let opened = world.opened.as_ref().expect("vault was opened");
    assert_eq!(opened.name, world.folder_name());
}

#[then("the vault cannot be found")]
fn the_vault_cannot_be_found(world: &mut NotesWorld) {
    assert_eq!(world.last_error, Some(NotesError::VaultNotFound));
}

#[given(expr = "a folder of vaults with {string}")]
fn a_folder_of_vaults_with(world: &mut NotesWorld, folders: String) {
    for folder in folders.split(", ") {
        std::fs::create_dir(format!("{}/{folder}", world.root())).expect("vault folder is created");
    }
    std::fs::write(format!("{}/notes.txt", world.root()), "").expect("file is written");
}

#[when("the vaults in the folder are listed")]
fn the_vaults_in_the_folder_are_listed(world: &mut NotesWorld) {
    let container = world.root();
    list_vaults(world, container);
}

#[when("the vaults in a missing folder are listed")]
fn the_vaults_in_a_missing_folder_are_listed(world: &mut NotesWorld) {
    let container = format!("{}/missing", world.root());
    list_vaults(world, container);
}

#[then(expr = "the vaults are {string}")]
fn the_vaults_are(world: &mut NotesWorld, names: String) {
    assert_eq!(world.vaults, names.split(", ").collect::<Vec<_>>());
}

#[then("there are no vaults")]
fn there_are_no_vaults(world: &mut NotesWorld) {
    assert_eq!(world.last_error, None);
    assert!(world.vaults.is_empty());
}

#[when(expr = "a note titled {string} is created")]
fn a_note_is_created(world: &mut NotesWorld, title: String) {
    create_note(world, None, title);
}

#[when(expr = "a note titled {string} is created in {string}")]
fn a_note_is_created_in_folder(world: &mut NotesWorld, title: String, folder: String) {
    create_note(world, Some(folder), title);
}

#[given(expr = "the folder {string} exists")]
fn the_folder_exists(world: &mut NotesWorld, path: String) {
    CreateFolder::new(FsNoteRepository)
        .execute(CreateFolderRequest {
            vault_root: world.root(),
            path,
        })
        .expect("folder is created");
}

#[given(expr = "the note {string} contains {string}")]
fn the_note_contains(world: &mut NotesWorld, path: String, content: String) {
    save(world, path, content.replace("\\n", "\n")).expect("note is saved");
}

#[given(expr = "the file {string} exists")]
fn the_file_exists(world: &mut NotesWorld, path: String) {
    std::fs::write(format!("{}/{path}", world.root()), [0u8, 1, 2]).expect("file is written");
}

#[when(expr = "{string} is saved with {string}")]
fn a_note_is_saved(world: &mut NotesWorld, path: String, content: String) {
    let result = save(world, path, content);
    world.record(result);
}

#[when(expr = "{string} is merged into {string}")]
fn a_note_is_merged(world: &mut NotesWorld, source: String, target: String) {
    let result = MergeNote::new(FsNoteRepository, YamlDataFormat).execute(MergeNoteRequest {
        vault_root: world.root(),
        source,
        target,
    });
    world.record(result);
}

#[when(expr = "{string} is renamed to {string}")]
fn an_entry_is_renamed(world: &mut NotesWorld, from: String, to: String) {
    let result = RenameEntry::new(FsNoteRepository).execute(RenameEntryRequest {
        vault_root: world.root(),
        from,
        to,
    });
    world.record(result);
}

#[when(expr = "{string} is deleted")]
fn an_entry_is_deleted(world: &mut NotesWorld, path: String) {
    let result = DeleteEntry::new(FsNoteRepository, YamlDataFormat, NoSystemTrash).execute(
        DeleteEntryRequest {
            vault_root: world.root(),
            path,
        },
    );
    world.record(result);
}

#[then(expr = "the vault lists the note {string}")]
fn the_vault_lists_the_note(world: &mut NotesWorld, path: String) {
    assert!(entries(world).contains(&entry(&path, EntryKind::Note)));
}

#[then(expr = "the vault lists the file {string}")]
fn the_vault_lists_the_file(world: &mut NotesWorld, path: String) {
    assert!(entries(world).contains(&entry(&path, EntryKind::File)));
}

#[then(expr = "the vault does not list {string}")]
fn the_vault_does_not_list(world: &mut NotesWorld, path: String) {
    assert!(entries(world).iter().all(|e| e.path.as_str() != path));
}

#[then(expr = "the vault lists exactly {string}")]
fn the_vault_lists_exactly(world: &mut NotesWorld, path: String) {
    assert_eq!(entries(world), vec![entry(&path, EntryKind::Note)]);
}

#[then(expr = "{string} is empty")]
fn the_note_is_empty(world: &mut NotesWorld, path: String) {
    assert_eq!(read(world, path), "");
}

#[then(expr = "{string} contains {string}")]
fn the_note_has_content(world: &mut NotesWorld, path: String, content: String) {
    assert_eq!(read(world, path), content);
}

#[then(expr = "the operation fails because {string} already exists")]
fn fails_because_it_exists(world: &mut NotesWorld, path: String) {
    let expected = VaultPath::parse(&path).expect("valid path");
    assert_eq!(world.last_error, Some(NotesError::AlreadyExists(expected)));
}

#[then("the operation fails because the move is not possible")]
fn fails_because_move_is_invalid(world: &mut NotesWorld) {
    assert_eq!(world.last_error, Some(NotesError::InvalidMove));
}

fn create_note(world: &mut NotesWorld, folder: Option<String>, title: String) {
    let result = CreateNote::new(FsNoteRepository, YamlDataFormat).execute(CreateNoteRequest {
        vault_root: world.root(),
        folder,
        title,
        from: None,
    });
    world.record(result);
}

fn save(world: &NotesWorld, path: String, content: String) -> Result<(), NotesError> {
    SaveNote::new(FsNoteRepository).execute(SaveNoteRequest {
        vault_root: world.root(),
        path,
        content,
    })
}

fn read(world: &NotesWorld, path: String) -> String {
    ReadNote::new(FsNoteRepository)
        .execute(ReadNoteRequest {
            vault_root: world.root(),
            path,
        })
        .expect("note is read")
}

fn entries(world: &NotesWorld) -> Vec<VaultEntry> {
    ListVaultEntries::new(FsNoteRepository)
        .execute(ListVaultEntriesRequest {
            vault_root: world.root(),
        })
        .expect("entries are listed")
}

fn entry(path: &str, kind: EntryKind) -> VaultEntry {
    VaultEntry {
        path: VaultPath::parse(path).expect("valid path"),
        kind,
    }
}

#[given(expr = "a vault named {string} is created next to the current one")]
#[when(expr = "a vault named {string} is created next to the current one")]
fn a_vault_is_created(world: &mut NotesWorld, name: String) {
    let result = create_vault(world, &name);
    world.opened = world.record(result);
    world.last_vault_name = Some(name);
}

#[then(expr = "the new vault is named {string}")]
fn the_new_vault_is_named(world: &mut NotesWorld, name: String) {
    let opened = world.opened.as_ref().expect("vault was created");
    assert_eq!(opened.name, name);
    assert!(opened.root.as_path().is_dir());
}

#[then("creating it again fails because it already exists")]
fn creating_again_fails(world: &mut NotesWorld) {
    let name = world.last_vault_name.clone().expect("a vault was created");
    let result = create_vault(world, &name);
    assert!(matches!(result, Err(NotesError::AlreadyExists(_))));
}

fn create_vault(
    world: &NotesWorld,
    name: &str,
) -> Result<arbolog_notes::application::open_vault::VaultInfo, NotesError> {
    let parent = std::path::Path::new(&world.root())
        .join("vaults")
        .display()
        .to_string();
    arbolog_notes::application::create_vault::CreateVault::new(FsNoteRepository).execute(
        arbolog_notes::application::create_vault::CreateVaultRequest {
            parent,
            name: name.to_string(),
        },
    )
}

#[when(expr = "the vault {string} is deleted")]
fn the_vault_is_deleted(world: &mut NotesWorld, name: String) {
    let container = vaults_folder(world);
    let result = arbolog_notes::application::delete_vault::DeleteVault::new(FsNoteRepository)
        .execute(
            arbolog_notes::application::delete_vault::DeleteVaultRequest {
                vault_root: std::path::Path::new(&container)
                    .join(name)
                    .display()
                    .to_string(),
                container,
            },
        );
    world.record(result);
}

#[then(expr = "the vault {string} no longer exists")]
fn the_vault_no_longer_exists(world: &mut NotesWorld, name: String) {
    assert_eq!(world.last_error, None);
    assert!(!std::path::Path::new(&vaults_folder(world))
        .join(name)
        .exists());
}

fn vaults_folder(world: &NotesWorld) -> String {
    std::path::Path::new(&world.root())
        .join("vaults")
        .display()
        .to_string()
}

#[then(expr = "the folder {string} does not exist")]
fn the_folder_does_not_exist(world: &mut NotesWorld, path: String) {
    assert!(!std::path::Path::new(&world.root()).join(path).exists());
}

fn list_vaults(world: &mut NotesWorld, container: String) {
    let result = ListVaults::new(FsNoteRepository).execute(ListVaultsRequest { container });
    world.vaults = world
        .record(result)
        .map(|vaults| vaults.into_iter().map(|vault| vault.name).collect())
        .unwrap_or_default();
}
