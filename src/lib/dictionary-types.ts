export type Accent = "uk" | "us";
export interface DictionaryEntry {
  word: string;
  pronunciations: Partial<Record<Accent, { phonetic?: string; audio?: string }>>;
  definitions: { pos: string; text: string }[];
  details: { pos: string; text: string }[];
  examples: { en: string; zh: string }[];
  inflections: string[];
}

export function normalizeWord(input: string): string | null {
  const word = input.trim().toLowerCase();
  return /^[a-z][a-z'-]{0,79}$/.test(word) ? word : null;
}

export function bingAudioUrl(input: string | undefined): string | undefined {
  if (!input) return;
  try {
    const url = new URL(input, "https://www.bing.com");
    if (url.origin === "https://www.bing.com" && url.pathname === "/dict/mediamp3" && url.searchParams.has("blob") && !url.username && !url.password) return url.href;
  } catch { /* malformed link */ }
}
