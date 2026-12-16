"use client";

import styles from "./TagsDialog.module.css";
import { Tag } from "@app/resources/types/tag.types";
import { getAuthHeaders } from "@lib/utils/apiClient";
import { transformTextToDashed } from "@lib/utils/helper";
import { Button } from "@resources/components/common/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@resources/components/common/Dialog";
import { Input } from "@resources/components/common/Input";
import { BASE_URL } from "lib/commons/constants/base";
import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useOptimistic, useState, useTransition } from "react";

export interface TagsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Create, rename and delete tags without leaving the current page. */
export default function TagsDialog({ open, onOpenChange }: TagsDialogProps) {
  // The content unmounts when closed, so each opening starts with fresh state.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <TagsManager />
      </DialogContent>
    </Dialog>
  );
}

async function fetchTags(): Promise<Tag[]> {
  const res = await fetch(`${BASE_URL}/api/tags`, { cache: "no-store" });
  if (!res.ok) throw new Error("Could not load tags");
  return ((await res.json()) as { data: Tag[] }).data;
}

function TagsManager() {
  const router = useRouter();
  const [tags, setTags] = useState<Tag[]>([]);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Tag | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();
  // What the list will look like once the request lands; reverts by itself if it fails.
  const [shown, applyChange] = useOptimistic(tags, (list: Tag[], change: { remove?: string; add?: Tag }) =>
    change.add
      ? [change.add, ...list.filter((tag) => tag.id !== change.add?.id)]
      : list.filter((tag) => tag.id !== change.remove),
  );

  useEffect(() => {
    fetchTags().then(setTags, () => setError("Could not load tags."));
  }, []);

  const send = (path: string, method: string, change: { remove?: string; add?: Tag }, body?: object) => {
    setError("");
    startTransition(async () => {
      applyChange(change);
      try {
        const res = await fetch(`${BASE_URL}/api/tags${path}`, {
          method,
          headers: getAuthHeaders(),
          body: body && JSON.stringify(body),
        });
        if (!res.ok) throw new Error();
        setName("");
        setEditing(null);
        setConfirming(null);
        setTags(await fetchTags());
        // Refresh server data behind the dialog (post form options, dashboard counts).
        router.refresh();
      } catch {
        setError("That did not work. Please try again.");
      }
    });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // The dialog can sit inside the post form's React tree.
    event.stopPropagation();
    const trimmed = name.trim();
    if (!trimmed) return;
    const slug = transformTextToDashed(trimmed);
    if (tags.some((tag) => tag.slug === slug && tag.id !== editing?.id)) {
      setError("A tag with that name already exists.");
      return;
    }
    const next = { ...editing, id: editing?.id ?? "new", name: trimmed, slug } as Tag;
    send(editing ? `/${editing.id}` : "", editing ? "PATCH" : "POST", { add: next }, { name: trimmed, slug });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Tags</DialogTitle>
        <DialogDescription>Add, rename or delete post tags.</DialogDescription>
      </DialogHeader>
      <form className={styles.form} onSubmit={submit}>
        <Input
          aria-label={editing ? `New name for ${editing.name}` : "New tag name"}
          placeholder="New tag"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" disabled={busy || !name.trim()}>
          {editing ? "Rename" : "Add"}
        </Button>
        {editing && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setEditing(null);
              setName("");
            }}>
            Cancel
          </Button>
        )}
      </form>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <ul className={styles.list}>
        {!shown.length && <li className={styles.empty}>No tags yet.</li>}
        {shown.map((tag) => (
          <li key={tag.id} className={styles.row}>
            <span className={styles.name}>
              {tag.name} <span className={styles.slug}>{tag.slug}</span>
            </span>
            {confirming === tag.id ? (
              <>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() => send(`/${tag.id}`, "DELETE", { remove: tag.id })}>
                  Delete
                </Button>
                <Button size="sm" variant="outline" onClick={() => setConfirming(null)}>
                  Keep
                </Button>
              </>
            ) : (
              <>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Rename ${tag.name}`}
                  onClick={() => {
                    setEditing(tag);
                    setName(tag.name ?? "");
                  }}>
                  <Pencil />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Delete ${tag.name}`}
                  onClick={() => setConfirming(tag.id ?? null)}>
                  <Trash2 />
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
