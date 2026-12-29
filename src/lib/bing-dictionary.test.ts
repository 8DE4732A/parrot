import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchBingDictionary, parseBingDictionary } from "./bing-dictionary";
import { bingAudioUrl, normalizeWord } from "./dictionary-types";

// Synthetic markup, not copied dictionary content.
const html = `<!doctype html><div id="headword"><h1>test</h1></div>
<div class="qdef"><ul><li><span class="pos">n.</span><span class="def">测试释义</span></li></ul></div>
<div class="hd_div1"><div class="hd_if"><span class="p1-5">复数: tests</span></div></div>
<div><span class="hd_pr">英 [tɛst]</span><span><a id="bigaud_uk" data-mp3link="/dict/mediamp3?blob=uk.mp3"></a></span></div>
<div><span class="hd_prUS">美 [test]</span><span><a id="bigaud_us" data-mp3link="/dict/mediamp3?blob=us.mp3"></a></span></div>
<div class="each_seg"><div class="li_pos"><div class="pos_lin"><span class="pos">n.</span></div><div class="de_seg"><div class="se_lis"><span class="de_co">详细解释</span></div></div></div></div>
<div id="sentenceSeg"><div class="se_li"><div class="sen_en">A test.</div><div class="sen_cn">一个测试。</div></div></div>`;

afterEach(() => vi.unstubAllGlobals());

describe("Bing dictionary adapter", () => {
  it("extracts independent accents, typed definitions, examples and inflections", () => {
    const entry = parseBingDictionary(html, "test")!;
    expect(entry.pronunciations.uk).toEqual({ phonetic: "tɛst", audio: "https://www.bing.com/dict/mediamp3?blob=uk.mp3" });
    expect(entry.pronunciations.us?.phonetic).toBe("test");
    expect(entry.pronunciations.us?.audio).toContain("us.mp3");
    expect(entry.definitions).toEqual([{ pos: "n.", text: "测试释义" }]);
    expect(entry.details).toEqual([{ pos: "n.", text: "详细解释" }]);
    expect(entry.examples).toEqual([{ en: "A test.", zh: "一个测试。" }]);
    expect(entry.inflections).toEqual(["复数: tests"]);
  });
  it("rejects unrelated/missing entries and preserves phonetics without audio", () => {
    expect(parseBingDictionary(html, "other")).toBeNull();
    expect(parseBingDictionary("<html>unavailable</html>", "test")).toBeNull();
    const entry = parseBingDictionary(html.replace('data-mp3link="/dict/mediamp3?blob=uk.mp3"', ""), "test")!;
    expect(entry.pronunciations.uk).toEqual({ phonetic: "tɛst", audio: undefined });
    expect(entry.pronunciations.us?.audio).toContain("us.mp3");
  });
  it("rejects arbitrary host, path, scheme and invalid words", () => {
    for (const bad of ["http://www.bing.com/dict/mediamp3?blob=x", "//evil.test/dict/mediamp3?blob=x", "javascript:alert(1)", "/other?blob=x", "https://evil.test@www.bing.com/dict/mediamp3?blob=x"])
      expect(bingAudioUrl(bad)).toBeUndefined();
    expect(normalizeWord(" TEST ")).toBe("test");
    expect(normalizeWord("../secret")).toBeNull();
  });
  it("uses only fixed HTTPS origin and returns null for missing entry", async () => {
    const network = vi.fn(async () => new Response(html, { headers: { "content-type": "text/html" } }));
    vi.stubGlobal("fetch", network);
    expect((await fetchBingDictionary(" TEST "))?.word).toBe("test");
    expect(network).toHaveBeenCalledWith(expect.objectContaining({ origin: "https://www.bing.com" }), expect.objectContaining({ redirect: "error", cache: "no-store" }));
    await expect(fetchBingDictionary("no/word")).resolves.toBeNull();
    expect(network).toHaveBeenCalledTimes(1);
  });
  it("fails gracefully for upstream error, non-HTML, excessive response", async () => {
    const network = vi.fn()
      .mockResolvedValueOnce(new Response("blocked", { status: 403 }))
      .mockResolvedValueOnce(new Response("not a page", { headers: { "content-type": "application/json" } }))
      .mockResolvedValueOnce(new Response("x".repeat(2 * 1024 * 1024 + 1), { headers: { "content-type": "text/html" } }));
    vi.stubGlobal("fetch", network);
    for (let i = 0; i < 3; i++) await expect(fetchBingDictionary("test")).rejects.toThrow();
  });
});
