import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getStoredLanguage, setStoredLanguage, translateText, translateWeather } from './translate';

const I18nContext = createContext(null);

export const I18N_EVENT = 'tomatocare:languagechange';

const TEXT_ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'alt'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'INPUT', 'TEXTAREA', 'CODE', 'PRE']);

// These registries survive remounts so a language switch can repaint every
// node that has ever been translated, including nodes React left untouched.
const textOriginals = new WeakMap();
const attributeOriginals = new WeakMap();
const knownTextNodes = new Set();
const knownElements = new Set();

function shouldSkip(element) {
  let current = element;
  while (current && current !== document.body) {
    if (current.nodeType !== 1) return true;
    if (SKIP_TAGS.has(current.tagName)) return true;
    if (current.hasAttribute?.('data-i18n-skip')) return true;
    current = current.parentElement;
  }
  return false;
}

/**
 * A node can be reused by React for a different value (for example a loading
 * label becoming a count). Keeping only the first string would repaint the old
 * translation forever, so each entry records both the source text and the last
 * translation this module wrote. A value that differs from `applied` came from
 * the application and becomes the new source text.
 */
function translateTextNode(node, language) {
  if (!node || node.nodeType !== 3 || typeof node.nodeValue !== 'string') return;
  const parent = node.parentElement;
  if (!parent || shouldSkip(parent)) return;

  const current = node.nodeValue;
  let record = textOriginals.get(node);
  if (!record) {
    record = { original: current, applied: current };
    textOriginals.set(node, record);
  } else if (current !== record.applied) {
    record.original = current;
    record.applied = current;
  }

  if (!record.original?.trim()) return;

  knownTextNodes.add(node);
  const target = translateWeather(translateText(record.original, language), language);
  // Record the target before writing so the MutationObserver recognizes it as
  // our own change instead of a fresh application value.
  record.applied = target;
  if (current !== target) node.nodeValue = target;
}

function translateElement(element, language) {
  if (!element || element.nodeType !== 1 || shouldSkip(element)) return;
  knownElements.add(element);

  let stored = attributeOriginals.get(element);
  if (!stored) {
    stored = new Map();
    attributeOriginals.set(element, stored);
  }

  TEXT_ATTRIBUTES.forEach((name) => {
    if (!element.hasAttribute(name)) return;
    const current = element.getAttribute(name);
    let record = stored.get(name);
    if (!record) {
      record = { original: current, applied: current };
      stored.set(name, record);
    } else if (current !== record.applied) {
      record.original = current;
      record.applied = current;
    }

    if (!record.original?.trim()) return;
    const target = translateText(record.original, language);
    record.applied = target;
    if (current !== target) element.setAttribute(name, target);
  });
}

function walk(root, language) {
  if (!root) return;
  if (root.nodeType === 3) {
    translateTextNode(root, language);
    return;
  }
  if (root.nodeType !== 1) return;
  translateElement(root, language);
  const children = Array.from(root.childNodes || []);
  children.forEach((child) => {
    if (child.nodeType === 3) translateTextNode(child, language);
    else if (child.nodeType === 1) walk(child, language);
  });
}

/** Repaint every known node. Called whenever the selected language changes. */
function repaint(language) {
  knownElements.forEach((element) => {
    if (element.isConnected) translateElement(element, language);
  });
  knownTextNodes.forEach((node) => {
    if (node.parentElement?.isConnected) translateTextNode(node, language);
  });
}

function AutoTranslate({ language }) {
  useEffect(() => {
    if (typeof MutationObserver === 'undefined' || !document.body) return undefined;

    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        if (record.type === 'characterData') {
          translateTextNode(record.target, language);
        }
        if (record.type === 'childList') {
          record.addedNodes.forEach((node) => walk(node, language));
        }
        if (record.type === 'attributes' && record.target?.nodeType === 1) {
          translateElement(record.target, language);
        }
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: TEXT_ATTRIBUTES,
    });

    walk(document.body, language);
    repaint(language);

    return () => observer.disconnect();
  }, [language]);

  return null;
}

export function I18nProvider({ children }) {
  const [language, setLanguage] = useState(() => getStoredLanguage());

  const changeLanguage = useCallback((next) => {
    const code = next === 'kn' ? 'kn' : 'en';
    setStoredLanguage(code);
    setLanguage(code);
    if (typeof document !== 'undefined') document.documentElement.lang = code;
    window.dispatchEvent(new CustomEvent(I18N_EVENT, { detail: { language: code } }));
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = language;
  }, [language]);

  const t = useCallback((text) => translateText(text, language), [language]);

  const value = useMemo(
    () => ({
      language,
      isKannada: language === 'kn',
      setLanguage: changeLanguage,
      t,
    }),
    [language, changeLanguage, t],
  );

  return (
    <I18nContext.Provider value={value}>
      <AutoTranslate language={language} />
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider');
  return context;
}
