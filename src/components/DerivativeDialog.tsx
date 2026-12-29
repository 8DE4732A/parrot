"use client";

import { useEffect, useRef, useState } from "react";
import type { ExplanationContent } from "@materials/schema/explanation";
import { useDictionary } from "@/lib/dictionary-client";
import { stopWordAudio } from "@/lib/speak";
import { DictionarySection, ExplanationSections, Phonetics, SpeakButton, type Derivative } from "./WordDetails";

interface LocalWord {
  word: string;
  translation: string;
  definition: string | null;
  phonetic: string | null;
  phoneticUs: string | null;
  explanation: ExplanationContent | null;
}

function DerivativeContent({ derivative, onClose }: { derivative: Derivative; onClose: () => void }) {
  const { entry, loading, unavailable } = useDictionary(derivative.word);
  const [local, setLocal] = useState<LocalWord | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/words/lookup?word=" + encodeURIComponent(derivative.word), { signal: controller.signal })
      .then(async (res) => res.ok ? (await res.json()).entry as LocalWord | null : null)
      .then((value) => { if (!controller.signal.aborted) setLocal(value); })
      .catch(() => {});
    return () => controller.abort();
  }, [derivative.word]);

  return <>
    <div className="study-dialog-header sticky top-0 z-10 flex items-center gap-2 border-b py-3">
      <h2 id="derivative-title" className="min-w-0 flex-1 break-words text-2xl font-bold">{derivative.word}</h2>
      <SpeakButton word={derivative.word} dictionary={entry} />
      <button autoFocus type="button" onClick={onClose} aria-label="关闭单词详情" className="study-pill rounded-lg px-3 py-2">✕</button>
    </div>
    <div className="space-y-4 py-4">
      <Phonetics dictionary={entry} phonetic={local?.phonetic} phoneticUs={local?.phoneticUs} />
      <p>{local?.translation || [derivative.pos, derivative.meaning].filter(Boolean).join(" ")}</p>
      {local?.definition && <p className="study-secondary text-sm">{local.definition}</p>}
      <DictionarySection word={derivative.word} dictionary={entry} loading={loading} unavailable={unavailable} />
      {local?.explanation && <ExplanationSections explanation={local.explanation} />}
    </div>
  </>;
}

/** Native dialog provides focus containment, Escape and keyboard access. No review/grade writes. */
export function DerivativeDialog({ derivative, onClose }: { derivative: Derivative; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    return () => {
      stopWordAudio();
      if (dialog.open) dialog.close();
      opener?.focus();
    };
  }, []);
  return <dialog ref={ref} aria-labelledby="derivative-title" onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    className="study-dialog m-auto max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-2xl border px-4 shadow-2xl">
    <DerivativeContent key={derivative.word} derivative={derivative} onClose={onClose} />
  </dialog>;
}
