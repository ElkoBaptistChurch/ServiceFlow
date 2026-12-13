import Database from 'better-sqlite3';
import { ContentType, Density, OutputPadding, Theme } from '../../shared/types';

export function getSetting(db: Database.Database, key: string): string | null {
  const row = db.prepare(`SELECT value FROM app_settings WHERE key = ?`).get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

export function setSetting(db: Database.Database, key: string, value: string): void {
  db.prepare(
    `INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(key, value);
}

export const SETTING_TRANSLATION = 'translation';

/** The translation a fresh install (and any fallback) lands on when it's installed. */
export const DEFAULT_TRANSLATION_CODE = 'KJV';

/**
 * The active translation code, falling back to KJV if present and otherwise to the first
 * installed one, so the app is never stuck pointing at a translation that was deleted
 * or never installed. Codes compare case-insensitively, like the bible_translations.code
 * column; the installed spelling is what's returned.
 */
export function getActiveTranslation(db: Database.Database, available: string[]): string | null {
  const find = (code: string | null) =>
    code == null ? undefined : available.find((c) => c.toLowerCase() === code.toLowerCase());
  return find(getSetting(db, SETTING_TRANSLATION)) ?? find(DEFAULT_TRANSLATION_CODE) ?? available[0] ?? null;
}

export const SETTING_THEME = 'theme';

/**
 * The persisted theme, defaulting to 'light' when unset or when the stored value
 * is not a recognised theme (a future version, or a corrupted setting) -- the
 * booth must never be left in an undefined state.
 */
export function getTheme(db: Database.Database): Theme {
  const stored = getSetting(db, SETTING_THEME);
  return stored === 'light' || stored === 'dark' ? stored : 'light';
}

export const SETTING_DENSITY = 'density';

/**
 * The persisted content-pane density, defaulting to 'compact' when unset or
 * unrecognised -- same fallback rule as getTheme.
 */
export function getDensity(db: Database.Database): Density {
  const stored = getSetting(db, SETTING_DENSITY);
  return stored === 'compact' || stored === 'spacious' ? stored : 'compact';
}

/** Largest padding (px) accepted on any side -- a typo can't push the caption off-frame. */
export const MAX_OUTPUT_PADDING = 600;

export function outputPaddingKey(contentType: ContentType): string {
  return `outputPadding.${contentType}`;
}

function clampPadding(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.min(Math.max(Math.round(value), 0), MAX_OUTPUT_PADDING);
}

/** Validates and clamps a padding value; null if any side is missing or not a number. */
export function normalizeOutputPadding(value: unknown): OutputPadding | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const top = clampPadding(v.top);
  const right = clampPadding(v.right);
  const bottom = clampPadding(v.bottom);
  const left = clampPadding(v.left);
  if (top === null || right === null || bottom === null || left === null) return null;
  return { top, right, bottom, left };
}

/**
 * The operator's custom padding for one content type, or null when unset (or stored
 * corrupt) so the output falls back to the active preset's own padding.
 */
export function getOutputPadding(db: Database.Database, contentType: ContentType): OutputPadding | null {
  const stored = getSetting(db, outputPaddingKey(contentType));
  if (!stored) return null;
  try {
    return normalizeOutputPadding(JSON.parse(stored));
  } catch {
    return null;
  }
}

/** Persists custom padding, or clears it (back to the preset's) when given null. */
export function setOutputPadding(
  db: Database.Database,
  contentType: ContentType,
  padding: OutputPadding | null
): OutputPadding | null {
  const normalized = padding === null ? null : normalizeOutputPadding(padding);
  if (padding !== null && normalized === null) throw new Error('invalid output padding');
  if (normalized === null) {
    db.prepare(`DELETE FROM app_settings WHERE key = ?`).run(outputPaddingKey(contentType));
  } else {
    setSetting(db, outputPaddingKey(contentType), JSON.stringify(normalized));
  }
  return normalized;
}
