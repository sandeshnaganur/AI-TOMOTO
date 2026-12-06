import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, RotateCcw, Square, Volume2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { localText, localizedDiseaseInfo } from '../i18n/translate';
import { diseaseDisplayName } from '../utils/diseaseDisplay';
import { percent } from '../utils/format';

const UI = {
  en: {
    title: 'AI voice explanation',
    play: 'Play explanation',
    stop: 'Stop voice',
    replay: 'Replay',
    playing: 'Playing your result',
    unsupported: 'Speech is not supported in this browser.',
    noKnVoice:
      'A Kannada voice may not be installed on this device. The closest available voice will be used.',
    resultPrefix: 'TomatoCare AI result.',
    uncertain:
      'This photo was not recognized clearly enough as a tomato leaf, so no disease name is being given. Please take another clear photo of a single leaf in good light.',
    healthy: 'Your tomato leaf appears healthy. No disease was visible in this photo.',
    keepHealthy: 'To keep it healthy,',
    detected: 'The detected condition is',
    confidence: 'Model confidence is',
    symptoms: 'Symptoms to watch for:',
    treatment: 'What to do now:',
    prevention: 'To prevent it next time:',
    safety: 'Ask a local agriculture expert before using any chemical, and always follow the product label.',
  },
  kn: {
    title: 'ಎಐ ಧ್ವನಿ ವಿವರಣೆ',
    play: 'ವಿವರಣೆ ಕೇಳಿ',
    stop: 'ಧ್ವನಿ ನಿಲ್ಲಿಸಿ',
    replay: 'ಮತ್ತೆ ಕೇಳಿ',
    playing: 'ನಿಮ್ಮ ಫಲಿತಾಂಶವನ್ನು ಓದಲಾಗುತ್ತಿದೆ',
    unsupported: 'ಈ ಬ್ರೌಸರ್ ಧ್ವನಿ ಸೌಲಭ್ಯವನ್ನು ಬೆಂಬಲಿಸುವುದಿಲ್ಲ.',
    noKnVoice: 'ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇಲ್ಲದಿರಬಹುದು. ಹತ್ತಿರದ ಧ್ವನಿಯನ್ನು ಬಳಸಲಾಗುತ್ತದೆ.',
    resultPrefix: 'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐ ಫಲಿತಾಂಶ.',
    uncertain:
      'ಈ ಫೋಟೋವನ್ನು ಟೊಮ್ಯಾಟೊ ಎಲೆ ಎಂದು ಸ್ಪಷ್ಟವಾಗಿ ಗುರುತಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಆದ್ದರಿಂದ ರೋಗದ ಹೆಸರನ್ನು ಹೇಳಲಾಗುತ್ತಿಲ್ಲ. ಒಳ್ಳೆಯ ಬೆಳಕಿನಲ್ಲಿ ಒಂದು ಎಲೆಯ ಇನ್ನೊಂದು ಸ್ಪಷ್ಟ ಫೋಟೋ ತೆಗೆಯಿರಿ.',
    healthy: 'ನಿಮ್ಮ ಟೊಮ್ಯಾಟೊ ಎಲೆ ಆರೋಗ್ಯಕರವಾಗಿ ಕಾಣುತ್ತದೆ. ಈ ಫೋಟೋದಲ್ಲಿ ಯಾವುದೇ ರೋಗ ಕಾಣುತ್ತಿಲ್ಲ.',
    keepHealthy: 'ಆರೋಗ್ಯವಾಗಿಡಲು,',
    detected: 'ಪತ್ತೆಯಾದ ಸ್ಥಿತಿ:',
    confidence: 'ಮಾದರಿಯ ವಿಶ್ವಾಸದ ಪ್ರಮಾಣ:',
    symptoms: 'ಗಮನಿಸಬೇಕಾದ ಲಕ್ಷಣಗಳು:',
    treatment: 'ಈಗ ಏನು ಮಾಡಬೇಕು:',
    prevention: 'ಮುಂದೆ ತಡೆಯಲು:',
    safety: 'ಯಾವುದೇ ರಾಸಾಯನಿಕ ಬಳಸುವ ಮೊದಲು ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರನ್ನು ಕೇಳಿ ಮತ್ತು ಉತ್ಪನ್ನದ ಸೂಚನೆಗಳನ್ನು ಪಾಲಿಸಿ.',
  },
};

function firstItems(items, count = 3) {
  return (Array.isArray(items) ? items : []).slice(0, count).join(' ');
}

/** Build a short spoken explanation from a real analysis result. */
export function buildVoiceScript(result, language = 'en') {
  const words = UI[language] || UI.en;
  if (!result) return words.resultPrefix;
  const prefix = `${words.resultPrefix}`;

  if (result.status === 'uncertain') return `${prefix} ${words.uncertain}`;

  const info =
    language === 'kn'
      ? localizedDiseaseInfo(result.prediction) || result.disease_info || {}
      : result.disease_info || {};

  if (result.status === 'healthy') {
    const tips = firstItems(info.prevention || result.disease_info?.prevention, 3);
    return `${prefix} ${words.healthy} ${tips ? `${words.keepHealthy} ${tips}` : ''} ${words.safety}`;
  }

  const name =
    language === 'kn' && localizedDiseaseInfo(result.prediction)
      ? localizedDiseaseInfo(result.prediction).display_name
      : diseaseDisplayName(result.prediction);
  const parts = [prefix, `${words.detected} ${name}.`];
  if (result.confidence !== null && result.confidence !== undefined) {
    parts.push(`${words.confidence} ${percent(result.confidence)}.`);
  }
  const symptoms = firstItems(info.symptoms);
  const treatment = firstItems(info.treatment);
  const prevention = firstItems(info.prevention);
  if (symptoms) parts.push(`${words.symptoms} ${symptoms}`);
  if (treatment) parts.push(`${words.treatment} ${treatment}`);
  if (prevention) parts.push(`${words.prevention} ${prevention}`);
  parts.push(words.safety);
  return parts.join(' ');
}

export default function VoiceExplanation({ result, compact = false }) {
  const { language } = useI18n();
  const words = UI[language] || UI.en;
  const script = useMemo(() => buildVoiceScript(result, language), [result, language]);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState('');
  const utteranceRef = useRef(null);

  const stop = useCallback(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setSpeaking(false);
  }, []);

  const play = useCallback(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setError(words.unsupported);
      return;
    }

    stop();
    setError('');
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.lang = language === 'kn' ? 'kn-IN' : 'en-US';
    utterance.rate = 0.95;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices() || [];
    const preferred = voices.find((voice) =>
      language === 'kn' ? /^kn(-|_|$)/i.test(voice.lang) : /^en(-|_|$)/i.test(voice.lang),
    );
    if (preferred) utterance.voice = preferred;
    else if (language === 'kn') setError(words.noKnVoice);

    utterance.onend = () => {
      utteranceRef.current = null;
      setSpeaking(false);
    };
    utterance.onerror = (event) => {
      if (event?.error === 'interrupted' || event?.error === 'canceled') return;
      setError(event?.error ? `Speech error: ${event.error}` : words.unsupported);
      setSpeaking(false);
      utteranceRef.current = null;
    };

    utteranceRef.current = utterance;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, [language, script, stop, words]);

  useEffect(() => () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, []);

  return (
    <section
      className={`card voice-card${compact ? ' voice-card-compact' : ''}`}
      aria-label={words.title}
      data-i18n-skip
    >
      <div className="voice-card-head">
        <span className="voice-icon" aria-hidden="true">
          <Volume2 size={20} />
        </span>
        <div>
          <h3>{words.title}</h3>
          <p className="muted text-xs">
            {language === 'kn' ? 'ಕನ್ನಡ ಧ್ವನಿ' : 'English voice'} ·{' '}
            {speaking ? words.playing : words.play}
          </p>
        </div>
      </div>
      <div className="voice-actions">
        <button type="button" className="btn btn-primary btn-sm" onClick={play}>
          <Volume2 size={15} aria-hidden="true" />
          {words.play}
        </button>
        <button type="button" className="btn btn-outline btn-sm" onClick={play} disabled={!script}>
          <RotateCcw size={15} aria-hidden="true" />
          {words.replay}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={stop}
          disabled={!speaking}
        >
          <Square size={14} aria-hidden="true" />
          {words.stop}
        </button>
      </div>
      {error && (
        <p className="voice-error muted text-xs" role="status">
          <AlertCircle size={13} aria-hidden="true" />
          {error}
        </p>
      )}
    </section>
  );
}
