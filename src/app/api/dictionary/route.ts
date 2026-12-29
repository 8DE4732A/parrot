import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { fetchBingDictionary } from "@/lib/bing-dictionary";
import { normalizeWord } from "@/lib/dictionary-types";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!(await getSessionUser())) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const word = normalizeWord(new URL(req.url).searchParams.get("word") ?? "");
  if (!word) return NextResponse.json({ error: "INVALID_WORD" }, { status: 400 });
  try {
    return NextResponse.json({ entry: await fetchBingDictionary(word) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "DICTIONARY_UNAVAILABLE" }, { status: 502 });
  }
}
