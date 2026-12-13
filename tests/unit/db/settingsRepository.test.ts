import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { applySchema } from '../../../src/main/db/schema';
import {
  getSetting,
  setSetting,
  getActiveTranslation,
  SETTING_TRANSLATION,
  getTheme,
  SETTING_THEME,
  getDensity,
  SETTING_DENSITY,
  getOutputPadding,
  setOutputPadding,
  outputPaddingKey,
} from '../../../src/main/db/settingsRepository';

let db: Database.Database;

beforeEach(() => {
  db = new Database(':memory:');
  applySchema(db);
});

describe('settingsRepository', () => {
  it('returns null for a key that has never been set', () => {
    expect(getSetting(db, 'nonexistent')).toBeNull();
  });

  it('round-trips a setting through set and get, upserting on repeated writes', () => {
    setSetting(db, 'foo', 'bar');
    expect(getSetting(db, 'foo')).toBe('bar');
    setSetting(db, 'foo', 'baz');
    expect(getSetting(db, 'foo')).toBe('baz');
  });

  describe('getActiveTranslation', () => {
    it('falls back to the first available translation when nothing is stored', () => {
      expect(getActiveTranslation(db, ['KJV', 'NIV'])).toBe('KJV');
    });

    it('returns the stored translation when it is still available', () => {
      setSetting(db, SETTING_TRANSLATION, 'NIV');
      expect(getActiveTranslation(db, ['KJV', 'NIV'])).toBe('NIV');
    });

    it('prefers KJV over the first translation when nothing usable is stored', () => {
      expect(getActiveTranslation(db, ['ASV', 'KJV', 'NET'])).toBe('KJV');
      setSetting(db, SETTING_TRANSLATION, 'NIV'); // deleted since
      expect(getActiveTranslation(db, ['ASV', 'KJV'])).toBe('KJV');
      expect(getActiveTranslation(db, ['ASV', 'NET'])).toBe('ASV');
    });

    it('matches the stored code case-insensitively and returns the installed spelling', () => {
      setSetting(db, SETTING_TRANSLATION, 'net');
      expect(getActiveTranslation(db, ['KJV', 'NET'])).toBe('NET');
    });

    it('returns null when no translation is installed', () => {
      expect(getActiveTranslation(db, [])).toBeNull();
    });
  });

  describe('getTheme', () => {
    // The booth-safe default: an operator who has never opened Settings, or whose
    // stored value predates this feature, should get a bright default rather than
    // an unexplained crash or an unstyled window.
    it('defaults to light when no theme is stored', () => {
      expect(getTheme(db)).toBe('light');
    });

    it('returns the stored theme when it is a recognised value', () => {
      setSetting(db, SETTING_THEME, 'dark');
      expect(getTheme(db)).toBe('dark');
    });

    // A stored value that is neither 'light' nor 'dark' (a future theme name, or a
    // corrupted row) must not propagate into the UI or crash startup -- fall back
    // to light exactly as if the setting were unset.
    it('defaults to light when the stored value is not a recognised theme', () => {
      setSetting(db, SETTING_THEME, 'solarized');
      expect(getTheme(db)).toBe('light');
    });

    it('persists a theme change and reads it back', () => {
      setSetting(db, SETTING_THEME, 'dark');
      expect(getTheme(db)).toBe('dark');
      setSetting(db, SETTING_THEME, 'light');
      expect(getTheme(db)).toBe('light');
    });
  });

  describe('getDensity', () => {
    it('defaults to compact when no density is stored', () => {
      expect(getDensity(db)).toBe('compact');
    });

    it('returns the stored density when it is a recognised value', () => {
      setSetting(db, SETTING_DENSITY, 'spacious');
      expect(getDensity(db)).toBe('spacious');
    });

    it('defaults to compact when the stored value is not recognised', () => {
      setSetting(db, SETTING_DENSITY, 'cozy');
      expect(getDensity(db)).toBe('compact');
    });
  });

  describe('output padding', () => {
    it('is null (use the preset) until the operator sets it', () => {
      expect(getOutputPadding(db, 'bible')).toBeNull();
    });

    it('stores padding per content type', () => {
      setOutputPadding(db, 'bible', { top: 10, right: 20, bottom: 30, left: 40 });
      expect(getOutputPadding(db, 'bible')).toEqual({ top: 10, right: 20, bottom: 30, left: 40 });
      expect(getOutputPadding(db, 'song')).toBeNull();
    });

    it('clamps and rounds out-of-range values', () => {
      const saved = setOutputPadding(db, 'song', { top: -5, right: 12.6, bottom: 99999, left: 0 });
      expect(saved).toEqual({ top: 0, right: 13, bottom: 600, left: 0 });
    });

    it('clears back to the preset when given null', () => {
      setOutputPadding(db, 'bible', { top: 1, right: 1, bottom: 1, left: 1 });
      setOutputPadding(db, 'bible', null);
      expect(getOutputPadding(db, 'bible')).toBeNull();
    });

    it('rejects a malformed padding object', () => {
      expect(() => setOutputPadding(db, 'bible', { top: 1 } as any)).toThrow();
    });

    it('treats a corrupt stored value as unset', () => {
      setSetting(db, outputPaddingKey('bible'), '{not json');
      expect(getOutputPadding(db, 'bible')).toBeNull();
    });
  });
});
