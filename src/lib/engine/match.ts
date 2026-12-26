/** Small deterministic matching helpers shared by all rule-based checkers. */

const MAX_SNIPPET = 120;
// "do not share", "never ever send", "kisi ko mat batao", "nahi mangta"
const NEGATION_BEFORE =
  /\b(?:do\s+not|don'?t|dont|never|not|no\s+need\s+to|won'?t|will\s+not|mat|nahi|nahin|kabhi|na)\s+(?:\w+\s+)?$/i;
// "share mat karo", "bhejo mat"
const NEGATION_AFTER = /^\s+(?:mat|na|nahi|nahin)\b/i;

export interface Hit {
  text: string;
  index: number;
}

const clip = (s: string) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > MAX_SNIPPET ? `${t.slice(0, MAX_SNIPPET - 1)}…` : t;
};

const global = (re: RegExp) => (re.global ? re : new RegExp(re.source, re.flags + "g"));

export function find(text: string, re: RegExp, negationAware = false): Hit[] {
  const hits: Hit[] = [];
  for (const m of text.matchAll(global(re))) {
    const idx = m.index ?? 0;
    if (negationAware && NEGATION_BEFORE.test(text.slice(Math.max(0, idx - 25), idx))) continue;
    if (negationAware && NEGATION_AFTER.test(text.slice(idx + m[0].length, idx + m[0].length + 20))) continue;
    hits.push({ text: m[0], index: idx });
  }
  return hits;
}

/** Matches any of the regexes; returns clipped snippets. */
export function anyOf(text: string, res: RegExp[], negationAware = false): string[] {
  return tidy(res.flatMap((re) => find(text, re, negationAware)).map((h) => clip(h.text)));
}

/**
 * Finds `a` with `b` within `window` characters on either side.
 * Negation awareness applies to `a` (usually the verb).
 */
export function near(text: string, a: RegExp, b: RegExp, window = 50, negationAware = false): string[] {
  const out: string[] = [];
  for (const hit of find(text, a, negationAware)) {
    const start = Math.max(0, hit.index - window);
    const end = Math.min(text.length, hit.index + hit.text.length + window);
    const region = text.slice(start, end);
    const bHits = find(region, b);
    if (bHits.length === 0) continue;
    // Closest `b` to the anchor gives the tightest, most readable evidence snippet.
    const dist = (h: Hit) => Math.abs(start + h.index - hit.index);
    const bh = bHits.reduce((best, h) => (dist(h) < dist(best) ? h : best));
    const s = Math.min(hit.index, start + bh.index);
    const e = Math.max(hit.index + hit.text.length, start + bh.index + bh.text.length);
    out.push(clip(text.slice(s, e)));
  }
  return tidy(out);
}

export function dedupe(xs: string[]): string[] {
  return [...new Set(xs)];
}

/** Drops snippets that merely contain a shorter snippet, keeps at most 3 for readability. */
function tidy(xs: string[]): string[] {
  const u = dedupe(xs);
  const lower = u.map((s) => s.toLowerCase());
  return u.filter((_, i) => !lower.some((t, j) => j !== i && lower[i].includes(t))).slice(0, 3);
}
