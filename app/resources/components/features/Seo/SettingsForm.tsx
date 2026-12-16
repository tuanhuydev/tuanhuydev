"use client";

import styles from "./SettingsForm.module.css";
import { MetaField, META_FIELDS, Settings, validateSetting } from "@lib/meta/schema";
import { getAuthHeaders } from "@lib/utils/apiClient";
import { Button } from "@resources/components/common/Button";
import { Input } from "@resources/components/common/Input";
import { useGlobal } from "@resources/components/common/providers/GlobalProvider";
import { BASE_URL } from "lib/commons/constants/base";
import { useRouter } from "next/navigation";
import { FormEvent, useState, useTransition } from "react";

const GROUPS = [...new Set(META_FIELDS.map((field) => field.group))];

export default function SettingsForm({ settings }: { settings: Settings }) {
  const router = useRouter();
  const { notify } = useGlobal();
  const [values, setValues] = useState(settings);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, startSaving] = useTransition();

  const set = (field: MetaField, value: string) => {
    setValues((current) => ({ ...current, [field.key]: value }));
    setErrors((current) => ({ ...current, [field.key]: validateSetting(field, value.trim()) ?? "" }));
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    startSaving(async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/meta`, {
          method: "PUT",
          headers: getAuthHeaders(),
          body: JSON.stringify(values),
        });
        const json = (await res.json()) as { data?: Settings; errors?: Record<string, string> };
        if (!res.ok || !json.data) {
          setErrors(json.errors ?? {});
          throw new Error("Save failed");
        }
        setValues(json.data);
        setErrors({});
        notify("Settings saved", "success");
        router.refresh();
      } catch {
        notify("Failed to save settings", "error");
      }
    });
  };

  const control = (field: MetaField) => {
    const props = {
      id: field.key,
      value: values[field.key],
      "aria-invalid": !!errors[field.key],
    };
    if (field.kind === "textarea" || field.kind === "urlList") {
      return <textarea {...props} className={styles.textarea} rows={3} onChange={(e) => set(field, e.target.value)} />;
    }
    return <Input {...props} onChange={(e) => set(field, e.target.value)} />;
  };

  return (
    <form className={styles.form} onSubmit={save}>
      {GROUPS.map((group) => (
        <fieldset key={group} className={styles.group}>
          <legend className={styles.legend}>{group}</legend>
          {META_FIELDS.filter((field) => field.group === group).map((field) => (
            <div key={field.key} className={styles.field}>
              {field.kind === "boolean" ? (
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={values[field.key] === "true"}
                    onChange={(e) => set(field, String(e.target.checked))}
                  />
                  {field.label}
                </label>
              ) : (
                <>
                  <label className={styles.label} htmlFor={field.key}>
                    {field.label}
                  </label>
                  {control(field)}
                </>
              )}
              {field.kind === "textarea" && <p className={styles.help}>{values[field.key].length} characters</p>}
              {field.help && <p className={styles.help}>{field.help}</p>}
              {errors[field.key] && <p className={styles.error}>{errors[field.key]}</p>}
            </div>
          ))}
        </fieldset>
      ))}
      <div className={styles.actions}>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
