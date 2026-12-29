import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { words, wordExplanations } from "@/lib/schema";
import { normalizeWord } from "@/lib/dictionary-types";

export async function GET(req: Request) {
  if (!(await getSessionUser())) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const word = normalizeWord(new URL(req.url).searchParams.get("word") ?? "");
  if (!word) return NextResponse.json({ error: "INVALID_WORD" }, { status: 400 });
  const [entry] = await db.select({
    word: words.word, translation: words.translation, phonetic: words.phonetic, phoneticUs: words.phoneticUs,
    definition: words.definition, explanation: wordExplanations.content, status: wordExplanations.status,
  }).from(words).leftJoin(wordExplanations, eq(words.id, wordExplanations.wordId))
    .where(sql`lower(${words.word}) = ${word}`).limit(1);
  return NextResponse.json({ entry: entry ? { ...entry, explanation: entry.status === "ready" ? entry.explanation : null } : null }, { headers: { "Cache-Control": "private, no-store" } });
}
