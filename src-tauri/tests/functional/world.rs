use std::collections::HashMap;
use std::fmt;
use std::path::PathBuf;

use arbolog_lib::errors::ErrorView;
use arbolog_lib::view_models::{
    FollowedLinkView, KnownVaultView, SignInView, SyncReportView, VaultView,
};
use arbolog_lib::wiring::Arbolog;
use arbolog_sync::infrastructure::InMemoryCredentialRepository;
use tempfile::TempDir;

use crate::doubles::{FixedClock, NamedDevice, NoSystemTrash, ScriptedGitHub};

pub type TestApp =
    Arbolog<InMemoryCredentialRepository, FixedClock, NamedDevice, NoSystemTrash, ScriptedGitHub>;

#[derive(cucumber::World)]
#[world(init = Self::new)]
pub struct AppWorld {
    pub attachment_link: Option<String>,
    pub followed: Option<FollowedLinkView>,
    pub inserted: Option<String>,
    sandbox: TempDir,
    apps: HashMap<String, TestApp>,
    pub remote: Option<PathBuf>,
    pub opened: HashMap<String, VaultView>,
    pub vaults: HashMap<String, Vec<KnownVaultView>>,
    pub errors: HashMap<String, ErrorView>,
    pub reports: HashMap<String, SyncReportView>,
    pub github: ScriptedGitHub,
    pub sign_in: Option<SignInView>,
}

impl fmt::Debug for AppWorld {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("AppWorld")
            .field("devices", &self.apps.keys().collect::<Vec<_>>())
            .field("errors", &self.errors)
            .finish()
    }
}

impl AppWorld {
    fn new() -> Self {
        Self {
            attachment_link: None,
            followed: None,
            inserted: None,
            sandbox: tempfile::tempdir().expect("sandbox is created"),
            apps: HashMap::new(),
            remote: None,
            opened: HashMap::new(),
            vaults: HashMap::new(),
            errors: HashMap::new(),
            reports: HashMap::new(),
            github: ScriptedGitHub::default(),
            sign_in: None,
        }
    }

    pub fn path(&self, relative: &str) -> PathBuf {
        relative
            .split('/')
            .fold(self.sandbox.path().to_path_buf(), |path, part| {
                path.join(part)
            })
    }

    pub fn app(&mut self, device: &str) -> &TestApp {
        let preferences = self.path(&format!("config/{device}/preferences.json"));
        let snapshots = self.path(&format!("data/{device}/snapshots"));
        let github = self.github.clone();
        self.apps.entry(device.to_string()).or_insert_with(|| {
            Arbolog::new(
                preferences,
                snapshots,
                InMemoryCredentialRepository::default(),
                FixedClock,
                NamedDevice(device.to_string()),
                NoSystemTrash,
                github,
            )
        })
    }

    pub fn device_folder(&self, device: &str) -> PathBuf {
        let folder = self.path(&format!("devices/{device}"));
        std::fs::create_dir_all(&folder).expect("device folder is created");
        folder
    }

    pub fn remote_url(&self) -> String {
        file_url(self.remote.as_ref().expect("remote exists"))
    }

    pub fn record<T>(&mut self, device: &str, result: Result<T, ErrorView>) -> Option<T> {
        match result {
            Ok(value) => Some(value),
            Err(error) => {
                self.errors.insert(device.to_string(), error);
                None
            }
        }
    }
}

fn file_url(path: &std::path::Path) -> String {
    let path = path.display().to_string().replace('\\', "/");
    match path.strip_prefix('/') {
        Some(absolute) => format!("file:///{absolute}"),
        None => format!("file:///{path}"),
    }
}
