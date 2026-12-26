/**
 * Folds the ways people type the same name: "İstanbul", "Istanbul" and "istanbul", or
 * "São Paulo" and "Sao Paulo", all give the same key. Works the same in every language.
 */
export function placeKey(name: string): string {
  return name
    .trim()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ı/g, 'i');
}
