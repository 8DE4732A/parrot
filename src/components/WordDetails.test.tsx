import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Phonetics } from "./WordDetails";
import type { DictionaryEntry } from "@/lib/dictionary-types";

describe("independent pronunciation buttons", () => {
  it("places the UK and US buttons immediately after their own IPA", () => {
    const dictionary: DictionaryEntry = {
      word: "example", pronunciations: {
        uk: { phonetic: "uk-ipa", audio: "https://www.bing.com/dict/mediamp3?blob=uk.mp3" },
        us: { phonetic: "us-ipa", audio: "https://www.bing.com/dict/mediamp3?blob=us.mp3" },
      }, definitions: [], details: [], examples: [], inflections: [],
    };
    const html = renderToStaticMarkup(<Phonetics word="example" dictionary={dictionary} phonetic="old" />);
    expect(html).toMatch(/UK \/uk-ipa\/<\/span><button[^>]*aria-label="播放英式发音"/);
    expect(html).toMatch(/US \/us-ipa\/<\/span><button[^>]*aria-label="播放美式发音"/);
    expect(html.match(/<button /g)).toHaveLength(2);
    expect(html).not.toContain("切换英美口音");
  });
  it("keeps both accent controls when dictionary and IPA are not available", () => {
    const html = renderToStaticMarkup(<Phonetics word="example" dictionary={null} phonetic="local" />);
    expect(html).toContain("UK /local/");
    expect(html).toMatch(/US<\/span><button[^>]*aria-label="播放美式发音"/);
    expect(html.match(/<button /g)).toHaveLength(2);
  });
});
