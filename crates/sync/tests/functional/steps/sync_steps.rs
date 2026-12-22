use cucumber::{given, then, when};

use arbolog_sync::application::synchronize_vault::LocalChanges;

use crate::world::SyncWorld;

#[given(expr = "{string} synchronizes")]
#[when(expr = "{string} synchronizes")]
fn a_device_synchronizes(world: &mut SyncWorld, device: String) {
    let report = world.synchronize(&device);
    world.last_report = Some(report);
}

#[when(expr = "{string} synchronizes saying {string}")]
fn a_device_synchronizes_saying(world: &mut SyncWorld, device: String, words: String) {
    let report = world.synchronize_with(&device, LocalChanges::Name(words));
    world.last_report = Some(report);
}

#[when(expr = "{string} synchronizes leaving its changes pending")]
fn a_device_leaves_its_changes(world: &mut SyncWorld, device: String) {
    let report = world.synchronize_with(&device, LocalChanges::LeavePending);
    world.last_report = Some(report);
}

#[given(expr = "{string} renames {string} to {string}")]
fn a_device_renames(world: &mut SyncWorld, device: String, from: String, to: String) {
    let folder = world.device_dir(&device);
    std::fs::rename(folder.join(from), folder.join(to)).expect("note is renamed");
}

#[then(expr = "the last version in the remote is {string}")]
fn last_version_is(world: &mut SyncWorld, summary: String) {
    assert_eq!(world.remote_head().summary, summary);
}

#[then("the last sync committed nothing")]
fn committed_nothing(world: &mut SyncWorld) {
    assert_eq!(last_report(world).committed, None);
}

#[then("the last sync committed the changes")]
fn committed_the_changes(world: &mut SyncWorld) {
    assert!(last_report(world).committed.is_some());
}

#[then("the last sync pushed to the remote")]
fn pushed(world: &mut SyncWorld) {
    assert!(last_report(world).pushed);
}

#[then("the last sync did not push")]
fn did_not_push(world: &mut SyncWorld) {
    assert!(!last_report(world).pushed);
}

#[then("the last sync created no conflict copies")]
fn no_conflict_copies(world: &mut SyncWorld) {
    assert!(last_report(world).conflict_copies.is_empty());
}

#[then(expr = "the last sync reported the conflict copy {string}")]
fn reported_conflict_copy(world: &mut SyncWorld, copy: String) {
    let copies: Vec<&str> = last_report(world)
        .conflict_copies
        .iter()
        .map(|conflict| conflict.copy.as_str())
        .collect();
    assert_eq!(copies, vec![copy.as_str()]);
}

fn last_report(world: &SyncWorld) -> &arbolog_sync::application::synchronize_vault::SyncReport {
    world.last_report.as_ref().expect("a sync ran")
}
