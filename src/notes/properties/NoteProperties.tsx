import { useTranslation } from "react-i18next";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { notesGateway } from "../gateway/notesGateway";
import { useEditor } from "../store/editorStore";
import { usePropertyCatalog } from "../store/propertyStore";
import { followLink } from "../ui/followLink";
import { PropertiesPanel } from "./PropertiesPanel";
import styles from "./PropertiesPanel.module.css";

export function NoteProperties({ path }: { path: string }) {
  const { t } = useTranslation();
  const shown = useEditor((state) => state.path);
  const head = useEditor((state) => state.head);
  const mode = useEditor((state) => state.mode);
  const writeProperties = useEditor((state) => state.writeProperties);
  const catalog = usePropertyCatalog((state) => state.catalog);

  if (shown !== path || head === null) {
    return null;
  }
  if (!head.valid) {
    return <p className={styles.invalid}>{t("properties.invalid")}</p>;
  }
  const changing = (change: () => Promise<unknown>) =>
    void reportingErrors(async () => {
      await change();
      await usePropertyCatalog.getState().load();
    });
  return (
    <PropertiesPanel
      key={path}
      properties={head.properties}
      catalog={catalog}
      editable={mode === "edit"}
      onChange={(properties) => changing(() => writeProperties(properties))}
      onChangeType={(name, kind) =>
        changing(() => notesGateway.setPropertyType(name, kind))
      }
      onFollow={followLink}
    />
  );
}
