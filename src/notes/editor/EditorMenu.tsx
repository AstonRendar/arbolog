import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ContextMenu, type MenuItem } from "../../shared/ui/ContextMenu";
import { ConfirmDialog, PromptDialog } from "../../shared/ui/Dialog";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { notesGateway } from "../gateway/notesGateway";
import {
  useEditorCommands,
  type EditorCommand,
} from "../store/editorCommandStore";
import { useSearch } from "../store/searchStore";
import { useTreeReveal } from "../store/treeRevealStore";
import { useVault } from "../store/vaultStore";
import { parentOf } from "../ui/buildTree";
import { deleteFile } from "../ui/deleteFile";
import {
  HEADING_FORMATS,
  INLINE_FORMATS,
  LIST_FORMATS,
  QUOTE_FORMAT,
} from "./formatActions";
import type { EditorMenuRequest } from "./MarkdownEditor";
import {
  COLUMN_ACTIONS,
  DELETE_TABLE,
  INSERT_TABLE,
  ROW_ACTIONS,
  type TableAction,
} from "./tableActions";

type FileDialog = { kind: "rename" | "delete"; path: string } | null;

type EditorMenuProps = {
  request: EditorMenuRequest | null;
  onDismiss: () => void;
};

export function EditorMenu({ request, onDismiss }: EditorMenuProps) {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<FileDialog>(null);
  const withImage = (action: (path: string) => void) => () => {
    const target = request?.image;
    if (target) {
      void reportingErrors(async () => {
        const [resolved] = await notesGateway.resolveFiles([target]);
        if (resolved?.path) {
          action(resolved.path);
        }
      });
    }
  };
  const close = () => setDialog(null);
  const name = dialog
    ? dialog.path.slice(dialog.path.lastIndexOf("/") + 1)
    : "";

  return (
    <>
      {request && (
        <ContextMenu
          x={request.x}
          y={request.y}
          onClose={onDismiss}
          items={menuItems(request, t, {
            open: withImage((path) => useVault.getState().select(path)),
            reveal: withImage((path) => {
              useSearch.getState().close();
              useTreeReveal.getState().reveal(path);
            }),
            rename: withImage((path) => setDialog({ kind: "rename", path })),
            remove: withImage((path) => setDialog({ kind: "delete", path })),
          })}
        />
      )}
      {dialog?.kind === "rename" && (
        <PromptDialog
          title={t("tree.rename")}
          initialValue={name}
          submitLabel={t("tree.rename")}
          onSubmit={(next) => {
            close();
            const folder = parentOf(dialog.path);
            void reportingErrors(() =>
              useVault
                .getState()
                .rename(dialog.path, folder ? `${folder}/${next}` : next),
            );
          }}
          onCancel={close}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          title={t("tree.delete")}
          message={t("tree.deleteConfirm", { name })}
          confirmLabel={t("tree.delete")}
          onConfirm={() => {
            close();
            void reportingErrors(() => deleteFile(dialog.path, name));
          }}
          onCancel={close}
        />
      )}
    </>
  );
}

function menuItems(
  request: EditorMenuRequest,
  t: (key: string) => string,
  actions: {
    open: () => void;
    reveal: () => void;
    rename: () => void;
    remove: () => void;
  },
): MenuItem[] {
  const items: MenuItem[] = [];
  if (request.table === "row") {
    return grouped(ROW_ACTIONS);
  }
  if (request.table === "column") {
    return grouped(COLUMN_ACTIONS);
  }
  if (request.image) {
    const link = `![[${request.image}]]`;
    items.push(
      { label: t("images.open"), action: actions.open },
      { label: t("images.reveal"), action: actions.reveal },
      {
        label: t("images.copyLink"),
        action: () => void navigator.clipboard.writeText(link),
      },
      { label: t("images.rename"), action: actions.rename },
      { label: t("images.delete"), action: actions.remove },
      "separator",
    );
  }
  if (request.selection) {
    items.push(
      {
        label: t("editor.cut"),
        action: () =>
          void reportingErrors(async () => {
            await navigator.clipboard.writeText(request.selection);
            request.replaceSelection("");
          }),
      },
      {
        label: t("editor.copy"),
        action: () => void navigator.clipboard.writeText(request.selection),
      },
    );
  }
  items.push(
    {
      label: t("editor.paste"),
      action: () => void reportingErrors(() => paste(request)),
    },
    "separator",
    { label: t("editor.menu.format"), items: INLINE_FORMATS.map(commandItem) },
  );
  if (request.table === null) {
    items.push({
      label: t("editor.menu.paragraph"),
      items: [
        ...LIST_FORMATS.map(commandItem),
        commandItem({ command: "task", label: "editor.toggleTask" }),
        commandItem(QUOTE_FORMAT),
        "separator",
        ...HEADING_FORMATS.map(commandItem),
      ],
    });
  }
  items.push({
    label: t("editor.menu.insert"),
    items: [
      commandItem(INSERT_TABLE),
      commandItem({ command: "attachment", label: "images.attach" }),
      commandItem({ command: "template", label: "templates.insert" }),
    ],
  });
  if (request.table !== null) {
    items.push(
      "separator",
      { label: t("editor.table.row"), items: grouped(ROW_ACTIONS) },
      { label: t("editor.table.column"), items: grouped(COLUMN_ACTIONS) },
      commandItem(DELETE_TABLE),
    );
  }
  return items;

  function grouped(groups: TableAction[][]): MenuItem[] {
    return groups.flatMap((group, index) => [
      ...(index === 0 ? [] : ["separator" as const]),
      ...group.map(commandItem),
    ]);
  }

  function commandItem({
    command,
    label,
  }: {
    command: EditorCommand;
    label: string;
  }): MenuItem {
    return {
      label: t(label),
      action: () => useEditorCommands.getState().request(command),
    };
  }
}

async function paste(request: EditorMenuRequest) {
  const files: File[] = [];
  let html = "";
  for (const item of await navigator.clipboard.read()) {
    if (item.types.includes("text/html")) {
      html = await (await item.getType("text/html")).text();
    }
    const type = item.types.find((kind) => kind.startsWith("image/"));
    if (type) {
      files.push(new File([await item.getType(type)], "", { type }));
    }
  }
  if (files.length > 0) {
    request.insertFiles(files);
  } else {
    const text = await navigator.clipboard.readText();
    request.paste({ getData: (type) => (type === "text/html" ? html : text) });
  }
}
