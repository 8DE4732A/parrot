import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const url = "https://www.bing.com/dict/mediamp3?blob=uk.mp3";

class MockAudio {
  src = "";
  preload = "";
  currentTime = 0;
  onerror: (() => void) | null = null;
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  removeAttribute = vi.fn();
  load = vi.fn();
}
class Utterance {
  lang = "";
  rate = 0;
  constructor(public text: string) {}
}
let speech: { speak: ReturnType<typeof vi.fn>; cancel: ReturnType<typeof vi.fn> };

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  speech = { speak: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal("Audio", MockAudio);
  vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
  vi.stubGlobal("speechSynthesis", speech);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("word pronunciation", () => {
  it("reuses preloaded Bing audio without the previous CDN", async () => {
    const { prepareWordAudio, speakWord, stopWordAudio } = await import("./speak");
    const audio = prepareWordAudio(url)!;
    expect(audio.src).toBe(url);
    speakWord("test", "uk", url);
    expect(audio.play).toHaveBeenCalledOnce();
    await Promise.resolve();
    expect(speech.speak).not.toHaveBeenCalled();
    stopWordAudio();
    expect(audio.pause).toHaveBeenCalled();
  });
  it("uses local speech once if missing or audio fails; ignores stale errors", async () => {
    const { prepareWordAudio, speakWord, stopWordAudio } = await import("./speak");
    speakWord("cold", "us");
    expect(speech.speak.mock.calls[0][0]).toMatchObject({ text: "cold", lang: "en-US" });
    const audio = prepareWordAudio(url)!;
    speakWord("warm", "uk", url);
    const fail = audio.onerror as () => void;
    fail(); fail();
    expect(speech.speak).toHaveBeenCalledTimes(2);
    speakWord("next", "us", url);
    stopWordAudio();
    fail();
    expect(speech.speak).toHaveBeenCalledTimes(2);
  });
  it("does not wait indefinitely for slow audio", async () => {
    const { prepareWordAudio, speakWord, stopWordAudio } = await import("./speak");
    const audio = prepareWordAudio(url)!;
    vi.mocked(audio.play).mockReturnValueOnce(new Promise(() => {}));
    speakWord("slow", "uk", url);
    await vi.advanceTimersByTimeAsync(2300);
    expect(speech.speak).toHaveBeenCalledTimes(1);
    stopWordAudio();
  });
});
