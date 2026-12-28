import type { Key } from './catalog';
import aircraft from './data/aircraft-names.json';
import airlines from './data/airline-names.json';

export interface NameOption {
  code: string;
  name: string;
}

export function nameDirectory(key: Key): Record<string, string> | undefined {
  if (key === 'airlines') return airlines;
  if (key === 'aircraftTypes') return aircraft;

  return undefined;
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

export function suggestNames(directory: Record<string, string>, query: string): NameOption[] {
  const search = normalize(query);
  if (!search) return [];

  const terms = search.split(/\s+/);
  const matches: NameOption[] = [];
  const exact = search.toUpperCase();

  if (directory[exact]) matches.push({ code: exact, name: directory[exact] });

  for (const [code, name] of Object.entries(directory)) {
    if (code === exact) continue;

    const label = normalize(`${code} ${name}`);

    if (terms.every((term) => label.includes(term))) matches.push({ code, name });
    if (matches.length === 12) break;
  }

  return matches;
}
