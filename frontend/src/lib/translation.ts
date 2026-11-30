import { translate } from "@/lib/api";
import { protectText } from "@/lib/protectText";

/** Per-results-session cache: only protected text and successful translations.
 * Abort the whole session on consent withdrawal/unmount. No disk persistence. */
export class TranslationSession {
  private cache = new Map<string, string>();
  private pending = new Map<string, Promise<string>>();
  private tail: Promise<unknown> = Promise.resolve();
  private controller = new AbortController();
  private unavailable = false;

  dispose() { this.controller.abort(); this.cache.clear(); this.pending.clear(); }

  async hindi(text: string, values: string[]): Promise<string> {
    const protectedText = protectText(text, values);
    const key = protectedText.text;
    if (this.controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
    if (this.cache.has(key)) return protectedText.restore(this.cache.get(key)!);
    let promise = this.pending.get(key);
    if (!promise) {
      // Sequential queue limits API load and can be cancelled before sending.
      promise = this.tail.catch(() => {}).then(async () => {
        if (this.controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
        if (this.unavailable) throw new Error("Translation unavailable for this session");
        const response = await translate({ text: key, target_language: "hi" }, this.controller.signal);
        if (/\[mock-/i.test(response.translated_text)) { this.unavailable = true; throw new Error("mock-translation"); }
        protectedText.restore(response.translated_text); // validate before caching
        if (this.cache.size >= 150) this.cache.delete(this.cache.keys().next().value!);
        this.cache.set(key, response.translated_text);
        return response.translated_text;
      }).finally(() => { this.pending.delete(key); });
      this.pending.set(key, promise);
      this.tail = promise;
    }
    return protectedText.restore(await promise);
  }
}