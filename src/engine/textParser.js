/**
 * Voice-synced Bengali & mixed script parser.
 * Supports:
 *  - Multi-line scripts (1–2+ minutes) split into timed cues
 *  - Inline highlight markers: *word* or *multi word phrase*
 *  - Weighted auto-duration fallback (accounts for line length & Bengali conjuncts)
 *  - Tap-to-Sync timestamp application with safe monotonicity
 */

export const DEFAULT_SCRIPT = `জীবনের সবচেয়ে বড় *পরিবর্তন* ঘটে তখনই
যখন আমরা *নীরবতা* শুনতে শিখি।
তাড়াহুড়োর এই শহরে মানুষ *থেমে যেতে* ভুলে গেছে
অথচ *ভালো ভাবনা* আসে শান্ত মন থেকেই।
প্রতিদিন মাত্র দশ মিনিট নিজেকে *সময় দাও*
দেখবে তোমার *দৃষ্টিভঙ্গি* বদলে যাচ্ছে।
ছোট ছোট *সৎ প্রচেষ্টা* একদিন তৈরি করে
এমন এক *গল্প* যা সবাই মনে রাখে।`;

/**
 * Tokenize a single line into words preserving `*highlight*` ranges.
 * Works cleanly for Bengali conjuncts and mixed English/numeric words.
 * @param {string} rawLine
 * @returns {Array<{ text: string, highlight: boolean, index: number }>}
 */
export function parseLineTokens(rawLine) {
  const cleaned = rawLine.trim();
  if (!cleaned) return [];

  /** @type {Array<{ text: string, highlight: boolean, index: number }>} */
  const tokens = [];
  const pattern = /\*([^*]+)\*/g;
  let lastIndex = 0;
  let match;
  let tokenIdx = 0;

  while ((match = pattern.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      const before = cleaned.slice(lastIndex, match.index);
      const words = before.split(/\s+/).filter(Boolean);
      for (const w of words) {
        tokens.push({ text: w, highlight: false, index: tokenIdx++ });
      }
    }
    const inner = match[1].trim();
    const hWords = inner.split(/\s+/).filter(Boolean);
    for (const w of hWords) {
      tokens.push({ text: w, highlight: true, index: tokenIdx++ });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < cleaned.length) {
    const rest = cleaned.slice(lastIndex);
    const words = rest.split(/\s+/).filter(Boolean);
    for (const w of words) {
      tokens.push({ text: w, highlight: false, index: tokenIdx++ });
    }
  }

  return tokens;
}

const STOP_WORDS = new Set([
  // Bengali common connectors / particles
  'এবং', 'ও', 'বা', 'আর', 'কিন্তু', 'তবে', 'তাই', 'যদি', 'তাহলে', 'কারণ',
  'এই', 'সেই', 'ওই', 'যে', 'যা', 'যারা', 'তারা', 'আমরা', 'তুমি', 'আপনি',
  'আমি', 'সে', 'তার', 'তোমার', 'আমার', 'আমাদের', 'তাদের', 'এক', 'একটি', 'একটা',
  'করে', 'করা', 'হয়', 'হয়ে', 'ছিল', 'হবে', 'হতে', 'থাকে', 'থেকে', 'জন্য',
  'সাথে', 'দিয়ে', 'নিয়ে', 'কাছে', 'মধ্যে', 'উপর', 'নিচে', 'কখনো', 'সবাই',
  'সব', 'কোনো', 'কিছু', 'শুধু', 'মাত্র', 'না', 'নেই', 'কি', 'কী', 'তো', 'ই',
  'এর', 'তে', 'কে', 'এ', 'ওর', 'যখন', 'তখন', 'অথচ', 'যেন', 'মতো', 'মত',
  // English stop words
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'it', 'this', 'that',
  'your', 'our', 'you', 'we', 'they', 'from', 'as', 'so', 'not',
]);

/**
 * Strip surrounding punctuation for stop-word / number checks.
 * @param {string} word
 */
function stripPunctuation(word) {
  return word.replace(/^[।,.;:?!'"“”‘’()[\]{}—-]+|[।,.;:?!'"“”‘’()[\]{}—-]+$/g, '');
}

/**
 * Check whether a word contains ASCII or Bengali digits or currency/percent markers.
 * @param {string} word
 */
function isNumericToken(word) {
  return /[0-9০-৯%$৳€£]/.test(word);
}

/**
 * Automatically detect high-impact emphasis words in a line when no manual
 * `*word*` markers are provided. Prioritizes numbers, then short punchy words,
 * falling back to the final meaningful word of the phrase.
 * @param {Array<{ text: string, highlight: boolean, index: number, autoHighlight?: boolean }>} tokens
 */
export function applyAutoKeywords(tokens) {
  if (!tokens.length) return tokens;
  // Respect manual *word* markers if the user already provided any
  if (tokens.some((t) => t.highlight)) {
    return tokens.map((t) => ({ ...t, autoHighlight: false }));
  }

  let markedCount = 0;
  const numericFlags = tokens.map((t) => isNumericToken(stripPunctuation(t.text)));
  if (numericFlags.some(Boolean)) {
    return tokens.map((t, i) => {
      if (numericFlags[i] && markedCount < 2) {
        markedCount++;
        return { ...t, highlight: true, autoHighlight: true };
      }
      return { ...t, autoHighlight: false };
    });
  }

  // Pick the last meaningful word first (strongest commercial cadence)
  let targetIdx = -1;
  for (let i = tokens.length - 1; i >= 0; i--) {
    const clean = stripPunctuation(tokens[i].text).toLowerCase();
    if (clean.length >= 2 && !STOP_WORDS.has(clean)) {
      targetIdx = i;
      break;
    }
  }

  // Also check if there is a short high-impact word (2-6 chars) earlier for longer phrases
  let secondaryIdx = -1;
  if (tokens.length >= 5) {
    for (let i = 0; i < tokens.length - 1; i++) {
      if (i === targetIdx) continue;
      const clean = stripPunctuation(tokens[i].text).toLowerCase();
      if (clean.length >= 3 && clean.length <= 6 && !STOP_WORDS.has(clean)) {
        secondaryIdx = i;
        break;
      }
    }
  }

  if (targetIdx === -1) {
    targetIdx = tokens.length - 1;
  }

  return tokens.map((t, i) => {
    const isHit = i === targetIdx || i === secondaryIdx;
    return isHit ? { ...t, highlight: true, autoHighlight: true } : { ...t, autoHighlight: false };
  });
}

/**
 * Check whether cue text contains any real letter or digit after trimming
 * Bengali/English punctuation (`।`, `.`, `,`, `!`, `?`, quotes, dashes, `*`) and whitespace.
 * Ensures standalone punctuation such as `।` never renders as a cue.
 * @param {string | null | undefined} text
 * @returns {boolean}
 */
export function isSpeakableCueText(text) {
  const stripped = String(text || '')
    .replace(/[\s।॥.,!?;:'"“”‘’`()*[\]{}—–\-_…/\\]+/g, '')
    .trim();
  if (!stripped) return false;
  return /[\p{L}\p{N}]/u.test(stripped);
}

/**
 * Parse a full multi-line script into raw untimed cue objects.
 * Timestamps stay `null` until explicitly assigned via SRT/JSON import,
 * per-line Tap-to-Sync, or an explicit Auto Split action.
 * @param {string} script
 * @param {boolean} [autoKeywords=true]
 * @returns {Array<{ id: string, rawText: string, plainText: string, hasManualHighlight: boolean, tokens: Array<{ text: string, highlight: boolean, index: number, autoHighlight?: boolean }>, start: number | null, end: number | null, synced: boolean }>}
 */
export function parseScriptLines(script, autoKeywords = true) {
  const lines = String(script || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => isSpeakableCueText(l));

  return lines.map((line, i) => {
    const rawTokens = parseLineTokens(line);
    const hasManualHighlight = rawTokens.some((t) => t.highlight);
    const tokens = autoKeywords && !hasManualHighlight
      ? applyAutoKeywords(rawTokens)
      : rawTokens.map((t) => ({ ...t, autoHighlight: false }));
    const plainText = tokens.map((t) => t.text).join(' ');
    return {
      id: `cue-${i}-${plainText.slice(0, 12)}`,
      rawText: line,
      plainText,
      hasManualHighlight,
      tokens,
      start: null,
      end: null,
      synced: false,
    };
  });
}

/**
 * Parse an SRT or VTT timestamp string (e.g. `00:01:05,250` or `01:05.25`) into seconds.
 * Returns `null` if invalid.
 * @param {string | number | null | undefined} value
 * @returns {number | null}
 */
export function parseTimestampToSeconds(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Numeric string e.g. "4.25"
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  // HH:MM:SS,mmm or HH:MM:SS.mmm or MM:SS,mmm
  const match = trimmed.match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/);
  if (!match) return null;
  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const msRaw = match[4] ? match[4].padEnd(3, '0') : '0';
  const ms = Number(msRaw);
  if ([hours, minutes, seconds, ms].some((n) => !Number.isFinite(n))) return null;
  return Number((hours * 3600 + minutes * 60 + seconds + ms / 1000).toFixed(3));
}

/**
 * Build a timed cue object from raw `{ id, start, end, text }`.
 * @param {{ id?: string | number, start: number, end: number, text: string }} entry
 * @param {number} index
 * @param {boolean} [autoKeywords=true]
 */
function buildTimedCue(entry, index, autoKeywords = true) {
  const rawText = String(entry.text || '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const rawTokens = parseLineTokens(rawText);
  const hasManualHighlight = rawTokens.some((t) => t.highlight);
  const tokens = autoKeywords && !hasManualHighlight
    ? applyAutoKeywords(rawTokens)
    : rawTokens.map((t) => ({ ...t, autoHighlight: false }));
  const plainText = tokens.map((t) => t.text).join(' ');
  const start = Number(entry.start.toFixed(3));
  const end = Number(entry.end.toFixed(3));
  return {
    id: entry.id !== undefined && entry.id !== null && String(entry.id).trim() !== ''
      ? String(entry.id)
      : `cue-${index + 1}`,
    rawText,
    plainText,
    hasManualHighlight,
    tokens,
    start,
    end,
    synced: true,
  };
}

/**
 * Parse SRT subtitle text into strictly timed cue objects.
 * Supports multi-line cues, UTF-8 BOM, comma or dot decimal separators.
 * @param {string} srtContent
 * @param {boolean} [autoKeywords=true]
 */
export function parseSrtCues(srtContent, autoKeywords = true) {
  const cleaned = String(srtContent || '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];

  const blocks = cleaned.split(/\r?\n\s*\r?\n/);
  const result = [];

  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;

    // Locate the timecode line (line 0 or line 1 if numeric index is present)
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const idCandidate = timeLineIdx > 0 ? lines[timeLineIdx - 1] : String(result.length + 1);
    const [rawStart, rawEnd] = lines[timeLineIdx].split('-->').map((s) => s.trim().split(/\s+/)[0]);
    const start = parseTimestampToSeconds(rawStart);
    const end = parseTimestampToSeconds(rawEnd);
    const text = lines.slice(timeLineIdx + 1).join(' ').trim();

    if (start === null || end === null || end <= start || !isSpeakableCueText(text)) continue;
    result.push(buildTimedCue({ id: idCandidate, start, end, text }, result.length, autoKeywords));
  }

  return result.sort((a, b) => a.start - b.start);
}

/**
 * Parse JSON timestamp array (`[{ id, start, end, text }]`) into strictly timed cues.
 * Also supports objects wrapped under `{ cues: [...] }`.
 * @param {string | Array<{ id?: string | number, start: number | string, end: number | string, text: string }>} jsonInput
 * @param {boolean} [autoKeywords=true]
 */
export function parseJsonCues(jsonInput, autoKeywords = true) {
  let parsed;
  if (typeof jsonInput === 'string') {
    const cleaned = jsonInput.replace(/^\uFEFF/, '').trim();
    if (!cleaned) return [];
    parsed = JSON.parse(cleaned);
  } else {
    parsed = jsonInput;
  }

  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.cues)
    ? parsed.cues
    : null;

  if (!list) {
    throw new Error('JSON অবশ্যই [{ id, start, end, text }] ফরম্যাটের অ্যারে হতে হবে।');
  }

  const result = [];
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!item || typeof item !== 'object') continue;
    const start = parseTimestampToSeconds(item.start);
    const end = parseTimestampToSeconds(item.end);
    const text = String(item.text ?? item.rawText ?? item.plainText ?? '').trim();
    if (start === null || end === null || end <= start || !isSpeakableCueText(text)) continue;
    result.push(buildTimedCue({ id: item.id ?? i + 1, start, end, text }, result.length, autoKeywords));
  }

  return result.sort((a, b) => a.start - b.start);
}

/**
 * Unified SRT/JSON importer used by the Script & Sync UI.
 * Automatically detects JSON vs SRT from filename extension or content shape.
 * @param {string} rawContent
 * @param {string} [filename='']
 * @param {boolean} [autoKeywords=true]
 * @returns {{ format: 'json' | 'srt', cues: ReturnType<typeof parseJsonCues> }}
 */
export function importTimedCues(rawContent, filename = '', autoKeywords = true) {
  const trimmed = String(rawContent || '').replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    throw new Error('ফাইল অথবা পেস্ট করা টাইমস্ট্যাম্প খালি।');
  }

  const looksJson =
    /\.json$/i.test(filename) || trimmed.startsWith('[') || trimmed.startsWith('{');

  if (looksJson) {
    const cues = parseJsonCues(trimmed, autoKeywords);
    if (!cues.length) {
      throw new Error('JSON-এ কোনো সঠিক টাইমড কিউ পাওয়া যায়নি। [{ id, start, end, text }] ব্যবহার করুন।');
    }
    return { format: 'json', cues };
  }

  const cues = parseSrtCues(trimmed, autoKeywords);
  if (!cues.length) {
    throw new Error('SRT-তে কোনো সঠিক টাইমকোড পাওয়া যায়নি (যেমন: 00:00:01,000 --> 00:00:03,000)।');
  }
  return { format: 'srt', cues };
}

/**
 * Estimate reading weight of a line (Bengali + Latin friendly).
 * Longer phrases and punctuation receive slightly longer pauses.
 * @param {string} plainText
 * @returns {number}
 */
function lineWeight(plainText) {
  const graphemeCount = Math.max(4, plainText.replace(/\s+/g, '').length);
  const pauseBonus = /[।.?!,;—]/.test(plainText) ? 4 : 0;
  return graphemeCount + pauseBonus;
}

/**
 * Explicitly distribute cue timestamps across a total duration in seconds.
 * Only called when the user explicitly triggers "Auto Split".
 * @param {ReturnType<typeof parseScriptLines>} cues
 * @param {number} totalDuration
 */
export function autoSplitCues(cues, totalDuration) {
  if (!cues.length) return [];
  const safeDuration = Math.max(cues.length * 1.4, totalDuration || cues.length * 3.0);
  const weights = cues.map((c) => lineWeight(c.plainText));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;

  let cursor = 0;
  return cues.map((cue, idx) => {
    const portion = (weights[idx] / totalWeight) * safeDuration;
    const start = Number(cursor.toFixed(3));
    const end = idx === cues.length - 1
      ? Number(safeDuration.toFixed(3))
      : Number((cursor + portion).toFixed(3));
    cursor += portion;
    return { ...cue, start, end, synced: true };
  });
}

/**
 * Estimate a comfortable reading duration for a script when no audio file is loaded.
 * @param {string} script
 * @returns {number}
 */
export function estimateScriptDuration(script) {
  const cues = parseScriptLines(script);
  if (!cues.length) return 6;
  const totalChars = cues.reduce((sum, c) => sum + c.plainText.length, 0);
  return Math.max(8, Math.min(240, Number((totalChars * 0.085 + cues.length * 0.85).toFixed(1))));
}

/**
 * Apply strictly per-line Tap-to-Sync start timestamps.
 * Never fabricates timestamps for untapped lines — untapped cues keep `start: null, end: null, synced: false`
 * so nothing is rendered until that specific line is tapped.
 * @param {ReturnType<typeof parseScriptLines>} cues
 * @param {Array<number | null | undefined>} tapTimes
 * @param {number} totalDuration
 * @param {boolean} [isRecording=false]
 */
export function applyTapTimestamps(cues, tapTimes, totalDuration, isRecording = false) {
  if (!cues.length) return [];
  if (!tapTimes || tapTimes.length === 0) {
    return cues.map((cue) => ({ ...cue, start: null, end: null, synced: false }));
  }

  return cues.map((cue, idx) => {
    const rawTap = idx < tapTimes.length ? tapTimes[idx] : null;
    if (typeof rawTap !== 'number' || !Number.isFinite(rawTap)) {
      return { ...cue, start: null, end: null, synced: false };
    }

    const start = Math.max(0, Number(rawTap.toFixed(3)));

    // Find next valid tapped timestamp after this line
    let nextTap = null;
    for (let j = idx + 1; j < Math.min(cues.length, tapTimes.length); j++) {
      if (typeof tapTimes[j] === 'number' && Number.isFinite(tapTimes[j])) {
        nextTap = tapTimes[j];
        break;
      }
    }

    let end;
    if (nextTap !== null) {
      end = Math.max(start + 0.05, Number(nextTap.toFixed(3)));
    } else if (isRecording) {
      // While actively tapping live, keep the just-tapped line visible until the next tap or audio end
      end = Number(Math.max(totalDuration || start + 6, start + 0.5).toFixed(3));
    } else {
      // After tapping finishes, let the last tapped line run cleanly to totalDuration (max 4s if trailing lines were skipped)
      const hasUntappedAfter = idx < cues.length - 1;
      const defaultTail = hasUntappedAfter ? start + 3.0 : Math.max(totalDuration || start + 2.5, start + 0.5);
      end = Number(Math.min(Math.max(totalDuration || defaultTail, start + 0.5), defaultTail).toFixed(3));
    }

    return { ...cue, start, end, synced: end > start };
  });
}

/**
 * Strictly resolve the active cue where `time >= cue.start && time < cue.end`.
 * Returns `{ cue: null, index: -1, ... }` when no cue matches or timestamps are missing.
 * @param {Array<{ id: string, rawText: string, plainText: string, tokens: any[], start: number | null, end: number | null, synced?: boolean }>} cues
 * @param {number} time
 */
export function findActiveCue(cues, time) {
  if (!cues || !cues.length || !Number.isFinite(time)) {
    return { cue: null, index: -1, localTime: 0, duration: 0, progress: 0 };
  }

  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (
      c &&
      typeof c.start === 'number' &&
      typeof c.end === 'number' &&
      Number.isFinite(c.start) &&
      Number.isFinite(c.end) &&
      c.end > c.start &&
      time >= c.start &&
      time < c.end
    ) {
      const duration = c.end - c.start;
      const localTime = time - c.start;
      return {
        cue: c,
        index: i,
        localTime,
        duration,
        progress: Math.min(1, localTime / duration),
      };
    }
  }

  // Strictly render nothing when before the first cue, inside a silence gap, past the last cue, or untimed
  return { cue: null, index: -1, localTime: 0, duration: 0, progress: 0 };
}

export const WORDS_PER_SCREEN_OPTIONS = [1, 2, 3, 4, 0];

/**
 * Split timed or untimed cues into smaller sequential word chunks (`1`, `2`, `3`, `4`, or `0` for full line).
 * When a parent cue already has valid `start`/`end`, sub-divides that exact range proportionally
 * by chunk reading weight with strictly monotonic, non-overlapping boundaries.
 * Untimed cues stay strictly `start: null, end: null, synced: false`.
 *
 * @param {Array<{ id: string, rawText: string, plainText: string, hasManualHighlight?: boolean, tokens: Array<{ text: string, highlight: boolean, index: number, autoHighlight?: boolean }>, start: number | null, end: number | null, synced?: boolean }>} cues
 * @param {number} [wordsPerScreen=0]
 * @param {boolean} [autoKeywords=true]
 */
export function chunkCuesByWords(cues, wordsPerScreen = 0, autoKeywords = true) {
  if (!cues || !cues.length) return [];
  const limit = Number(wordsPerScreen) || 0;
  if (limit <= 0) return cues;

  const result = [];

  for (let parentIdx = 0; parentIdx < cues.length; parentIdx++) {
    const parent = cues[parentIdx];
    const srcTokens = Array.isArray(parent.tokens) ? parent.tokens : [];
    if (!srcTokens.length || !isSpeakableCueText(parent.plainText)) continue;

    // Attach standalone punctuation tokens (e.g., space-separated "।") to adjacent words so they never form a solo cue
    const mergedTokens = [];
    for (const tok of srcTokens) {
      if (!isSpeakableCueText(tok.text)) {
        if (mergedTokens.length > 0) {
          const prev = mergedTokens[mergedTokens.length - 1];
          mergedTokens[mergedTokens.length - 1] = {
            ...prev,
            text: `${prev.text}${tok.text}`,
          };
        }
      } else {
        mergedTokens.push(tok);
      }
    }
    if (!mergedTokens.length) continue;

    if (mergedTokens.length <= limit) {
      result.push({
        ...parent,
        tokens: mergedTokens,
        plainText: mergedTokens.map((t) => t.text).join(' '),
        parentId: parent.id,
        parentIndex: parentIdx,
        subIndex: 0,
        subCount: 1,
      });
      continue;
    }

    const groups = [];
    for (let i = 0; i < mergedTokens.length; i += limit) {
      groups.push(mergedTokens.slice(i, i + limit));
    }

    const hasValidRange =
      typeof parent.start === 'number' &&
      typeof parent.end === 'number' &&
      Number.isFinite(parent.start) &&
      Number.isFinite(parent.end) &&
      parent.end > parent.start;

    const prepared = groups.map((group) => {
      const normalized = group.map((t, idx) => ({
        text: t.text,
        highlight: Boolean(t.highlight && !t.autoHighlight),
        index: idx,
        autoHighlight: false,
      }));
      const hasManual = normalized.some((t) => t.highlight);
      const finalTokens =
        autoKeywords && !hasManual
          ? applyAutoKeywords(normalized)
          : normalized;
      const plainText = finalTokens.map((t) => t.text).join(' ');
      const rawText = finalTokens
        .map((t) => (t.highlight && hasManual ? `*${t.text}*` : t.text))
        .join(' ');
      return {
        tokens: finalTokens,
        plainText,
        rawText,
        hasManualHighlight: hasManual,
        weight: lineWeight(plainText),
      };
    });

    const totalWeight = prepared.reduce((sum, item) => sum + item.weight, 0) || 1;
    let cursor = hasValidRange ? parent.start : 0;
    const totalRange = hasValidRange ? parent.end - parent.start : 0;

    prepared.forEach((item, subIdx) => {
      let start = null;
      let end = null;
      let synced = false;

      if (hasValidRange) {
        const portion = (item.weight / totalWeight) * totalRange;
        start = Number(cursor.toFixed(3));
        const rawEnd =
          subIdx === prepared.length - 1
            ? parent.end
            : Math.min(parent.end, cursor + portion);
        end = Number(Math.max(start + 0.04, rawEnd).toFixed(3));
        if (subIdx < prepared.length - 1 && end >= parent.end) {
          end = Number(parent.end.toFixed(3));
        }
        cursor = end;
        synced = end > start;
      }

      result.push({
        id: `${parent.id}::c${subIdx}`,
        parentId: parent.id,
        parentIndex: parentIdx,
        subIndex: subIdx,
        subCount: prepared.length,
        rawText: item.rawText,
        plainText: item.plainText,
        hasManualHighlight: item.hasManualHighlight,
        tokens: item.tokens,
        start,
        end,
        synced,
      });
    });
  }

  return result;
}

/**
 * Apply manual per-chunk start offsets (from -0.2s / +0.2s nudge buttons)
 * while guaranteeing strict non-overlapping monotonic cue boundaries.
 *
 * @param {Array<{ id: string, rawText: string, plainText: string, tokens: any[], start: number | null, end: number | null, synced?: boolean, parentIndex?: number, subIndex?: number, subCount?: number }>} cues
 * @param {Record<string, number>} [chunkOffsets={}]
 * @param {number} [totalDuration=0]
 */
export function applyChunkOffsets(cues, chunkOffsets = {}, totalDuration = 0) {
  if (!cues || !cues.length) return [];
  const hasOffsets = chunkOffsets && Object.keys(chunkOffsets).length > 0;
  if (!hasOffsets) return cues;

  const cloned = cues.map((c) => ({ ...c }));
  const minDur = 0.14;

  for (let i = 0; i < cloned.length; i++) {
    const c = cloned[i];
    const delta = chunkOffsets[c.id];
    if (
      !delta ||
      typeof c.start !== 'number' ||
      typeof c.end !== 'number' ||
      !Number.isFinite(c.start) ||
      !Number.isFinite(c.end)
    ) {
      continue;
    }

    const prev = i > 0 ? cloned[i - 1] : null;
    const prevTimed =
      prev &&
      typeof prev.start === 'number' &&
      typeof prev.end === 'number' &&
      Number.isFinite(prev.start) &&
      Number.isFinite(prev.end);
    const wasContiguous = prevTimed && Math.abs(prev.end - c.start) < 0.05;

    const minStart = prevTimed ? prev.start + minDur : 0;
    const maxStart = Math.max(minStart, c.end - minDur);
    const nextStart = Number(Math.max(minStart, Math.min(maxStart, c.start + delta)).toFixed(3));

    const actualShift = nextStart - c.start;
    c.start = nextStart;

    if (wasContiguous && prev) {
      prev.end = nextStart;
      prev.synced = prev.end > prev.start;
    } else if (prevTimed && prev && prev.end > nextStart) {
      prev.end = nextStart;
      prev.synced = prev.end > prev.start;
    }

    // If this is the last timed cue and totalDuration is known, keep end bounded cleanly
    if (totalDuration > 0 && c.end > totalDuration + 0.05 && actualShift > 0) {
      c.end = Number(Math.max(c.start + minDur, totalDuration).toFixed(3));
    }
    c.synced = c.end > c.start;
  }

  return cloned;
}

/**
 * Format seconds as mm:ss.d or mm:ss (returns "--:--" when timestamp is unset).
 * @param {number | null | undefined} seconds
 * @param {boolean} [showTenths=false]
 */
export function formatTimecode(seconds, showTenths = false) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) {
    return showTenths ? '--:--.-' : '--:--';
  }
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (!showTenths) return `${mm}:${ss}`;
  const tenths = Math.floor((s - Math.floor(s)) * 10);
  return `${mm}:${ss}.${tenths}`;
}
