import { SupportedLanguage } from '../types';

const HANGUL_REGEX = /[\uAC00-\uD7A3\u3131-\u318E]/;
const EXCLUDED_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'INPUT',
  'SELECT',
  'CODE',
  'PRE',
]);
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const;
type TranslatableAttr = (typeof TRANSLATABLE_ATTRS)[number];

const STORAGE_KEY_PREFIX = 'moalog_ui_i18n_v1_';

// Language -> (Korean source text -> translated text)
const memoryDictionaries = new Map<string, Map<string, string>>();

// React-safe node tracking (never adds/removes DOM elements, only updates nodeValue / attrs)
const originalTextMap = new WeakMap<Text, string>();
const lastAppliedTextMap = new WeakMap<Text, string>();
const trackedTextNodes = new Set<Text>();

const originalAttrMap = new WeakMap<Element, Partial<Record<TranslatableAttr, string>>>();
const lastAppliedAttrMap = new WeakMap<Element, Partial<Record<TranslatableAttr, string>>>();
const trackedAttrElements = new Set<Element>();

const pendingTexts = new Set<string>();
const inFlightKeys = new Set<string>();

let activeLanguage: SupportedLanguage = 'ko';
let activeVersion = 0;
let observer: MutationObserver | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let rescanTimer: ReturnType<typeof setTimeout> | null = null;
let isMutatingDom = false;

function getDictForLang(lang: string): Map<string, string> {
  let dict = memoryDictionaries.get(lang);
  if (dict) return dict;

  dict = new Map<string, string>();
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${lang}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v.trim()) {
            dict.set(k, v);
          }
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }

  memoryDictionaries.set(lang, dict);
  return dict;
}

function saveDictForLang(lang: string, dict: Map<string, string>) {
  try {
    const entries: Record<string, string> = {};
    // Keep cache bounded cleanly (most recent ~1500 UI strings)
    const keys = Array.from(dict.keys());
    const sliceStart = Math.max(0, keys.length - 1500);
    for (let i = sliceStart; i < keys.length; i++) {
      const k = keys[i];
      const v = dict.get(k);
      if (v) entries[k] = v;
    }
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${lang}`, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

function isElementExcluded(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (EXCLUDED_TAGS.has(cur.tagName)) return true;
    if (
      cur.classList?.contains('notranslate') ||
      cur.getAttribute?.('translate') === 'no'
    ) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function isAttrElementExcluded(el: Element): boolean {
  // INPUT / TEXTAREA placeholders & aria-labels SHOULD be translated unless marked notranslate
  let cur: Element | null = el;
  while (cur) {
    if (
      cur.tagName === 'SCRIPT' ||
      cur.tagName === 'STYLE' ||
      cur.tagName === 'NOSCRIPT' ||
      cur.classList?.contains('notranslate') ||
      cur.getAttribute?.('translate') === 'no'
    ) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function splitWhitespace(raw: string): { leading: string; trimmed: string; trailing: string } {
  const match = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match) return { leading: '', trimmed: raw.trim(), trailing: '' };
  return { leading: match[1], trimmed: match[2], trailing: match[3] };
}

function applyTextNode(node: Text, lang: string, dict: Map<string, string>) {
  if (!node.isConnected || isElementExcluded(node.parentElement)) return;

  const currentVal = node.nodeValue ?? '';
  const lastApplied = lastAppliedTextMap.get(node);

  // Determine the true Korean source string for this Text node
  let sourceVal: string;
  if (lastApplied !== undefined && currentVal === lastApplied) {
    sourceVal = originalTextMap.get(node) ?? currentVal;
  } else {
    // React initialized or updated this text node
    if (!HANGUL_REGEX.test(currentVal)) {
      originalTextMap.delete(node);
      lastAppliedTextMap.delete(node);
      return;
    }
    sourceVal = currentVal;
    originalTextMap.set(node, sourceVal);
    trackedTextNodes.add(node);
  }

  const { leading, trimmed, trailing } = splitWhitespace(sourceVal);
  if (!trimmed || !HANGUL_REGEX.test(trimmed)) return;

  const translated = dict.get(trimmed);
  if (translated) {
    const nextVal = `${leading}${translated}${trailing}`;
    if (node.nodeValue !== nextVal) {
      isMutatingDom = true;
      node.nodeValue = nextVal;
      lastAppliedTextMap.set(node, nextVal);
      isMutatingDom = false;
    } else {
      lastAppliedTextMap.set(node, nextVal);
    }
  } else {
    const flightKey = `${lang}::${trimmed}`;
    if (!inFlightKeys.has(flightKey)) {
      pendingTexts.add(trimmed);
    }
  }
}

function applyElementAttributes(el: Element, lang: string, dict: Map<string, string>) {
  if (!el.isConnected || isAttrElementExcluded(el)) return;

  for (const attr of TRANSLATABLE_ATTRS) {
    const currentAttr = el.getAttribute(attr);
    if (!currentAttr) continue;

    const origRecord = originalAttrMap.get(el) || {};
    const lastRecord = lastAppliedAttrMap.get(el) || {};
    const lastApplied = lastRecord[attr];

    let sourceAttr: string;
    if (lastApplied !== undefined && currentAttr === lastApplied) {
      sourceAttr = origRecord[attr] ?? currentAttr;
    } else {
      if (!HANGUL_REGEX.test(currentAttr)) {
        delete origRecord[attr];
        delete lastRecord[attr];
        continue;
      }
      sourceAttr = currentAttr;
      origRecord[attr] = sourceAttr;
      originalAttrMap.set(el, origRecord);
      lastAppliedAttrMap.set(el, lastRecord);
      trackedAttrElements.add(el);
    }

    const { leading, trimmed, trailing } = splitWhitespace(sourceAttr);
    if (!trimmed || !HANGUL_REGEX.test(trimmed)) continue;

    const translated = dict.get(trimmed);
    if (translated) {
      const nextVal = `${leading}${translated}${trailing}`;
      if (el.getAttribute(attr) !== nextVal) {
        isMutatingDom = true;
        el.setAttribute(attr, nextVal);
        lastRecord[attr] = nextVal;
        lastAppliedAttrMap.set(el, lastRecord);
        isMutatingDom = false;
      } else {
        lastRecord[attr] = nextVal;
        lastAppliedAttrMap.set(el, lastRecord);
      }
    } else {
      const flightKey = `${lang}::${trimmed}`;
      if (!inFlightKeys.has(flightKey)) {
        pendingTexts.add(trimmed);
      }
    }
  }
}

function scanSubtree(root: Node, lang: string, dict: Map<string, string>) {
  if (lang === 'ko') return;

  if (root.nodeType === Node.TEXT_NODE) {
    applyTextNode(root as Text, lang, dict);
    return;
  }

  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) {
    return;
  }

  if (root.nodeType === Node.ELEMENT_NODE) {
    applyElementAttributes(root as Element, lang, dict);
    if (isElementExcluded(root as Element)) return;
  }

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );

  let current: Node | null = walker.currentNode;
  while (current) {
    if (current.nodeType === Node.TEXT_NODE) {
      applyTextNode(current as Text, lang, dict);
    } else if (current.nodeType === Node.ELEMENT_NODE) {
      applyElementAttributes(current as Element, lang, dict);
    }
    current = walker.nextNode();
  }
}

function restoreKoreanDom() {
  isMutatingDom = true;
  try {
    for (const node of Array.from(trackedTextNodes)) {
      if (!node.isConnected) {
        trackedTextNodes.delete(node);
        continue;
      }
      const orig = originalTextMap.get(node);
      const last = lastAppliedTextMap.get(node);
      if (orig !== undefined && last !== undefined && node.nodeValue === last) {
        node.nodeValue = orig;
      }
      lastAppliedTextMap.delete(node);
    }

    for (const el of Array.from(trackedAttrElements)) {
      if (!el.isConnected) {
        trackedAttrElements.delete(el);
        continue;
      }
      const origRecord = originalAttrMap.get(el);
      const lastRecord = lastAppliedAttrMap.get(el);
      if (origRecord && lastRecord) {
        for (const attr of TRANSLATABLE_ATTRS) {
          const orig = origRecord[attr];
          const last = lastRecord[attr];
          if (orig !== undefined && last !== undefined && el.getAttribute(attr) === last) {
            el.setAttribute(attr, orig);
          }
          delete lastRecord[attr];
        }
      }
    }
  } finally {
    isMutatingDom = false;
  }
}

async function flushPendingTranslations(lang: string, version: number) {
  if (lang === 'ko' || version !== activeVersion) return;

  const batchList = Array.from(pendingTexts);
  pendingTexts.clear();
  if (batchList.length === 0) return;

  const CHUNK_SIZE = 45;
  const chunks: string[][] = [];
  for (let i = 0; i < batchList.length; i += CHUNK_SIZE) {
    const chunk = batchList.slice(i, i + CHUNK_SIZE);
    chunk.forEach((t) => inFlightKeys.add(`${lang}::${t}`));
    chunks.push(chunk);
  }

  const dict = getDictForLang(lang);

  // Process up to 2 chunks concurrently so first load feels fast without flooding server
  for (let i = 0; i < chunks.length; i += 2) {
    const pair = chunks.slice(i, i + 2);
    await Promise.all(
      pair.map(async (chunk) => {
        try {
          const res = await fetch('/api/translate-ui', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetLang: lang, texts: chunk }),
          });
          if (!res.ok) return;
          const json = await res.json();
          const map = json?.translations;
          if (map && typeof map === 'object') {
            for (const [src, dst] of Object.entries(map)) {
              if (typeof dst === 'string' && dst.trim()) {
                dict.set(src, dst.trim());
              }
            }
            saveDictForLang(lang, dict);
          }
        } catch {
          // Ignore transient network errors
        } finally {
          chunk.forEach((t) => inFlightKeys.delete(`${lang}::${t}`));
        }
      })
    );

    if (version === activeVersion && activeLanguage === lang && document.body) {
      scanSubtree(document.body, lang, dict);
    }
  }
}

function scheduleFlush(lang: string, version: number) {
  if (lang === 'ko' || pendingTexts.size === 0) return;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushPendingTranslations(lang, version);
  }, 60);
}

function scheduleRescan() {
  if (activeLanguage === 'ko' || !document.body) return;
  if (rescanTimer) return;
  const lang = activeLanguage;
  const version = activeVersion;
  rescanTimer = setTimeout(() => {
    rescanTimer = null;
    if (lang !== activeLanguage || version !== activeVersion || !document.body) return;
    const dict = getDictForLang(lang);
    scanSubtree(document.body, lang, dict);
    scheduleFlush(lang, version);
  }, 35);
}

function ensureObserverAttached() {
  if (observer || typeof window === 'undefined' || !document.body) return;

  observer = new MutationObserver((mutations) => {
    if (isMutatingDom || activeLanguage === 'ko') return;

    const lang = activeLanguage;
    const dict = getDictForLang(lang);
    let sawRelevantMutation = false;

    for (const m of mutations) {
      if (m.type === 'characterData') {
        if (m.target.nodeType === Node.TEXT_NODE) {
          applyTextNode(m.target as Text, lang, dict);
          sawRelevantMutation = true;
        }
      } else if (m.type === 'attributes') {
        if (m.target.nodeType === Node.ELEMENT_NODE) {
          applyElementAttributes(m.target as Element, lang, dict);
          sawRelevantMutation = true;
        }
      } else if (m.type === 'childList') {
        for (let i = 0; i < m.addedNodes.length; i++) {
          scanSubtree(m.addedNodes[i], lang, dict);
          sawRelevantMutation = true;
        }
      }
    }

    if (sawRelevantMutation) {
      scheduleFlush(lang, activeVersion);
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['placeholder', 'title', 'aria-label'],
  });
}

function disconnectObserver() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
}

export function syncAutoTranslator(language: SupportedLanguage = 'ko') {
  if (typeof document === 'undefined' || !document.body) return;

  const nextLang = (language || 'ko') as SupportedLanguage;
  activeVersion += 1;
  activeLanguage = nextLang;
  pendingTexts.clear();

  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (rescanTimer) {
    clearTimeout(rescanTimer);
    rescanTimer = null;
  }

  document.documentElement.lang = nextLang;

  if (nextLang === 'ko') {
    disconnectObserver();
    restoreKoreanDom();
    return;
  }

  const dict = getDictForLang(nextLang);
  ensureObserverAttached();
  scanSubtree(document.body, nextLang, dict);
  scheduleFlush(nextLang, activeVersion);
  // Second pass shortly after React finishes any nested mount effects
  scheduleRescan();
}

export function teardownAutoTranslator() {
  activeVersion += 1;
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (rescanTimer) {
    clearTimeout(rescanTimer);
    rescanTimer = null;
  }
  disconnectObserver();
}
