use std::sync::Arc;

use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, State};

use super::{blocking, expose_vault_files, percent_decode, AppArbolog};
use crate::errors::ErrorView;
use crate::view_models::{
    AppearanceView, AttachmentView, BacklinkView, BaseTableView, BookmarkView, CanvasView,
    CommandHotkeysView, EditorSettingsView, EmbeddedBaseView, EntryView, FilesAndLinksView,
    FollowedLinkView, GraphView, HotkeyView, InsertedTemplateView, KnownVaultView, MentionView,
    NewBookmarkView, NotePropertiesView, OutgoingMentionView, PreferencesView, PropertySummaryView,
    PropertyValueView, PropertyView, ResolvedLinkView, SearchHitView, SearchOrderView,
    SnapshotView, TagView, TemplateInsertionView, VaultView, ViewEditView, WorkspaceLayoutView,
    WorkspaceListView,
};
use crate::watcher::VaultWatcher;

#[tauri::command]
pub async fn notes_open_vault(
    app: AppHandle,
    arbolog: State<'_, Arc<AppArbolog>>,
    watcher: State<'_, VaultWatcher>,
    path: String,
) -> Result<VaultView, ErrorView> {
    let root = path.clone();
    let vault = blocking(&arbolog, move |arbolog| arbolog.open_vault(&path)).await?;
    expose_vault_files(&app, &root)?;
    watcher.watch(app, &root)?;
    Ok(vault)
}

#[tauri::command]
pub async fn notes_create_vault(
    app: AppHandle,
    arbolog: State<'_, Arc<AppArbolog>>,
    watcher: State<'_, VaultWatcher>,
    parent: String,
    name: String,
) -> Result<VaultView, ErrorView> {
    let vault = blocking(&arbolog, move |arbolog| {
        arbolog.create_vault(&parent, &name)
    })
    .await?;
    expose_vault_files(&app, &vault.path)?;
    watcher.watch(app, &vault.path)?;
    Ok(vault)
}

#[tauri::command]
pub async fn notes_list_entries(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<Vec<EntryView>, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.list_entries()).await
}

#[tauri::command]
pub async fn notes_read_note(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.read_note(&path)).await
}

#[tauri::command]
pub async fn notes_save_note(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
    content: String,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.save_note(&path, &content)).await
}

#[tauri::command]
pub async fn notes_create_canvas(
    arbolog: State<'_, Arc<AppArbolog>>,
    folder: Option<String>,
    name: String,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.create_canvas(folder, &name)
    })
    .await
}

#[tauri::command]
pub async fn notes_read_canvas(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
) -> Result<CanvasView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.read_canvas(&path)).await
}

#[tauri::command]
pub async fn notes_save_canvas(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
    canvas: CanvasView,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.save_canvas(&path, canvas)).await
}

#[tauri::command]
pub async fn notes_create_base(
    arbolog: State<'_, Arc<AppArbolog>>,
    folder: Option<String>,
    name: String,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.create_base(folder, &name)).await
}

#[tauri::command]
pub async fn notes_create_note(
    arbolog: State<'_, Arc<AppArbolog>>,
    folder: Option<String>,
    title: String,
    from: Option<String>,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.create_note(folder, &title, from)
    })
    .await
}

#[tauri::command]
pub async fn notes_create_folder(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.create_folder(&path)).await
}

#[tauri::command]
pub async fn notes_rename_entry(
    arbolog: State<'_, Arc<AppArbolog>>,
    from: String,
    to: String,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.rename_entry(&from, &to)).await
}

#[tauri::command]
pub async fn notes_merge_note(
    arbolog: State<'_, Arc<AppArbolog>>,
    source: String,
    target: String,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.merge_note(&source, &target)
    })
    .await
}

#[tauri::command]
pub async fn notes_delete_entry(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.delete_entry(&path)).await
}

#[tauri::command]
pub async fn notes_search(
    arbolog: State<'_, Arc<AppArbolog>>,
    query: String,
    order: SearchOrderView,
) -> Result<Vec<SearchHitView>, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.search(&query, order)).await
}

#[tauri::command]
pub async fn notes_read_properties(
    arbolog: State<'_, Arc<AppArbolog>>,
    content: String,
) -> Result<NotePropertiesView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.read_properties(content)).await
}

#[tauri::command]
pub async fn notes_write_properties(
    arbolog: State<'_, Arc<AppArbolog>>,
    content: String,
    properties: Vec<PropertyView>,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.write_properties(content, properties)
    })
    .await
}

#[tauri::command]
pub async fn notes_list_tags(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<Vec<TagView>, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.list_tags()).await
}

#[tauri::command]
pub async fn notes_list_workspaces(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<WorkspaceListView, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.list_workspaces()).await
}

#[tauri::command]
pub async fn notes_save_workspace(
    arbolog: State<'_, Arc<AppArbolog>>,
    name: String,
    layout: WorkspaceLayoutView,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.save_workspace(name, layout)
    })
    .await
}

#[tauri::command]
pub async fn notes_load_workspace(
    arbolog: State<'_, Arc<AppArbolog>>,
    name: String,
) -> Result<WorkspaceLayoutView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.load_workspace(name)).await
}

#[tauri::command]
pub async fn notes_delete_workspace(
    arbolog: State<'_, Arc<AppArbolog>>,
    name: String,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.delete_workspace(name)).await
}

#[tauri::command]
pub async fn notes_list_bookmarks(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<Vec<BookmarkView>, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.list_bookmarks()).await
}

#[tauri::command]
pub async fn notes_add_bookmark(
    arbolog: State<'_, Arc<AppArbolog>>,
    bookmark: NewBookmarkView,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.add_bookmark(bookmark)).await
}

#[tauri::command]
pub async fn notes_remove_bookmark(
    arbolog: State<'_, Arc<AppArbolog>>,
    position: Vec<u32>,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.remove_bookmark(&position)).await
}

#[tauri::command]
pub async fn notes_move_bookmark(
    arbolog: State<'_, Arc<AppArbolog>>,
    from: Vec<u32>,
    to: Vec<u32>,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.move_bookmark(&from, &to)).await
}

#[tauri::command]
pub async fn notes_list_properties(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<Vec<PropertySummaryView>, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.list_properties()).await
}

#[tauri::command]
pub async fn notes_set_note_property(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
    key: String,
    value: PropertyValueView,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.set_note_property(&path, &key, value)
    })
    .await
}

#[tauri::command]
pub async fn notes_rename_property(
    arbolog: State<'_, Arc<AppArbolog>>,
    from: String,
    to: String,
) -> Result<u32, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.rename_property(&from, &to)).await
}

#[tauri::command]
pub async fn notes_get_properties_display(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.properties_display()).await
}

#[tauri::command]
pub async fn notes_set_properties_display(
    arbolog: State<'_, Arc<AppArbolog>>,
    mode: String,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.set_properties_display(&mode)
    })
    .await
}

#[tauri::command]
pub async fn notes_get_editor_settings(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<EditorSettingsView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.editor_settings()).await
}

#[tauri::command]
pub async fn notes_set_editor_setting(
    arbolog: State<'_, Arc<AppArbolog>>,
    key: String,
    enabled: bool,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.set_editor_setting(&key, enabled)
    })
    .await
}

#[tauri::command]
pub async fn notes_get_appearance(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<AppearanceView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.appearance()).await
}

#[tauri::command]
pub async fn notes_set_appearance(
    arbolog: State<'_, Arc<AppArbolog>>,
    appearance: AppearanceView,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.set_appearance(appearance)).await
}

#[tauri::command]
pub async fn notes_read_snippet(
    arbolog: State<'_, Arc<AppArbolog>>,
    name: String,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.read_snippet(&name)).await
}

#[tauri::command]
pub async fn notes_get_files_and_links(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<FilesAndLinksView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.files_and_links()).await
}

#[tauri::command]
pub async fn notes_set_files_and_links(
    arbolog: State<'_, Arc<AppArbolog>>,
    settings: FilesAndLinksView,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.set_files_and_links(settings)
    })
    .await
}

#[tauri::command]
pub async fn notes_get_hotkeys(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<Vec<CommandHotkeysView>, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.hotkeys()).await
}

#[tauri::command]
pub async fn notes_set_hotkeys(
    arbolog: State<'_, Arc<AppArbolog>>,
    command: String,
    hotkeys: Option<Vec<HotkeyView>>,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.set_hotkeys(&command, hotkeys)
    })
    .await
}

#[tauri::command]
pub async fn notes_get_pinned_commands(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<Vec<String>, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.pinned_commands()).await
}

#[tauri::command]
pub async fn notes_set_pinned_commands(
    arbolog: State<'_, Arc<AppArbolog>>,
    ids: Vec<String>,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.set_pinned_commands(ids)).await
}

#[tauri::command]
pub async fn notes_set_property_type(
    arbolog: State<'_, Arc<AppArbolog>>,
    name: String,
    kind: String,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.set_property_type(&name, &kind)
    })
    .await
}

#[tauri::command]
pub async fn notes_read_base(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.read_base(&path)).await
}

#[tauri::command]
pub async fn notes_save_base(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
    content: String,
) -> Result<(), ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.save_base(&path, &content)).await
}

#[tauri::command]
pub async fn notes_query_base(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
    view: Option<String>,
) -> Result<BaseTableView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.query_base(&path, view)).await
}

#[tauri::command]
pub async fn notes_add_note_to_base(
    arbolog: State<'_, Arc<AppArbolog>>,
    base: String,
    view: Option<String>,
    title: String,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.add_note_to_base(&base, view, &title)
    })
    .await
}

#[tauri::command]
pub async fn notes_edit_base_view(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
    view: u32,
    edit: ViewEditView,
) -> Result<u32, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.edit_base_view(&path, view, edit)
    })
    .await
}

#[tauri::command]
pub async fn notes_query_embedded_base(
    arbolog: State<'_, Arc<AppArbolog>>,
    note: String,
    base: EmbeddedBaseView,
    view: Option<String>,
) -> Result<BaseTableView, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.query_embedded_base(&note, base, view)
    })
    .await
}

#[tauri::command]
pub async fn notes_list_snapshots(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<Vec<SnapshotView>, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.list_snapshots()).await
}

#[tauri::command]
pub async fn notes_read_snapshot(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
    taken_at: i64,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.read_snapshot(&path, taken_at)
    })
    .await
}

#[tauri::command]
pub async fn notes_graph(arbolog: State<'_, Arc<AppArbolog>>) -> Result<GraphView, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.graph()).await
}

#[tauri::command]
pub async fn notes_find_backlinks(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
) -> Result<Vec<BacklinkView>, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.backlinks(&path)).await
}

#[tauri::command]
pub async fn notes_find_unlinked_mentions(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
) -> Result<Vec<MentionView>, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.unlinked_mentions(&path)).await
}

#[tauri::command]
pub async fn notes_find_outgoing_mentions(
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
    content: String,
) -> Result<Vec<OutgoingMentionView>, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.outgoing_mentions(&path, &content)
    })
    .await
}

#[tauri::command]
pub async fn notes_link_mention(
    arbolog: State<'_, Arc<AppArbolog>>,
    source: String,
    target: String,
    start: usize,
) -> Result<bool, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.link_mention(&source, &target, start)
    })
    .await
}

#[tauri::command]
pub async fn notes_resolve_links(
    arbolog: State<'_, Arc<AppArbolog>>,
    targets: Vec<String>,
    from: Option<String>,
) -> Result<Vec<ResolvedLinkView>, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.resolve_links(targets, from)
    })
    .await
}

#[tauri::command]
pub async fn notes_list_outgoing_links(
    arbolog: State<'_, Arc<AppArbolog>>,
    from: String,
    text: String,
) -> Result<Vec<ResolvedLinkView>, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.list_outgoing_links(from, text)
    })
    .await
}

#[tauri::command]
pub async fn notes_write_link(
    arbolog: State<'_, Arc<AppArbolog>>,
    from: String,
    target: String,
    embed: bool,
) -> Result<String, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.write_link(&from, &target, embed)
    })
    .await
}

#[tauri::command]
pub async fn notes_open_daily_note(
    arbolog: State<'_, Arc<AppArbolog>>,
    date: String,
    hour: u32,
    minute: u32,
) -> Result<FollowedLinkView, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.open_daily_note(&date, hour, minute)
    })
    .await
}

#[tauri::command]
pub async fn notes_create_unique_note(
    arbolog: State<'_, Arc<AppArbolog>>,
    date: String,
    hour: u32,
    minute: u32,
) -> Result<FollowedLinkView, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.create_unique_note(&date, hour, minute)
    })
    .await
}

#[tauri::command]
pub async fn notes_list_templates(
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<Vec<String>, ErrorView> {
    blocking(&arbolog, |arbolog| arbolog.list_templates()).await
}

#[tauri::command]
pub async fn notes_insert_template(
    arbolog: State<'_, Arc<AppArbolog>>,
    insertion: TemplateInsertionView,
) -> Result<InsertedTemplateView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.insert_template(insertion)).await
}

#[tauri::command]
pub async fn notes_follow_link(
    arbolog: State<'_, Arc<AppArbolog>>,
    target: String,
    from: Option<String>,
) -> Result<FollowedLinkView, ErrorView> {
    blocking(&arbolog, move |arbolog| arbolog.follow_link(&target, from)).await
}

#[tauri::command]
pub async fn notes_list_vaults(
    app: AppHandle,
    arbolog: State<'_, Arc<AppArbolog>>,
) -> Result<Vec<KnownVaultView>, ErrorView> {
    let container = super::app::app_capabilities(app)?.managed_vaults_folder;
    blocking(&arbolog, move |arbolog| {
        arbolog.list_vaults(container.as_deref())
    })
    .await
}

#[tauri::command]
pub async fn notes_delete_vault(
    app: AppHandle,
    arbolog: State<'_, Arc<AppArbolog>>,
    path: String,
) -> Result<PreferencesView, ErrorView> {
    let container = super::app::app_capabilities(app)?.managed_vaults_folder;
    blocking(&arbolog, move |arbolog| {
        arbolog.delete_vault(&path, container.as_deref())
    })
    .await
}

#[tauri::command]
pub async fn notes_resolve_files(
    arbolog: State<'_, Arc<AppArbolog>>,
    targets: Vec<String>,
    from: Option<String>,
) -> Result<Vec<ResolvedLinkView>, ErrorView> {
    blocking(&arbolog, move |arbolog| {
        arbolog.resolve_files(targets, from)
    })
    .await
}

#[tauri::command]
pub async fn notes_save_attachment(
    arbolog: State<'_, Arc<AppArbolog>>,
    request: Request<'_>,
) -> Result<AttachmentView, ErrorView> {
    let header = |name: &str| {
        request
            .headers()
            .get(name)
            .and_then(|value| value.to_str().ok())
            .and_then(percent_decode)
            .unwrap_or_default()
    };
    let note = header("x-note");
    let file_name = header("x-file-name");
    let InvokeBody::Raw(content) = request.body() else {
        return Err(ErrorView::unexpected("expected the file bytes".to_string()));
    };
    let content = content.clone();
    blocking(&arbolog, move |arbolog| {
        arbolog.save_attachment(&note, &file_name, content)
    })
    .await
}
