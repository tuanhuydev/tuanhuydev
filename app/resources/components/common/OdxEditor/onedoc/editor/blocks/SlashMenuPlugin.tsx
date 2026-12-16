import { useCallback, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  useBasicTypeaheadTriggerMatch,
} from "@lexical/react/LexicalTypeaheadMenuPlugin";
import { IMAGE_ACCEPT, insertImageFiles } from "../image/insertImage";
import { useLinkDialog } from "../toolbar/useLinkDialog";
import { useInsertDialogs } from "../../../dialogs/useInsertDialogs";
import { filterSlashCommands, type SlashCommand } from "./commands";

class SlashOption extends MenuOption {
  constructor(readonly command: SlashCommand) {
    super(command.id);
  }
}

/** Notion-style '/' menu: the block view's replacement for the toolbar's insert/format controls. */
export default function SlashMenuPlugin(): React.JSX.Element {
  const [editor] = useLexicalComposerContext();
  const [query, setQuery] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const { openLinkDialog, linkDialogElement } = useLinkDialog(editor);

  const { openMermaid, openAdBanner, insertDialogs } = useInsertDialogs(editor);

  const triggerFn = useBasicTypeaheadTriggerMatch("/", { minLength: 0, allowWhitespace: true });
  const options = useMemo(() => filterSlashCommands(query).map((command) => new SlashOption(command)), [query]);

  const onPickImage = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length > 0) void insertImageFiles(editor, files);
  };

  const onSelectOption = useCallback(
    (option: SlashOption, nodeToRemove: { remove: () => void } | null, closeMenu: () => void) => {
      editor.update(() => {
        nodeToRemove?.remove();
        option.command.run({
          editor,
          pickImage: () => imageInput.current?.click(),
          openLink: openLinkDialog,
          openMermaid,
          openAdBanner,
        });
        closeMenu();
      });
    },
    [editor, openLinkDialog, openMermaid, openAdBanner],
  );

  return (
    <>
      <LexicalTypeaheadMenuPlugin<SlashOption>
        triggerFn={triggerFn}
        onQueryChange={(value) => setQuery(value ?? "")}
        onSelectOption={onSelectOption}
        options={options}
        menuRenderFn={(anchorRef, { selectedIndex, selectOptionAndCleanUp, setHighlightedIndex }) =>
          anchorRef.current && options.length > 0
            ? createPortal(
                <div className="ob-slash" role="listbox" aria-label="Insert block">
                  {options.map((option, index) => {
                    const Icon = option.command.icon;
                    return (
                      <button
                        key={option.key}
                        ref={option.setRefElement}
                        type="button"
                        role="option"
                        aria-selected={index === selectedIndex}
                        className={`ob-slash-item${index === selectedIndex ? " is-selected" : ""}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        onClick={() => selectOptionAndCleanUp(option)}>
                        <span className="ob-slash-icon">
                          <Icon size={18} strokeWidth={1.75} />
                        </span>
                        <span className="ob-slash-text">
                          <span className="ob-slash-title">{option.command.title}</span>
                          <span className="ob-slash-desc">{option.command.description}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>,
                anchorRef.current,
              )
            : null
        }
      />
      <input ref={imageInput} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={onPickImage} />
      {linkDialogElement}
      {insertDialogs}
    </>
  );
}
