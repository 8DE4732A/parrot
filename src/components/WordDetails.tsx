"use client";

import { useState, type ReactNode } from "react";
import type { ExplanationContent } from "@materials/schema/explanation";
import type { Accent, DictionaryEntry } from "@/lib/dictionary-types";
import { speakWord } from "@/lib/speak";

export type Derivative = ExplanationContent["derivatives"][number];

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="study-card rounded-xl border p-4">
    <h2 className="study-muted mb-2 text-xs font-semibold tracking-wide">{title}</h2>
    {children}
  </section>;
}

export function SpeakButton({ word, dictionary }: { word: string; dictionary: DictionaryEntry | null }) {
  const [accent, setAccent] = useState<Accent>("uk");
  const audio = dictionary?.pronunciations[accent]?.audio;
  return <span className="inline-flex items-center gap-1">
    <button type="button" onClick={() => speakWord(word, accent, audio)}
      aria-label={`播放${accent === "uk" ? "英式" : "美式"}发音`}
      title={audio ? "Bing 词典发音" : "系统语音（词典发音尚未就绪）"}
      className="study-pill rounded-full px-2 py-1 text-xl">🔊</button>
    <button type="button" onClick={() => setAccent(accent === "uk" ? "us" : "uk")}
      aria-label="切换英美口音" title="切换英美口音"
      className="study-pill rounded-full px-2 py-1 text-xs">{accent.toUpperCase()}</button>
  </span>;
}

export function Phonetics({ dictionary, phonetic, phoneticUs }: {
  dictionary: DictionaryEntry | null; phonetic?: string | null; phoneticUs?: string | null;
}) {
  const uk = dictionary?.pronunciations.uk?.phonetic ?? phonetic;
  const us = dictionary?.pronunciations.us?.phonetic ?? phoneticUs;
  if (!uk && !us) return null;
  return <p className="study-muted text-sm">{uk && <>UK /{uk}/</>}{uk && us && " · "}{us && <>US /{us}/</>}</p>;
}

export function DictionarySection({ word, dictionary, loading, unavailable }: {
  word: string; dictionary: DictionaryEntry | null; loading: boolean; unavailable: boolean;
}) {
  return <Section title="Bing 词典释义">
    {loading && <p role="status" className="study-muted text-sm">正在查询…</p>}
    {!loading && (!dictionary || !dictionary.definitions.length && !dictionary.details.length) &&
      <p className="study-muted text-sm">{unavailable ? "Bing 暂不可用，仍可查看本地释义。" : "Bing 暂无该词的释义。"}</p>}
    {dictionary && <>
      <ul className="space-y-1 text-sm">
        {dictionary.definitions.map((item, i) => <li key={i}>
          {item.pos && <span className="study-muted mr-2">{item.pos}</span>}{item.text}
        </li>)}
      </ul>
      {dictionary.inflections.length > 0 && <p className="study-muted mt-2 text-xs">{dictionary.inflections.join(" · ")}</p>}
      {dictionary.details.length > 0 && <details className="mt-3 text-sm">
        <summary className="study-accent cursor-pointer">更多释义</summary>
        <ul className="mt-2 space-y-1">{dictionary.details.map((item, i) => <li key={i}>
          <span className="study-muted mr-2">{item.pos}</span>{item.text}
        </li>)}</ul>
      </details>}
      {dictionary.examples.length > 0 && <details className="mt-3 text-sm">
        <summary className="study-accent cursor-pointer">词典例句</summary>
        <ol className="mt-2 space-y-2">{dictionary.examples.map((example, i) => <li key={i}>
          <p>{example.en}</p><p className="study-muted">{example.zh}</p>
        </li>)}</ol>
      </details>}
    </>}
    <a className="study-accent mt-3 inline-block text-xs underline" href={`https://www.bing.com/dict/search?q=${encodeURIComponent(word)}&cc=cn`} target="_blank" rel="noreferrer">查看 Bing 原词条 ↗</a>
  </Section>;
}

export function ExplanationSections({ explanation: exp, onDerivative }: {
  explanation: ExplanationContent; onDerivative?: (derivative: Derivative) => void;
}) {
  return <>
    <Section title="词根拆解">
      <p className="font-medium">{exp.etymology.parts.map((p) => `${p.part}(${p.meaning})`).join(" + ")}</p>
      <p className="study-secondary mt-1 text-sm">{exp.etymology.story}</p>
    </Section>
    <Section title="地道例句">
      <ol className="space-y-2">{exp.examples.map((example, i) => <li key={i} className="text-sm">
        <p>{example.en}</p><p className="study-muted">{example.zh}</p>
      </li>)}</ol>
    </Section>
    <Section title="同根衍生">
      <div className="flex flex-wrap gap-2">{exp.derivatives.map((d, i) =>
        onDerivative ? <button key={`${d.word}-${i}`} type="button"
          onClick={() => onDerivative(d)} className="study-chip rounded-full px-3 py-1 text-left text-sm"
          title={`查看 ${d.word} 的释义`}>{d.word} <span className="study-accent">{d.meaning}</span></button> :
          <span key={`${d.word}-${i}`} className="study-chip rounded-full px-3 py-1 text-sm">{d.word} · {d.meaning}</span>
      )}</div>
    </Section>
    <Section title="近义辨析">
      <div className="space-y-2">{exp.synonyms.map((s, i) => <div key={i} className="text-sm">
        <p className="font-medium">{s.group.join(" vs. ")}</p><p className="study-secondary">{s.diff}</p>
      </div>)}</div>
    </Section>
    <Section title="记忆法"><p className="study-secondary text-sm">{exp.mnemonic}</p></Section>
  </>;
}
