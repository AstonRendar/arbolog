use std::fs;

use arbolog_shared::application::use_case::UseCase;
use arbolog_sync::application::find_remote::{FindRemote, FindRemoteRequest};
use arbolog_sync::application::preview_publication::{
    PreviewPublication, PreviewPublicationRequest,
};
use arbolog_sync::application::publish_vault::{
    PublishVault, PublishVaultError, PublishVaultRequest,
};
use arbolog_sync::application::renewing_credential_store::RenewingCredentialStore;
use arbolog_sync::domain::port::HostingError;
use arbolog_sync::infrastructure::Git2VersionControl;
use cucumber::{given, then, when};

use crate::doubles::FixedClock;
use crate::world::SyncWorld;

const MEGABYTE: u64 = 1024 * 1024;

#[given(expr = "{string} has a file {string} of {int} MB")]
fn a_large_file(world: &mut SyncWorld, device: String, path: String, megabytes: u64) {
    fs::File::create(world.device_dir(&device).join(path))
        .and_then(|file| file.set_len(megabytes * MEGABYTE))
        .expect("file is created");
}

#[given("GitHub will create the repository on an empty remote")]
fn github_creates(world: &mut SyncWorld) {
    crate::steps::remote_steps::create_empty_remote(world);
    world.github.new_repository_url = Some(world.remote_url());
}

#[when(expr = "{string} adds {string} with {string}")]
fn adds(world: &mut SyncWorld, device: String, path: String, content: String) {
    fs::write(world.device_dir(&device).join(path), content).expect("note is written");
}

#[when(expr = "{string} saves its vault to GitHub as {string}")]
fn saves_to_github(world: &mut SyncWorld, device: String, name: String) {
    let credentials = RenewingCredentialStore::new(&world.credentials, &world.github, FixedClock);
    let result = PublishVault::new(Git2VersionControl, credentials, &world.github)
        .execute(PublishVaultRequest {
            working_directory: world.device_working_directory(&device),
            name,
            private: true,
        })
        .map(|_| ());
    world.publication = Some(result);
}

#[when(expr = "{string} previews saving its vault to GitHub")]
fn previews(world: &mut SyncWorld, device: String) {
    world.preview = PreviewPublication::new(Git2VersionControl)
        .execute(PreviewPublicationRequest {
            working_directory: world.device_working_directory(&device),
        })
        .expect("preview is made");
}

#[then("saving to GitHub fails because the name is taken")]
fn name_is_taken(world: &mut SyncWorld) {
    assert_eq!(
        world.publication,
        Some(Err(PublishVaultError::Hosting(HostingError::NameTaken)))
    );
}

#[then(expr = "the folder of {string} was left as it was")]
fn is_not_a_repository(world: &mut SyncWorld, device: String) {
    assert!(!world.device_dir(&device).join(".git").exists());
}

#[then(expr = "the preview counts {int} files")]
fn preview_counts(world: &mut SyncWorld, files: usize) {
    assert_eq!(world.preview.files, files);
}

#[then(expr = "the preview warns about {string}")]
fn preview_warns(world: &mut SyncWorld, path: String) {
    let oversized: Vec<&str> = world
        .preview
        .oversized
        .iter()
        .map(|path| path.as_str())
        .collect();
    assert_eq!(oversized, vec![path.as_str()]);
}

#[then(expr = "the vault of {string} is saved in the new repository")]
fn is_saved_in_the_new_repository(world: &mut SyncWorld, device: String) {
    let remote = FindRemote::new(Git2VersionControl)
        .execute(FindRemoteRequest {
            working_directory: world.device_working_directory(&device),
        })
        .expect("remote is found")
        .map(|url| url.as_str().to_string());
    assert_eq!(remote, Some(world.remote_url()));
}
