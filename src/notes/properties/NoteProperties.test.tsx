import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PropertySummaryView } from "../../shared/bindings/PropertySummaryView";
import type { PropertyView } from "../../shared/bindings/PropertyView";
import { createI18n } from "../../shared/i18n";
import { resetStores } from "../../shared/testing/resetStores";
import { useEditor } from "../store/editorStore";
import { usePropertyCatalog } from "../store/propertyStore";
import { NoteProperties } from "./NoteProperties";

const HEAD = "---\ntipo: personaje\n---\n";
const DRAFT = `${HEAD}Ana's story`;
const PROPERTIES: PropertyView[] = [
  { key: "tipo", value: { type: "text", value: "personaje" } },
  {
    key: "tags",
    value: { type: "list", items: [{ type: "text", value: "saga" }] },
  },
  { key: "edad", value: { type: "number", value: 42 } },
  { key: "activo", value: { type: "boolean", value: true } },
  { key: "nacido", value: { type: "text", value: "1024-03-04" } },
  { key: "mentor", value: { type: "text", value: "[[Bruno|El maestro]]" } },
  {
    key: "datos",
    value: {
      type: "map",
      entries: [{ key: "nivel", value: { type: "number", value: 3 } }],
    },
  },
  { key: "vacío", value: { type: "null" } },
];
const CATALOG: PropertySummaryView[] = [
  { name: "tipo", kind: "text", count: 2, values: ["lugar", "personaje"] },
  { name: "tags", kind: "tags", count: 1, values: ["saga"] },
  { name: "nacido", kind: "date", count: 1, values: [] },
  { name: "edad", kind: "number", count: 1, values: [] },
  { name: "aliases", kind: "aliases", count: 1, values: [] },
];

describe("the properties of the open note", () => {
  let followed: string[];
  let written: PropertyView[][];
  let typed: Record<string, unknown>[];

  beforeEach(() => {
    resetStores();
    followed = [];
    written = [];
    typed = [];
    mockIPC((command, args) => {
      const values = (args ?? {}) as Record<string, unknown>;
      switch (command) {
        case "notes_write_properties":
          written.push(values.properties as PropertyView[]);
          return DRAFT;
        case "notes_list_properties":
          return CATALOG;
        case "notes_set_property_type":
          typed.push(values);
          return null;
        case "notes_follow_link":
          followed.push(values.target as string);
          return { path: "plan.md", created: false };
        case "notes_list_entries":
          return [];
        default:
          return null;
      }
    });
  });

  afterEach(async () => {
    cleanup();
    await act(async () => {});
    clearMocks();
  });

  it("shows them as fields with links while the note is read", async () => {
    // Arrange
    useEditor.setState({ mode: "preview" });
    await renderFields();

    // Act
    const panel = screen.getByRole("region", { name: "Properties" });
    await userEvent.click(screen.getByRole("button", { name: "El maestro" }));

    // Assert
    expect(panel).toHaveTextContent("personaje");
    expect(panel).toHaveTextContent("saga");
    expect(panel).toHaveTextContent("42");
    expect(panel).toHaveTextContent("nivel: 3");
    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(followed).toEqual(["Bruno"]);
  });

  it("writes changed, added and removed properties back into the note", async () => {
    // Arrange
    await renderFields();
    const tipo = screen.getByRole("combobox", { name: "tipo" });

    // Act
    await userEvent.clear(tipo);
    await userEvent.type(tipo, "lugar{Enter}");
    await userEvent.click(screen.getByRole("checkbox", { name: "activo" }));
    await userEvent.click(screen.getByRole("button", { name: "Remove saga" }));
    await userEvent.type(
      screen.getByRole("combobox", { name: "Add a value to tags" }),
      "norte{Enter}",
    );
    await userEvent.click(screen.getByRole("button", { name: "Remove vacío" }));
    await userEvent.click(screen.getByRole("button", { name: /Add property/ }));
    await userEvent.type(
      screen.getByRole("combobox", { name: "Property name" }),
      "aliases{Enter}",
    );

    // Assert
    await waitFor(() => expect(written).toHaveLength(6));
    expect(written[0]?.[0]).toEqual({
      key: "tipo",
      value: { type: "text", value: "lugar" },
    });
    expect(written[1]?.[3]).toEqual({
      key: "activo",
      value: { type: "boolean", value: false },
    });
    expect(written[2]?.[1]?.value).toEqual({ type: "list", items: [] });
    expect(written[3]?.[1]?.value).toEqual({
      type: "list",
      items: [
        { type: "text", value: "saga" },
        { type: "text", value: "norte" },
      ],
    });
    expect(written[4]?.map((property) => property.key)).not.toContain("vacío");
    expect(written[5]?.at(-1)).toEqual({
      key: "aliases",
      value: { type: "list", items: [] },
    });
    expect(useEditor.getState().draft).toBe(`${HEAD}Ana's story`);
  });

  it("renames properties and converts numbers", async () => {
    // Arrange
    await renderFields();

    // Act
    const name = screen.getAllByRole("textbox", {
      name: "Property name",
    })[0] as HTMLElement;
    await userEvent.clear(name);
    await userEvent.type(name, "clase{Enter}");
    const age = screen.getByRole("spinbutton", { name: "edad" });
    await userEvent.clear(age);
    await userEvent.type(age, "43{Enter}");
    const born = screen.getByLabelText("nacido");
    await userEvent.clear(born);

    // Assert
    await waitFor(() => expect(written).toHaveLength(3));
    expect(written[0]?.[0]?.key).toBe("clase");
    expect(written[1]?.[2]).toEqual({
      key: "edad",
      value: { type: "number", value: 43 },
    });
    expect(written[2]?.[4]).toEqual({ key: "nacido", value: { type: "null" } });
  });

  it("changes the type of a property for the whole vault from its icon", async () => {
    // Arrange
    await renderFields();

    // Act
    await userEvent.click(
      screen.getByRole("button", { name: "Type of tipo: Text" }),
    );
    await userEvent.click(screen.getByRole("menuitemradio", { name: "List" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Type of nacido: Date" }),
    );
    await userEvent.click(
      screen.getByRole("menuitemradio", { name: "Date & time" }),
    );

    // Assert
    expect(typed).toEqual([
      { name: "tipo", kind: "multitext" },
      { name: "nacido", kind: "datetime" },
    ]);
    expect(
      screen.queryByRole("button", { name: /^Type of tags/ }),
    ).not.toBeInTheDocument();
  });

  it("says that a malformed block has to be edited as text", async () => {
    // Arrange
    useEditor.setState({
      head: { properties: [], bodyStart: 0, valid: false },
    });

    // Act
    await renderFields();

    // Assert
    expect(screen.getByText(/not valid YAML/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows nothing until the editor has the note", async () => {
    // Arrange
    useEditor.setState({ path: "bruno.md" });

    // Act
    await renderFields();

    // Assert
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  async function renderFields() {
    const { path, head } = useEditor.getState();
    useEditor.setState({
      path: path ?? "ana.md",
      saved: DRAFT,
      draft: DRAFT,
      head: head ?? {
        properties: PROPERTIES,
        bodyStart: HEAD.length,
        valid: true,
      },
    });
    usePropertyCatalog.setState({ catalog: CATALOG });
    const i18n = await createI18n("en");
    render(
      <I18nextProvider i18n={i18n}>
        <NoteProperties path="ana.md" />
      </I18nextProvider>,
    );
  }
});
