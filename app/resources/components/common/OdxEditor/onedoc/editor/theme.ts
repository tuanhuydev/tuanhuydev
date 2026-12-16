import type { EditorThemeClasses } from "lexical";

const theme: EditorThemeClasses = {
  paragraph: "editor-paragraph",
  quote: "editor-quote",
  heading: {
    h1: "editor-heading-h1",
    h2: "editor-heading-h2",
    h3: "editor-heading-h3",
    h4: "editor-heading-h4",
    h5: "editor-heading-h5",
    h6: "editor-heading-h6",
  },
  list: {
    ul: "editor-list-ul",
    ol: "editor-list-ol",
    listitem: "editor-listitem",
    listitemChecked: "editor-listitem-checked",
    listitemUnchecked: "editor-listitem-unchecked",
    nested: {
      listitem: "editor-nested-listitem",
    },
  },
  private: "editor-private",
  link: "editor-link",
  text: {
    bold: "editor-text-bold",
    italic: "editor-text-italic",
    underline: "editor-text-underline",
    strikethrough: "editor-text-strikethrough",
    underlineStrikethrough: "editor-text-underline-strikethrough",
    code: "editor-text-code",
  },
  code: "editor-code",
  table: "editor-table",
  tableRow: "editor-table-row",
  tableCell: "editor-table-cell",
  tableCellHeader: "editor-table-cell-header",
  tableSelection: "editor-table-selection",
  tableSelected: "editor-table-selected",
  tableCellSelected: "editor-table-cell-selected",
};

export default theme;
