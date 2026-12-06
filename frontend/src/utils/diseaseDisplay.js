import { getStoredLanguage, localizedDiseaseInfo } from '../i18n/translate';
import { titleCase } from './format';

/**
 * Farmer-facing names for the model's canonical class labels.
 *
 * The canonical labels must never be changed because they are the trained
 * model's output order. This helper only changes how a label is displayed.
 */
const DISPLAY_NAMES = {
  Healthy: 'Healthy Tomato Leaf',
  'Leaf Mold': 'Tomato Leaf Mold',
  'Mosaic Virus': 'Tomato Mosaic Virus',
  'Spider Mites': 'Spider Mite Damage',
  'Yellow Leaf Curl Virus': 'Tomato Yellow Leaf Curl Virus',
};

/** Prefer the active language, then an API mapping, then a plain title. */
export function diseaseDisplayName(value, fallback = '', language = getStoredLanguage()) {
  if (value === null || value === undefined || value === '') return fallback;
  const name = String(value).trim();
  if (language === 'kn') {
    const local = localizedDiseaseInfo(name);
    if (local?.display_name) return local.display_name;
  }
  return DISPLAY_NAMES[name] || titleCase(name);
}

/** Ten canonical classes in the exact order used by the trained model. */
export const CANONICAL_CLASSES = [
  'Bacterial Spot',
  'Early Blight',
  'Healthy',
  'Late Blight',
  'Leaf Mold',
  'Mosaic Virus',
  'Septoria Leaf Spot',
  'Spider Mites',
  'Target Spot',
  'Yellow Leaf Curl Virus',
];

/**
 * Display names are language-dependent, so callers compute them per render
 * instead of caching a module-level list.
 */
export function displayClasses(language = getStoredLanguage()) {
  return CANONICAL_CLASSES.map((name) => diseaseDisplayName(name, '', language));
}
