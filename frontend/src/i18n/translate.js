/**
 * Shared language utilities for TomatoCare AI.
 *
 * The backend always stores the canonical English class names so predictions,
 * filters and statistics remain stable. This module only changes what the
 * farmer sees. It never changes a model label, confidence or stored record.
 */

import { DISEASES_KN } from './diseases.kn';
import { STRINGS_KN } from './strings.kn';

export const LANGUAGE_KEY = 'tomatocare.language';

export const LANGUAGES = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'kn', label: 'ಕನ್ನಡ', short: 'KN' },
];

/** Strings added during the TomatoCare AI branding/voice work. */
const EXTRA_KN = {
  'About TomatoCare AI': 'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐ ಬಗ್ಗೆ',
  'TomatoCare AI member': 'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐ ಸದಸ್ಯ',
  'TomatoCare AI is a student project that brings machine learning to everyday farming. It helps you notice possible leaf diseases early, understand what to look for, and choose a sensible next step for your crop.': 'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐ ದಿನನಿತ್ಯದ ಕೃಷಿಗೆ ಯಂತ್ರ ಕಲಿಕೆಯನ್ನು ತರುವ ವಿದ್ಯಾರ್ಥಿ ಯೋಜನೆ. ಇದು ಎಲೆಯ ರೋಗಗಳನ್ನು ಮುಂಚೆಯೇ ಗಮನಿಸಲು, ಏನು ನೋಡಬೇಕೆಂದು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಲು ಮತ್ತು ಬೆಳೆಗೆ ಸೂಕ್ತ ಮುಂದಿನ ಹೆಜ್ಜೆಯನ್ನು ಆಯ್ಕೆಮಾಡಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ.',
  'TomatoCare AI home': 'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐ ಮುಖಪುಟ',
  'TomatoCare AI. Built for farmers and agriculture students.': 'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐ. ರೈತರು ಮತ್ತು ಕೃಷಿ ವಿದ್ಯಾರ್ಥಿಗಳಿಗಾಗಿ ನಿರ್ಮಿಸಲಾಗಿದೆ.',
  'Welcome to TomatoCare AI': 'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐಗೆ ಸ್ವಾಗತ',
  'TomatoCare AI helps you spot common tomato leaf diseases early from a clear photo and understand what to do next.':
    'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐ ಸ್ಪಷ್ಟ ಫೋಟೊದಿಂದ ಟೊಮ್ಯಾಟೊ ಎಲೆಯ ಸಾಮಾನ್ಯ ರೋಗಗಳನ್ನು ಮುಂಚೆಯೇ ಗುರುತಿಸಲು ಮತ್ತು ಮುಂದೆ ಏನು ಮಾಡಬೇಕೆಂದು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ.',
  Language: 'ಭಾಷೆ',
  'TomatoCare AI': 'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐ',
  'Welcome, farmer!': 'ಸ್ವಾಗತ, ರೈತರೇ!',
  'Tomato Diseases': 'ಟೊಮ್ಯಾಟೊ ರೋಗಗಳು',
  'About Us': 'ನಮ್ಮ ಬಗ್ಗೆ',
  'AI voice explanation': 'ಎಐ ಧ್ವನಿ ವಿವರಣೆ',
  'Play explanation': 'ವಿವರಣೆ ಕೇಳಿ',
  'Stop voice': 'ಧ್ವನಿ ನಿಲ್ಲಿಸಿ',
  Replay: 'ಮತ್ತೆ ಕೇಳಿ',
  'Voice explanation': 'ಧ್ವನಿ ವಿವರಣೆ',
  'Playing your result': 'ನಿಮ್ಮ ಫಲಿತಾಂಶವನ್ನು ಓದಲಾಗುತ್ತಿದೆ',
  'Speech is not supported in this browser.': 'ಈ ಬ್ರೌಸರ್ ಧ್ವನಿ ಸೌಲಭ್ಯವನ್ನು ಬೆಂಬಲಿಸುವುದಿಲ್ಲ.',
  'A Kannada voice may not be installed on this device. The closest available voice will be used.':
    'ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇಲ್ಲದಿರಬಹುದು. ಹತ್ತಿರದ ಧ್ವನಿಯನ್ನು ಬಳಸಲಾಗುತ್ತದೆ.',
  'Your browser will ask for microphone-independent speech playback permission only if needed.':
    'ಅಗತ್ಯವಿದ್ದರೆ ಮಾತ್ರ ಬ್ರೌಸರ್ ಧ್ವನಿ ಪ್ಲೇಬ್ಯಾಕ್ ಅನುಮತಿಯನ್ನು ಕೇಳುತ್ತದೆ.',
  'Farmers first': 'ರೈತರು ಮೊದಲು',
  'Real AI only': 'ನಿಜವಾದ ಎಐ ಮಾತ್ರ',
  'Two languages': 'ಎರಡು ಭಾಷೆಗಳು',
  'Our mission': 'ನಮ್ಮ ಉದ್ದೇಶ',
  'What TomatoCare AI does': 'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐ ಏನು ಮಾಡುತ್ತದೆ',
  'Built for the field': 'ಹೊಲಕ್ಕಾಗಿ ನಿರ್ಮಿಸಲಾಗಿದೆ',
  'Ready for tomorrow': 'ನಾಳೆಗಾಗಿ ಸಿದ್ಧ',
  'Honest by design': 'ಪ್ರಾಮಾಣಿಕತೆಯಿಂದ ವಿನ್ಯಾಸಗೊಳಿಸಲಾಗಿದೆ',
  'How we built it': 'ಅದನ್ನು ಹೇಗೆ ನಿರ್ಮಿಸಿದ್ದೇವೆ',
  'Frequently asked questions': 'ಪದೇ ಪದೇ ಕೇಳಲಾಗುವ ಪ್ರಶ್ನೆಗಳು',
  'Common questions': 'ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳು',
  'Project information': 'ಯೋಜನೆಯ ಮಾಹಿತಿ',
  'Teacher guidance': 'ಶಿಕ್ಷಕರ ಮಾರ್ಗದರ್ಶನ',
  'Ask a local agriculture expert before using any chemical.':
    'ಯಾವುದೇ ರাসಾಯನ ಬಳಸುವ ಮೊದಲು ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರನ್ನು ಕೇಳಿ.',
};

const TRANSLATIONS = { ...STRINGS_KN, ...EXTRA_KN };

export function getStoredLanguage() {
  try {
    const value = localStorage.getItem(LANGUAGE_KEY);
    return value === 'kn' ? 'kn' : 'en';
  } catch {
    return 'en';
  }
}

export function setStoredLanguage(language) {
  const code = language === 'kn' ? 'kn' : 'en';
  try {
    localStorage.setItem(LANGUAGE_KEY, code);
  } catch {
    // Private browsing can block storage; the in-memory state still works.
  }
  return code;
}

/** Translate one static UI string. Unknown strings are returned untouched. */
export function translateText(text, language = getStoredLanguage()) {
  if (language !== 'kn' || typeof text !== 'string') return text;

  // Dynamic prefixes are stored with their trailing space so the caller can
  // append a value directly (for example `Observed ${date}`).
  const exact = TRANSLATIONS[text];
  if (exact) return exact;

  const key = text.trim();
  if (!key) return text;
  const translated = TRANSLATIONS[key] || TRANSLATIONS[`${key} `];
  const leading = text.match(/^\s*/)?.[0] || '';
  const trailing = text.match(/\s*$/)?.[0] || '';
  if (translated) {
    // A dictionary entry that already ends in whitespace owns its spacing.
    return translated.endsWith(' ') ? `${leading}${translated}` : `${leading}${translated}${trailing}`;
  }

  // Counts are built at runtime (for example `${total} analysis`). Translate
  // the noun while preserving the real number reported by the backend.
  const counted = key.match(/^(\d+)\s+(analysis|analyses)$/);
  if (counted) {
    const noun = TRANSLATIONS[counted[2]] || counted[2];
    return `${leading}${counted[1]} ${noun}${trailing}`;
  }

  const numberedResult = key.match(/^(Prediction result #)(\d+)$/);
  if (numberedResult) {
    const prefix = TRANSLATIONS[numberedResult[1]] || numberedResult[1];
    return `${leading}${prefix}${numberedResult[2]}${trailing}`;
  }

  return text;
}

/** Small helper for newly written components with inline translations. */
export function localText(english, kannada, language = getStoredLanguage()) {
  return language === 'kn' ? kannada : english;
}

export function localizedDiseaseInfo(name) {
  if (!name) return null;
  const entry = DISEASES_KN[String(name).trim()];
  if (!entry) return null;
  return {
    ...entry,
    name: String(name).trim(),
    symptoms: [...(entry.symptoms || [])],
    causes: [...(entry.causes || [])],
    treatment: [...(entry.treatment || [])],
    prevention: [...(entry.prevention || [])],
    organic_treatment: [...(entry.organic_treatment || [])],
    chemical_treatment: [...(entry.chemical_treatment || [])],
    chemical_safety: [...(entry.chemical_safety || [])],
  };
}

/**
 * Localize an API response without changing its canonical data fields.
 * `prediction`, `status`, `confidence`, ids and dates are never modified.
 */
export function localizeApiPayload(url, payload, language = getStoredLanguage()) {
  if (language !== 'kn' || !payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return payload;
  }
  if (typeof Blob !== 'undefined' && payload instanceof Blob) return payload;

  const path = String(url || '');

  if (path.includes('/api/diseases')) {
    const localizeEntry = (entry) => {
      if (!entry || typeof entry !== 'object') return entry;
      const local = localizedDiseaseInfo(entry.name);
      if (!local) return entry;
      return {
        ...entry,
        display_name: local.display_name,
        short_description: local.short_description,
        description: local.description,
        symptoms: local.symptoms,
        causes: local.causes,
        treatment: local.treatment,
        prevention: local.prevention,
        organic_treatment: local.organic_treatment,
        chemical_treatment: local.chemical_treatment,
        chemical_safety: local.chemical_safety,
      };
    };
    if (Array.isArray(payload.items)) return { ...payload, items: payload.items.map(localizeEntry) };
    return localizeEntry(payload);
  }

  if (path.includes('/api/history')) {
    const localizeAnalysis = (entry) => {
      if (!entry || typeof entry !== 'object') return entry;
      const local = localizedDiseaseInfo(entry.prediction);
      if (!local) return entry;
      return {
        ...entry,
        disease_info: { ...(entry.disease_info || {}), ...local },
      };
    };
    if (Array.isArray(payload.items)) return { ...payload, items: payload.items.map(localizeAnalysis) };
    return localizeAnalysis(payload);
  }

  if (path.includes('/api/detect')) {
    const local = localizedDiseaseInfo(payload.prediction);
    if (!local) return payload;
    return {
      ...payload,
      disease_info: { ...(payload.disease_info || {}), ...local },
    };
  }

  if (path.includes('/api/stats') && Array.isArray(payload.distribution)) {
    return {
      ...payload,
      distribution: payload.distribution.map((entry) => {
        const local = localizedDiseaseInfo(entry.name);
        return local ? { ...entry, display_name: local.display_name } : entry;
      }),
    };
  }

  return payload;
}

/** WMO weather descriptions used by Open-Meteo, in farmer-friendly Kannada. */
export const WEATHER_KN = {
  'Clear sky': 'ಆಕಾಶ ಸ್ವಚ್ಛ',
  'Mainly clear': 'ಹೆಚ್ಚಾಗಿ ಸ್ವಚ್ಛ',
  'Partly cloudy': 'ಭಾಗಶಃ ಮೋಡ',
  Overcast: 'ಸಂಪೂರ್ಣ ಮೋಡ',
  Fog: 'ಮಂಜು',
  'Depositing rime fog': 'ಹಿಮ ಮಂಜು',
  'Light drizzle': 'ಸ್ವಲ್ಪ ತೇಮ',
  'Moderate drizzle': 'ಮಧ್ಯಮ ತೇಮ',
  'Dense drizzle': 'ದಟ್ಟ ತೇಮ',
  'Light freezing drizzle': 'ಸ್ವಲ್ಪ ಹಿಮ ತೇಮ',
  'Dense freezing drizzle': 'ದಟ್ಟ ಹಿಮ ತೇಮ',
  'Slight rain': 'ಸ್ವಲ್ಪ ಮಳೆ',
  'Moderate rain': 'ಮಧ್ಯಮ ಮಳೆ',
  'Heavy rain': 'ಭಾರೀ ಮಳೆ',
  'Light freezing rain': 'ಸ್ವಲ್ಪ ಹಿಮ ಮಳೆ',
  'Heavy freezing rain': 'ಭಾರೀ ಹಿಮ ಮಳೆ',
  'Slight snowfall': 'ಸ್ವಲ್ಪ ಹಿಮಪಾತ',
  'Moderate snowfall': 'ಮಧ್ಯಮ ಹಿಮಪಾತ',
  'Heavy snowfall': 'ಭಾರೀ ಹಿಮಪಾತ',
  'Snow grains': 'ಹಿಮ ಕಣಗಳು',
  'Slight rain showers': 'ಸ್ವಲ್ಪ ಮಳೆ ಜಡಿ',
  'Moderate rain showers': 'ಮಧ್ಯಮ ಮಳೆ ಜಡಿ',
  'Violent rain showers': 'ಜೋರಾದ ಮಳೆ ಜಡಿ',
  'Slight snow showers': 'ಸ್ವಲ್ಪ ಹಿಮ ಜಡಿ',
  'Heavy snow showers': 'ಭಾರೀ ಹಿಮ ಜಡಿ',
  Thunderstorm: 'ಗುಡುಗು ಸಿಡಿಲು',
  'Thunderstorm with slight hail': 'ಸ್ವಲ್ಪ ಆಲಿಕಲ್ಲು ಜೊತೆ ಗುಡುಗು',
  'Thunderstorm with heavy hail': 'ಭಾರೀ ಆಲಿಕಲ್ಲು ಜೊತೆ ಗುಡುಗು',
  'Not available': 'ಲಭ್ಯವಿಲ್ಲ',
  'Weather code not available': 'ಹವಾಮಾನ ಕೋಡ್ ಲಭ್ಯವಿಲ್ಲ',
  'Slight snow fall': 'ಸ್ವಲ್ಪ ಹಿಮಪಾತ',
  'Moderate snow fall': 'ಮಧ್ಯಮ ಹಿಮಪಾತ',
  'Heavy snow fall': 'ಭಾರೀ ಹಿಮಪಾತ',
  'Weather not available': 'ಹವಾಮಾನ ಲಭ್ಯವಿಲ್ಲ',
};

export function translateWeather(condition, language = getStoredLanguage()) {
  if (language !== 'kn' || typeof condition !== 'string') return condition;
  return WEATHER_KN[condition] || condition;
}
