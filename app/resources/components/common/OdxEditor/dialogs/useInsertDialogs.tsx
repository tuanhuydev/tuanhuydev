"use client";

import { $createAdBannerNode } from "../onedoc/editor/adbanner/AdBannerNode";
import { AdBannerDialog } from "./AdBannerDialog";
import { MermaidDialog } from "./MermaidDialog";
import { $createCodeNode } from "@lexical/code";
import { $insertNodeToNearestRoot } from "@lexical/utils";
import { $createTextNode, LexicalEditor, LexicalNode } from "lexical";
import { FormEvent, useState } from "react";
import { createPortal } from "react-dom";

const EMPTY_AD = { imgUrl: "", link: "", alt: "" };

/** The '/' menu entries that need input first: a Mermaid code block and an ad banner. */
export function useInsertDialogs(editor: LexicalEditor) {
  const [open, setOpen] = useState<"mermaid" | "ad" | null>(null);
  const [code, setCode] = useState("");
  const [ad, setAd] = useState(EMPTY_AD);

  const close = () => setOpen(null);

  const insert = (event: FormEvent, createNode: () => LexicalNode) => {
    event.preventDefault();
    // The dialog is portalled out of the post form in the DOM, but React still bubbles to it.
    event.stopPropagation();
    editor.update(() => {
      $insertNodeToNearestRoot(createNode());
    });
    setCode("");
    setAd(EMPTY_AD);
    close();
  };

  const insertDialogs =
    typeof document === "undefined" || !open
      ? null
      : createPortal(
          <>
            <MermaidDialog
              open={open === "mermaid"}
              onOpenChange={close}
              code={code}
              onCodeChange={setCode}
              onSubmit={(event) => insert(event, () => $createCodeNode("mermaid").append($createTextNode(code)))}
            />
            <AdBannerDialog
              open={open === "ad"}
              onOpenChange={close}
              formData={ad}
              onFormDataChange={setAd}
              onSubmit={(event) => insert(event, () => $createAdBannerNode(ad.imgUrl, ad.link, ad.alt))}
            />
          </>,
          document.body,
        );

  return { openMermaid: () => setOpen("mermaid"), openAdBanner: () => setOpen("ad"), insertDialogs };
}
