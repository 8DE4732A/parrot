"use client";

import { bingAudioUrl, type Accent } from "./dictionary-types";

const prepared = new Map<string, HTMLAudioElement>();
let active: HTMLAudioElement | null = null;
let generation = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function systemSpeech(word: string, accent: Accent) {
  if (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined") return;
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = accent === "us" ? "en-US" : "en-GB";
  utterance.rate = 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

export function stopWordAudio() {
  generation++;
  clearTimeout(timer);
  if (active) {
    active.onerror = null;
    active.pause();
    active = null;
  }
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
}

/** Preload only a few visible-word audio elements; never persist or mirror the MP3. */
export function prepareWordAudio(input: string): HTMLAudioElement | undefined {
  const url = bingAudioUrl(input);
  if (!url || typeof Audio === "undefined") return;
  const existing = prepared.get(url);
  if (existing) {
    prepared.delete(url);
    prepared.set(url, existing);
    return existing;
  }
  const audio = new Audio();
  audio.preload = "auto";
  audio.src = url;
  prepared.set(url, audio);
  while (prepared.size > 4) {
    const old = [...prepared].find(([, item]) => item !== active);
    if (!old) break;
    old[1].removeAttribute("src");
    old[1].load();
    prepared.delete(old[0]);
  }
  return audio;
}

/** Prefer the dictionary's actual accent MP3; on a cold/failed lookup use local system speech. */
export function speakWord(word: string, accent: Accent = "uk", url?: string) {
  stopWordAudio();
  const token = generation;
  const audio = url ? prepareWordAudio(url) : undefined;
  if (!audio) {
    systemSpeech(word, accent);
    return;
  }
  active = audio;
  let settled = false;
  const fallback = () => {
    if (token !== generation || settled) return;
    settled = true;
    clearTimeout(timer);
    audio.onerror = null;
    audio.pause();
    active = null;
    prepared.delete(audio.src);
    systemSpeech(word, accent);
  };
  audio.onerror = fallback;
  try {
    audio.currentTime = 0;
    timer = setTimeout(fallback, 2200);
    void audio.play().then(() => {
      if (token !== generation || settled) return;
      clearTimeout(timer);
      // Keep listening for decode errors after playback has begun.
    }).catch(fallback);
  } catch {
    fallback();
  }
}
