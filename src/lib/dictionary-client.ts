"use client";

import { useEffect, useState } from "react";
import { normalizeWord, type DictionaryEntry } from "./dictionary-types";
import { prepareWordAudio } from "./speak";

type Result = { entry: DictionaryEntry | null; unavailable: boolean };
const recent = new Map<string, { result: Result; expires: number }>();
const pending = new Map<string, Promise<Result>>();
const unavailable: Result = { entry: null, unavailable: true };

/** Short, bounded tab-memory cache; no dictionary data in the material package or service worker. */
export function lookupDictionary(input: string): Promise<Result> {
  const word = normalizeWord(input);
  if (!word) return Promise.resolve({ entry: null, unavailable: false });
  const hit = recent.get(word);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.result);
  const underway = pending.get(word);
  if (underway) return underway;
  const work = fetch("/api/dictionary?word=" + encodeURIComponent(word), { signal: AbortSignal.timeout(6500) })
    .then(async (response) => response.ok ? { entry: (await response.json()).entry as DictionaryEntry | null, unavailable: false } : unavailable)
    .catch(() => unavailable)
    .then((result) => {
      pending.delete(word);
      recent.delete(word);
      recent.set(word, { result, expires: Date.now() + (result.unavailable ? 10000 : 120000) });
      while (recent.size > 24) recent.delete(recent.keys().next().value!);
      return result;
    });
  pending.set(word, work);
  return work;
}

/** Fetch the visible word and prefetch just the next card, never the entire deck. */
export function useDictionary(word?: string, nextWord?: string) {
  const [resolved, setResolved] = useState<{ word: string; result: Result } | null>(null);
  useEffect(() => {
    if (!word) return;
    let active = true;
    void lookupDictionary(word).then((result) => {
      if (!active) return;
      setResolved({ word, result });
      const audio = result.entry?.pronunciations;
      if (audio?.uk?.audio) prepareWordAudio(audio.uk.audio);
      if (audio?.us?.audio) prepareWordAudio(audio.us.audio);
    });
    // Prefetch one upcoming word concurrently; no bulk deck downloads.
    if (nextWord && nextWord !== word) void lookupDictionary(nextWord).then(({ entry }) => {
      if (!active) return;
      const audio = entry?.pronunciations;
      if (audio?.uk?.audio) prepareWordAudio(audio.uk.audio);
      if (audio?.us?.audio) prepareWordAudio(audio.us.audio);
    });
    return () => { active = false; };
  }, [word, nextWord]);
  const result = resolved?.word === word ? resolved?.result : undefined;
  return { entry: result?.entry ?? null, unavailable: result?.unavailable ?? false, loading: !!word && !result };
}
