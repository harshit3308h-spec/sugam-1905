import { describe, it, expect } from 'vitest';
import { TRANSLATIONS } from '../data/translations';
import { VOICE_TRANSLATIONS } from '../data/voiceTranslations';

function flattenKeys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([key, val]) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return flattenKeys(val, `${prefix}${key}.`);
    }
    return [`${prefix}${key}`];
  });
}

describe('5-language translation key parity', () => {
  it('keeps TRANSLATIONS in 100% key parity across en, hi, gar, kum, jau', () => {
    const enKeys = new Set(flattenKeys(TRANSLATIONS.en));
    for (const code of ['hi', 'gar', 'kum', 'jau']) {
      const langKeys = new Set(flattenKeys(TRANSLATIONS[code]));
      expect([...enKeys].filter((k) => !langKeys.has(k))).toEqual([]);
      expect([...langKeys].filter((k) => !enKeys.has(k))).toEqual([]);
    }
  });

  it('keeps VOICE_TRANSLATIONS in 100% key parity across en, hi, gar, kum, jau', () => {
    const enKeys = new Set(flattenKeys(VOICE_TRANSLATIONS.en));
    for (const code of ['hi', 'gar', 'kum', 'jau']) {
      const langKeys = new Set(flattenKeys(VOICE_TRANSLATIONS[code]));
      expect([...enKeys].filter((k) => !langKeys.has(k))).toEqual([]);
      expect([...langKeys].filter((k) => !enKeys.has(k))).toEqual([]);
    }
  });
});
