import en from '../../i18n/en.json';
import si from '../../i18n/si.json';
import ta from '../../i18n/ta.json';
import { infoSections } from '../pages/info/info.page';

type Tree = { [key: string]: string | Tree };

function lookup(tree: Tree, key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>(
      (node, part) => (node && typeof node === 'object' ? (node as Tree)[part] : undefined),
      tree,
    );
}

function leaves(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [prefix + key] : leaves(value, `${prefix}${key}.`),
  );
}

/** Keys the pages build at run time, which the literal-key check (npm run i18n:check) cannot see. */
const dynamicKeys = [
  ...['morning', 'afternoon', 'evening', 'night'].map((time) => `results.${time}`),
  ...Object.entries(infoSections).flatMap(([page, sections]) => [
    `info.${page}.title`,
    `info.${page}.intro`,
    ...sections.flatMap((section) => [
      `info.${page}.${section}.title`,
      `info.${page}.${section}.text`,
    ]),
  ]),
];

describe('translations', () => {
  const languages = { en, ta, si } as unknown as Record<string, Tree>;

  it('have the same keys in every language', () => {
    const english = leaves(languages['en']!).sort();
    expect(leaves(languages['ta']!).sort()).toEqual(english);
    expect(leaves(languages['si']!).sort()).toEqual(english);
  });

  it('cover the keys built at run time', () => {
    for (const [language, tree] of Object.entries(languages)) {
      for (const key of dynamicKeys) {
        expect(typeof lookup(tree, key), `${language} ${key}`).toBe('string');
      }
    }
  });

  it('keep the same placeholders in every language', () => {
    const placeholders = (text: unknown) =>
      [...String(text).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();
    for (const key of leaves(languages['en']!)) {
      const expected = placeholders(lookup(languages['en']!, key));
      expect(placeholders(lookup(languages['ta']!, key)), `ta ${key}`).toEqual(expected);
      expect(placeholders(lookup(languages['si']!, key)), `si ${key}`).toEqual(expected);
    }
  });
});
