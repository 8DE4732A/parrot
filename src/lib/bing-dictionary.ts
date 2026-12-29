import { load } from "cheerio";
import { bingAudioUrl, normalizeWord, type Accent, type DictionaryEntry } from "./dictionary-types";

const MAX_HTML = 2 * 1024 * 1024;
const clean = (value: string) => value.replace(/\s+/g, " ").trim().slice(0, 1000);
const ipa = (value: string) => value.match(/\[([^\]]+)\]|\/([^/]+)\//)?.slice(1).find(Boolean)?.trim();

/** Independently parse the public dictionary page into plain text; never render upstream HTML. */
export function parseBingDictionary(html: string, requested: string): DictionaryEntry | null {
  const $ = load(html);
  const word = clean($("#headword > h1").first().text());
  if (!word || normalizeWord(word) !== normalizeWord(requested)) return null;
  const pronunciations: DictionaryEntry["pronunciations"] = {};
  for (const accent of ["uk", "us"] as Accent[]) {
    const node = $("#bigaud_" + accent).first();
    const phonetic = ipa(node.parent().prev().text()) ??
      ipa($(accent === "uk" ? ".hd_pr" : ".hd_prUS").first().text());
    const audio = bingAudioUrl(node.attr("data-mp3link"));
    if (phonetic || audio) pronunciations[accent] = { phonetic, audio };
  }
  const definitions = $("div.qdef > ul > li").toArray().map((el) => ({
    pos: clean($(el).find(".pos").text()), text: clean($(el).find(".def").text()),
  })).filter((item) => item.text).slice(0, 12);
  const details = $(".each_seg > .li_pos").toArray().flatMap((el) => {
    const pos = clean($(el).find(".pos_lin > .pos").first().text());
    return $(el).find(".de_seg > .se_lis .de_co").toArray().map((part) => ({ pos, text: clean($(part).text()) }));
  }).filter((item) => item.text).slice(0, 12);
  const examples = $("#sentenceSeg .se_li").toArray().map((el) => ({
    en: clean($(el).find(".sen_en").text()), zh: clean($(el).find(".sen_cn").text()),
  })).filter((item) => item.en && item.zh).slice(0, 3);
  const inflections = $("div.hd_div1 > .hd_if > .p1-5").toArray().map((el) => clean($(el).text())).filter(Boolean).slice(0, 12);
  if (!definitions.length && !details.length && !Object.keys(pronunciations).length) return null;
  return { word, pronunciations, definitions, details, examples, inflections };
}

export async function fetchBingDictionary(word: string): Promise<DictionaryEntry | null> {
  const normalized = normalizeWord(word);
  if (!normalized) return null;
  const url = new URL("https://www.bing.com/dict/search");
  url.search = new URLSearchParams({ q: normalized, FORM: "BDVSP6", cc: "cn" }).toString();
  // No user cookies, no arbitrary target URLs, no bulk ingestion or persistent mirror.
  const response = await fetch(url, {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(4500),
    headers: { "Accept": "text/html", "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8" },
  });
  if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("text/html")) throw new Error("Dictionary unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let html = "", size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_HTML) throw new Error("Dictionary response too large");
      html += decoder.decode(value, { stream: true });
    }
    html += decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  return parseBingDictionary(html, normalized);
}
