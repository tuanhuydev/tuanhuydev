import { DEFAULT_SETTINGS, META_FIELDS, Settings, validateSetting } from "@lib/meta/schema";
import { metaRepository } from "@server/repositories/MongoMetaRepository";

export const metaService = {
  async getSettings(): Promise<Settings> {
    const settings = { ...DEFAULT_SETTINGS };
    for (const { key, value } of await metaRepository.findAll()) {
      if (Object.hasOwn(settings, key)) settings[key as keyof Settings] = value;
    }
    return settings;
  },

  /** Saves the known keys in `input`. Returns the errors by key; nothing is written if there are any. */
  async saveSettings(input: Record<string, unknown>): Promise<Record<string, string> | null> {
    const errors: Record<string, string> = {};
    const changes: [string, string, boolean][] = [];

    for (const field of META_FIELDS) {
      const raw = input[field.key];
      if (typeof raw !== "string") continue;
      const value = raw.replace(/\r\n/g, "\n").trim();
      const error = validateSetting(field, value);
      if (error) errors[field.key] = error;
      // Only store what differs from the default, so later default changes still apply.
      else changes.push([field.key, value, value === field.fallback || (!value && !!field.required)]);
    }

    if (Object.keys(errors).length) return errors;
    for (const [key, value, isDefault] of changes) {
      await (isDefault ? metaRepository.remove(key) : metaRepository.upsert(key, value));
    }
    return null;
  },
};
