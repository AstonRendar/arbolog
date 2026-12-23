import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { AuthorizedRepositoriesView } from "../../shared/bindings/AuthorizedRepositoriesView";
import type { BranchListView } from "../../shared/bindings/BranchListView";
import type { CredentialKindView } from "../../shared/bindings/CredentialKindView";
import type { ErrorView } from "../../shared/bindings/ErrorView";
import type { HostedRepositoryView } from "../../shared/bindings/HostedRepositoryView";
import type { PublicationPreviewView } from "../../shared/bindings/PublicationPreviewView";
import type { RemoteBranchesView } from "../../shared/bindings/RemoteBranchesView";
import type { RepositoryStatusView } from "../../shared/bindings/RepositoryStatusView";
import type { RevisionView } from "../../shared/bindings/RevisionView";
import type { SignInProgressView } from "../../shared/bindings/SignInProgressView";
import type { SignInView } from "../../shared/bindings/SignInView";
import type { SyncReportView } from "../../shared/bindings/SyncReportView";
import type { VaultView } from "../../shared/bindings/VaultView";
import { call } from "../../shared/gateway/call";

export const syncGateway = {
  listRemoteBranches: (url: string) =>
    call<RemoteBranchesView>("sync_list_remote_branches", { url }),
  cloneRepository: (url: string, branch: string | null, parent: string) =>
    call<VaultView>("sync_clone_repository", { url, branch, parent }),
  synchronize: (message: string | null) =>
    call<SyncReportView>("sync_synchronize", { message }),
  getStatus: () => call<RepositoryStatusView>("sync_get_status"),
  listBranches: () => call<BranchListView>("sync_list_branches"),
  switchBranch: (branch: string) =>
    call<null>("sync_switch_branch", { branch }),
  initRepository: () => call<null>("sync_init_repository"),
  connectRemote: (url: string) => call<null>("sync_connect_remote", { url }),
  previewPublication: () =>
    call<PublicationPreviewView>("sync_preview_publication"),
  publishVault: (name: string, isPrivate: boolean) =>
    call<HostedRepositoryView>("sync_publish_vault", {
      name,
      private: isPrivate,
    }),
  listNoteHistory: (path: string) =>
    call<RevisionView[]>("sync_list_note_history", { path }),
  readNoteRevision: (path: string, commit: string) =>
    call<string>("sync_read_note_revision", { path, commit }),
  storeAccessToken: (token: string) =>
    call<null>("sync_store_access_token", { token }),
  hasAccessToken: () => call<boolean>("sync_has_access_token"),
  credentialKind: () => call<CredentialKindView>("sync_get_credential_kind"),
  startSignIn: () => call<SignInView>("sync_start_sign_in"),
  pollSignIn: () => call<SignInProgressView>("sync_poll_sign_in"),
  signOut: () => call<null>("sync_sign_out"),
  listAuthorizedRepositories: () =>
    call<AuthorizedRepositoriesView>("sync_list_authorized_repositories"),
  onStarted: (handler: () => void): Promise<UnlistenFn> =>
    listen("sync://started", () => handler()),
  onFinished: (
    handler: (report: SyncReportView) => void,
  ): Promise<UnlistenFn> =>
    listen<SyncReportView>("sync://finished", (event) =>
      handler(event.payload),
    ),
  onFailed: (handler: (error: ErrorView) => void): Promise<UnlistenFn> =>
    listen<ErrorView>("sync://failed", (event) => handler(event.payload)),
};
