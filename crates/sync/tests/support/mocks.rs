use std::collections::BTreeSet;

use arbolog_sync::domain::model::{GrantedTokens, StoredCredential};
use arbolog_sync::domain::port::{
    AuthorizationPoll, AuthorizationServer, Clock, CredentialRepository, CredentialStore,
    CredentialStoreError, Credentials, DeviceInfo, FolderContents, HostingError, MergeOutcome,
    PushOutcome, RemoteBranches, RepositoryCatalog, RepositoryHost, RepositoryStatus,
    ResolvedConflict, Revision, VersionControl, VersionControlError,
};
use arbolog_sync::domain::service::PendingChange;
use arbolog_sync::domain::value_object::{
    AccessToken, BranchName, CommitId, CommitMessage, DeviceAuthorization, DeviceName,
    HostedRepository, RefreshToken, RemoteUrl, RepositoryName, Timestamp, TrackedPath, UnixTime,
    WorkingDirectory,
};
use mockall::mock;

mock! {
    pub VersionControl {}

    impl VersionControl for VersionControl {
        fn is_repository(&self, dir: &WorkingDirectory) -> Result<bool, VersionControlError>;
        fn init(&self, dir: &WorkingDirectory, branch: &BranchName) -> Result<(), VersionControlError>;
        fn folder_contents(&self, dir: &WorkingDirectory) -> Result<FolderContents, VersionControlError>;
        fn remote_branches(&self, url: &RemoteUrl, credentials: &Credentials) -> Result<RemoteBranches, VersionControlError>;
        fn clone_from<'a>(&self, url: &RemoteUrl, branch: Option<&'a BranchName>, into: &WorkingDirectory, credentials: &Credentials) -> Result<(), VersionControlError>;
        fn current_branch(&self, dir: &WorkingDirectory) -> Result<BranchName, VersionControlError>;
        fn remote(&self, dir: &WorkingDirectory) -> Result<Option<RemoteUrl>, VersionControlError>;
        fn set_remote(&self, dir: &WorkingDirectory, url: &RemoteUrl) -> Result<(), VersionControlError>;
        fn pending_changes(&self, dir: &WorkingDirectory) -> Result<Vec<PendingChange>, VersionControlError>;
        fn commit_all(&self, dir: &WorkingDirectory, message: &CommitMessage) -> Result<Option<CommitId>, VersionControlError>;
        fn fetch(&self, dir: &WorkingDirectory, url: &RemoteUrl, branch: &BranchName, credentials: &Credentials) -> Result<(), VersionControlError>;
        fn fetch_branches(&self, dir: &WorkingDirectory, url: &RemoteUrl, credentials: &Credentials) -> Result<(), VersionControlError>;
        fn branches(&self, dir: &WorkingDirectory) -> Result<Vec<BranchName>, VersionControlError>;
        fn switch_branch(&self, dir: &WorkingDirectory, branch: &BranchName) -> Result<(), VersionControlError>;
        fn merge_remote(&self, dir: &WorkingDirectory, branch: &BranchName) -> Result<MergeOutcome, VersionControlError>;
        fn existing_paths(&self, dir: &WorkingDirectory) -> Result<BTreeSet<TrackedPath>, VersionControlError>;
        fn conclude_merge(&self, dir: &WorkingDirectory, branch: &BranchName, resolutions: &[ResolvedConflict], message: &CommitMessage) -> Result<CommitId, VersionControlError>;
        fn push(&self, dir: &WorkingDirectory, url: &RemoteUrl, branch: &BranchName, credentials: &Credentials) -> Result<PushOutcome, VersionControlError>;
        fn status(&self, dir: &WorkingDirectory) -> Result<RepositoryStatus, VersionControlError>;
        fn history(&self, dir: &WorkingDirectory, path: &TrackedPath, limit: usize) -> Result<Vec<Revision>, VersionControlError>;
        fn read_at(&self, dir: &WorkingDirectory, path: &TrackedPath, commit: &CommitId) -> Result<Vec<u8>, VersionControlError>;
    }
}

mock! {
    pub CredentialStore {}

    impl CredentialStore for CredentialStore {
        fn load(&self) -> Result<Option<AccessToken>, CredentialStoreError>;
        fn save(&self, token: &AccessToken) -> Result<(), CredentialStoreError>;
        fn delete(&self) -> Result<(), CredentialStoreError>;
    }
}

mock! {
    pub Clock {}

    impl Clock for Clock {
        fn now(&self) -> Timestamp;
        fn unix_time(&self) -> UnixTime;
    }
}

mock! {
    pub DeviceInfo {}

    impl DeviceInfo for DeviceInfo {
        fn device_name(&self) -> DeviceName;
    }
}

mock! {
    pub CredentialRepository {}

    impl CredentialRepository for CredentialRepository {
        fn load(&self) -> Result<Option<StoredCredential>, CredentialStoreError>;
        fn save(&self, credential: &StoredCredential) -> Result<(), CredentialStoreError>;
        fn delete(&self) -> Result<(), CredentialStoreError>;
    }
}

mock! {
    pub AuthorizationServer {}

    impl AuthorizationServer for AuthorizationServer {
        fn request_device_code(&self) -> Result<DeviceAuthorization, HostingError>;
        fn poll(&self, device_code: &str) -> Result<AuthorizationPoll, HostingError>;
        fn refresh(&self, refresh: &RefreshToken) -> Result<GrantedTokens, HostingError>;
    }
}

mock! {
    pub RepositoryCatalog {}

    impl RepositoryCatalog for RepositoryCatalog {
        fn repositories(&self, token: &AccessToken) -> Result<Vec<HostedRepository>, HostingError>;
    }
}

mock! {
    pub RepositoryHost {}

    impl RepositoryHost for RepositoryHost {
        fn create_repository(&self, name: &RepositoryName, private: bool, token: &AccessToken) -> Result<HostedRepository, HostingError>;
    }
}
