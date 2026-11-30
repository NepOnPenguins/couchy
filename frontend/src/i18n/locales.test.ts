import { describe, expect, it } from 'vitest';
import en from './locales/en.json';
import tr from './locales/tr.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? { ...acc, [path]: value } : { ...acc, ...flatten(value, path) };
  }, {});
}

const placeholders = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

describe('translations', () => {
  const enFlat = flatten(en);
  const trFlat = flatten(tr);

  it('Turkish and English have exactly the same keys', () => {
    expect(Object.keys(trFlat).sort()).toEqual(Object.keys(enFlat).sort());
  });

  it('no translation is empty', () => {
    for (const [key, value] of Object.entries({ ...enFlat, ...trFlat })) {
      expect(value.trim(), key).not.toBe('');
    }
  });

  it('both languages use the same {{placeholders}}', () => {
    for (const key of Object.keys(enFlat)) {
      expect(placeholders(trFlat[key] ?? ''), key).toEqual(placeholders(enFlat[key]));
    }
  });
});
