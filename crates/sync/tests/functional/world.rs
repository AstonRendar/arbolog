use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

use arbolog_shared::application::use_case::UseCase;
use arbolog_sync::application::clone_repository::CloneRepositoryError;
use arbolog_sync::application::complete_sign_in::{CompleteSignInError, SignInProgress};
use arbolog_sync::application::get_repository_status::RepositoryState;
use arbolog_sync::application::init_repository::InitRepositoryError;
use arbolog_sync::application::publish_vault::PublishVaultError;
use arbolog_sync::application::synchronize_vault::{
    LocalChanges, SyncReport, SynchronizeVault, SynchronizeVaultRequest,
};
use arbolog_sync::domain::port::{FolderContents, RemoteBranches, Revision};
use arbolog_sync::infrastructure::{
    Git2VersionControl, InMemoryCredentialRepository, InMemoryCredentialStore,
};
use tempfile::TempDir;

use crate::doubles::{FixedClock, NamedDevice, ScriptedGitHub};
use arbolog_sync::application::list_branches::BranchList;
use arbolog_sync::application::switch_branch::SwitchBranchError;

#[derive(Debug, cucumber::World)]
#[world(init = Self::new)]
pub struct SyncWorld {
    sandbox: TempDir,
    pub remote: Option<PathBuf>,
    pub last_report: Option<SyncReport>,
    pub pushed_heads: Vec<git2::Oid>,
    pub status: Option<RepositoryState>,
    pub history: Vec<Revision>,
    pub init_result: Option<Result<(), InitRepositoryError>>,
    pub branches: Option<BranchList>,
    pub switch_result: Option<Result<(), SwitchBranchError>>,
    pub remote_branches: Option<RemoteBranches>,
    pub clone_result: Option<Result<(), CloneRepositoryError>>,
    pub credentials: InMemoryCredentialRepository,
    pub github: ScriptedGitHub,
    pub user_code: Option<String>,
    pub device_code: Option<String>,
    pub sign_in: Option<Result<SignInProgress, CompleteSignInError>>,
    pub repositories: Vec<String>,
    pub publication: Option<Result<(), PublishVaultError>>,
    pub preview: FolderContents,
    devices: HashMap<String, PathBuf>,
}

impl SyncWorld {
    fn new() -> Self {
        Self {
            sandbox: tempfile::tempdir().expect("sandbox is created"),
            remote: None,
            last_report: None,
            pushed_heads: Vec::new(),
            status: None,
            history: Vec::new(),
            init_result: None,
            branches: None,
            switch_result: None,
            remote_branches: None,
            clone_result: None,
            credentials: InMemoryCredentialRepository::default(),
            github: ScriptedGitHub::default(),
            user_code: None,
            device_code: None,
            sign_in: None,
            repositories: Vec::new(),
            publication: None,
            preview: FolderContents::default(),
            devices: HashMap::new(),
        }
    }

    pub fn sandbox_path(&self, name: &str) -> PathBuf {
        self.sandbox.path().join(name)
    }

    pub fn add_device(&mut self, name: &str) -> String {
        let dir = self.sandbox_path(&format!("devices/{name}"));
        fs::create_dir_all(&dir).expect("device folder is created");
        self.devices.insert(name.to_string(), dir.clone());
        dir.display().to_string()
    }

    pub fn device_dir(&self, name: &str) -> &PathBuf {
        self.devices.get(name).expect("device exists")
    }

    pub fn device_working_directory(&self, name: &str) -> String {
        self.device_dir(name).display().to_string()
    }

    pub fn remote_dir(&self) -> &PathBuf {
        self.remote.as_ref().expect("remote exists")
    }

    pub fn remote_url(&self) -> String {
        file_url(self.remote_dir())
    }

    pub fn synchronize(&mut self, device: &str) -> SyncReport {
        self.synchronize_with(device, LocalChanges::Describe)
    }

    pub fn synchronize_with(&mut self, device: &str, changes: LocalChanges) -> SyncReport {
        let use_case = SynchronizeVault::new(
            Git2VersionControl,
            InMemoryCredentialStore::default(),
            FixedClock,
            NamedDevice(device.to_string()),
        );
        let report = use_case
            .execute(SynchronizeVaultRequest {
                working_directory: self.device_working_directory(device),
                changes,
            })
            .expect("sync succeeds");
        if report.pushed {
            self.pushed_heads.push(self.remote_head().id);
        }
        report
    }

    pub fn remote_head(&self) -> RemoteHead {
        let repository = git2::Repository::open_bare(self.remote_dir()).expect("remote opens");
        let id = repository
            .refname_to_id("refs/heads/main")
            .expect("remote has main");
        let commit = repository.find_commit(id).expect("head commit exists");
        RemoteHead {
            id,
            summary: commit
                .summary()
                .ok()
                .flatten()
                .unwrap_or_default()
                .to_string(),
            parent_count: commit.parent_count(),
        }
    }

    pub fn remote_descends_from(&self, ancestor: git2::Oid) -> bool {
        let repository = git2::Repository::open_bare(self.remote_dir()).expect("remote opens");
        let head = self.remote_head().id;
        head == ancestor
            || repository
                .graph_descendant_of(head, ancestor)
                .expect("ancestry is computed")
    }
}

pub struct RemoteHead {
    pub id: git2::Oid,
    pub summary: String,
    pub parent_count: usize,
}

fn file_url(path: &std::path::Path) -> String {
    let path = path.display().to_string().replace('\\', "/");
    match path.strip_prefix('/') {
        Some(absolute) => format!("file:///{absolute}"),
        None => format!("file:///{path}"),
    }
}
