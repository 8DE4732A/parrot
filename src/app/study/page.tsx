"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ExplanationContent } from "@materials/schema/explanation";
import { useDictionary } from "@/lib/dictionary-client";
import { useStudyTheme } from "@/lib/study-theme";
import { stopWordAudio } from "@/lib/speak";
import { DictionarySection, ExplanationSections, Phonetics, SpeakButton, type Derivative } from "@/components/WordDetails";
import { DerivativeDialog } from "@/components/DerivativeDialog";

interface QueueItem {
  wordId: number;
  word: string;
  phonetic: string | null;
  phoneticUs: string | null;
  translation: string;
  card: { state: number } | null;
  explanation: ExplanationContent | null;
  explanationStatus: string | null;
}

type Grade = 1 | 2 | 3 | 4;
const GRADES: { g: Grade; label: string }[] = [
  { g: 1, label: "重来" },
  { g: 2, label: "困难" },
  { g: 3, label: "良好" },
  { g: 4, label: "简单" },
];

export default function StudyPage() {
  const router = useRouter();
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const pendingGrades = useRef(0);
  const [derivative, setDerivative] = useState<Derivative | null>(null);
  const { theme, toggle } = useStudyTheme();

  useEffect(() => {
    const mode = new URLSearchParams(window.location.search).get("mode");
    const url = mode === "free" ? "/api/queue?mode=free&limit=20" : "/api/queue";
    fetch(url)
      .then((r) => r.json())
      .then((d) => {
        const items: QueueItem[] = [...(d.reviews ?? []), ...(d.news ?? [])];
        if (items.length === 0) {
          router.replace("/today");
          return;
        }
        setQueue(items);
      });
  }, [router]);

  const current = queue?.[index];
  const { entry: dictionary, loading: dictionaryLoading, unavailable: dictionaryUnavailable } =
    useDictionary(current?.word, queue?.[index + 1]?.word);
  useEffect(() => () => stopWordAudio(), [current?.word]);
  const themeButton = <button type="button" onClick={toggle} aria-pressed={theme === "dark"}
    aria-label={theme === "dark" ? "切换到日间模式" : "切换到夜间模式"}
    className="study-pill shrink-0 rounded-full px-3 py-2 text-xs">
    {theme === "dark" ? "☀ 日间" : "☾ 夜间"}
  </button>;
  const done = queue !== null && index >= queue.length;
  const progress = useMemo(
    () => (queue && queue.length > 0 ? Math.min(index, queue.length) : 0),
    [queue, index]
  );

  async function grade(g: Grade) {
    if (!current || !queue || derivative) return;
    stopWordAudio();
    const wordId = current.wordId;
    setFlipped(false);
    setIndex((i) => i + 1);
    // 乐观更新 + 失败回队尾（详设 §6.2）
    pendingGrades.current++;
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wordId, grade: g }),
      });
      if (!res.ok) throw new Error("review failed");
    } catch {
      setQueue((q) => {
        if (!q) return q;
        const item = q.find((x) => x.wordId === wordId);
        return item ? [...q, item] : q;
      });
    } finally {
      pendingGrades.current--;
    }
  }

  if (done || queue === null) {
    return (
      <main data-theme={theme} className="study-shell flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        {themeButton}
        {queue === null ? (
          <p className="study-muted">加载中…</p>
        ) : (
          <>
            <p className="text-5xl">🎉</p>
            <p className="text-lg font-medium">今日学习完成</p>
            <Link href="/today" className="rounded-xl bg-teal-700 px-8 py-3 text-white">
              返回
            </Link>
          </>
        )}
      </main>
    );
  }

  const exp = current!.explanation;

  return (
    <div data-theme={theme} className="study-shell flex w-full flex-1">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-6">
      {/* 进度 */}
      <div className="flex items-center gap-2 py-3">
        <Link href="/today" className="study-muted text-sm">
          ✕
        </Link>
        <div className="study-track h-1.5 flex-1 rounded">
          <div
            className="h-1.5 rounded bg-teal-600 transition-all"
            style={{ width: `${(progress / queue.length) * 100}%` }}
          />
        </div>
        <span className="study-muted text-xs">
          {progress}/{queue.length}
        </span>
        {themeButton}
      </div>

      {!flipped ? (
        /* 正面：极简自测 */
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <h1 className="text-5xl font-bold tracking-tight">{current!.word}</h1>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Phonetics dictionary={dictionary} phonetic={current!.phonetic} phoneticUs={current!.phoneticUs} />
            <SpeakButton word={current!.word} dictionary={dictionary} />
          </div>
          <button
            onClick={() => setFlipped(true)}
            className="mt-10 w-full rounded-xl bg-teal-700 py-4 text-lg font-semibold text-white"
          >
            显示答案
          </button>
        </div>
      ) : (
        /* 背面：深度讲解 */
        <div className="flex-1 space-y-4 overflow-y-auto py-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold">{current!.word}</h1>
              <SpeakButton word={current!.word} dictionary={dictionary} />
            </div>
            <Phonetics dictionary={dictionary} phonetic={current!.phonetic} phoneticUs={current!.phoneticUs} />
            <p className="mt-1">{current!.translation}</p>
          </div>
          <DictionarySection word={current!.word} dictionary={dictionary}
            loading={dictionaryLoading} unavailable={dictionaryUnavailable} />

          {exp ? (
            <ExplanationSections explanation={exp} onDerivative={(d) => {
              stopWordAudio();
              setDerivative(d);
            }} />
          ) : (
            /* 讲解缺失骨架：触发服务端兜底生成（§7.6），成功后本地替换 */
            <ExplanationSkeleton key={current!.wordId} wordId={current!.wordId} onReady={(exp) => {
              setQueue((q) =>
                q?.map((item) =>
                  item.wordId === current!.wordId ? { ...item, explanation: exp, explanationStatus: "ready" } : item
                ) ?? q
              );
            }} />
          )}
        </div>
      )}

      {/* FSRS 四键 */}
      {flipped && (
        <div className="study-footer sticky bottom-0 grid grid-cols-4 gap-2 pt-3">
          {GRADES.map(({ g, label }) => (
            <button
              key={g}
              onClick={() => grade(g)}
              className={`study-grade-${g} rounded-lg py-3 text-sm font-medium ${
                g === 1
                  ? "bg-red-50 text-red-700"
                  : g === 2
                    ? "bg-amber-50 text-amber-700"
                    : g === 3
                      ? "bg-teal-700 text-white"
                      : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {derivative && <DerivativeDialog derivative={derivative} onClose={() => setDerivative(null)} />}
    </main>
    </div>
  );
}

/** 讲解缺失：显示骨架并触发兜底生成（客户端直连失败自动降级服务端，M4 先走服务端代理） */
function ExplanationSkeleton({
  wordId,
  onReady,
}: {
  wordId: number;
  onReady: (exp: ExplanationContent) => void;
}) {
  const [error, setError] = useState(false);
  const tried = useRef(false);

  useEffect(() => {
    if (tried.current) return;
    tried.current = true;
    fetch(`/api/explanations/${wordId}/generate`, { method: "POST" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("generate failed"))))
      .then((d) => onReady(d.explanation))
      .catch(() => setError(true));
  }, [wordId, onReady]);

  return (
    <div className="space-y-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="study-track h-16 animate-pulse rounded-lg" />
      ))}
      <p className="study-muted text-xs">
        {error ? "讲解生成失败，稍后再试" : "AI 老师正在备课…"}
      </p>
    </div>
  );
}
