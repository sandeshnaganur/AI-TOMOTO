import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Lightbulb,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
  UserRound,
} from 'lucide-react';
import api from '../api/client';
import Loader from '../components/Loader';
import PageHeader from '../components/PageHeader';
import { formatDateTime } from '../utils/format';

const STARTER_SUGGESTIONS = [
  'What are the symptoms of Early Blight?',
  'How do I treat Late Blight organically?',
  'How often should I water tomato plants?',
  'What fertilizer is best for tomatoes?',
  'Explain my last result',
];

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return error?.response?.data?.message || error?.message || fallback;
}

export default function Assistant() {
  const [messages, setMessages] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [includeLatest, setIncludeLatest] = useState(false);
  const [latestAnalysisId, setLatestAnalysisId] = useState(null);

  const scrollEndRef = useRef(null);
  const textareaRef = useRef(null);

  const loadHistory = useCallback(async () => {
    setInitialLoading(true);
    setHistoryError('');
    try {
      const { data } = await api.get('/api/assistant/history', { params: { limit: 50 } });
      setMessages(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      setHistoryError(errorMessage(err, 'Could not load your chat history.'));
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Find the most recent analysis so "explain my last result" can be grounded.
  useEffect(() => {
    let active = true;
    api
      .get('/api/history', { params: { limit: 1, skip: 0 } })
      .then(({ data }) => {
        if (!active) return;
        const first = Array.isArray(data?.items) ? data.items[0] : null;
        setLatestAnalysisId(first?.id ?? null);
      })
      .catch(() => {
        // This is an optional enhancement; chat still works without it.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const sendMessage = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || sending) return;

    setError('');
    setDraft('');
    setSending(true);

    const optimisticUserMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
      suggestions: [],
    };
    setMessages((current) => [...current, optimisticUserMessage]);

    const payload = { message: text };
    if (includeLatest && latestAnalysisId !== null) {
      payload.analysis_id = latestAnalysisId;
    }

    try {
      const { data } = await api.post('/api/assistant/chat', payload);
      setMessages((current) => [...current, data]);
    } catch (err) {
      setMessages((current) => current.filter((item) => item.id !== optimisticUserMessage.id));
      setDraft(text);
      setError(errorMessage(err, 'The assistant could not reply. Please try again.'));
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleComposerKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage(draft);
    }
  };

  return (
    <div className="assistant-page">
      <PageHeader
        eyebrow="AI Assistant"
        title="Ask about tomato plant care"
        description="Get friendly answers about leaf diseases, watering, fertilizer and what to do next."
        icon={Bot}
      />

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="chat-card card">
        <div className="chat-card-header">
          <span className="chat-header-avatar" aria-hidden="true">
            <Bot size={20} />
          </span>
          <div>
            <h2 className="chat-header-title">Tomato Care Assistant</h2>
            <p className="muted text-xs">
              Answers come from a curated knowledge base{includeLatest ? ' and your latest analysis' : ''}.
            </p>
          </div>
          <span className="chat-online-chip">
            <span aria-hidden="true" /> Ready to help
          </span>
        </div>

        <div className="chat-window" role="log" aria-live="polite" aria-label="Conversation">
          {initialLoading ? (
            <Loader label="Loading your conversation…" />
          ) : historyError ? (
            <div className="alert alert-error" role="alert">
              <span>{historyError}</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={loadHistory}>
                <RefreshCw size={15} aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : messages.length === 0 ? (
            <div className="chat-empty">
              <span className="chat-empty-icon" aria-hidden="true">
                <Sparkles size={30} />
              </span>
              <h3>Hello! How can I help your tomatoes today?</h3>
              <p className="muted">Choose a suggested question below or type your own.</p>
            </div>
          ) : (
            messages.map((message) => {
              const isUser = message.role === 'user';
              const suggestions = Array.isArray(message.suggestions) ? message.suggestions : [];
              return (
                <div
                  className={`chat-message ${isUser ? 'user' : 'assistant'}`}
                  key={message.id ?? `${message.created_at}-${message.content}`}
                >
                  {!isUser && (
                    <span className="chat-avatar" aria-hidden="true">
                      <Bot size={17} />
                    </span>
                  )}
                  <div className="chat-message-body">
                    <div className="bubble">{message.content}</div>
                    <div className="bubble-meta">
                      {isUser ? (
                        <UserRound size={12} aria-hidden="true" />
                      ) : (
                        <Bot size={12} aria-hidden="true" />
                      )}
                      <span>{isUser ? 'You' : 'Assistant'}</span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={message.created_at}>
                        {formatDateTime(message.created_at)}
                      </time>
                    </div>
                    {!isUser && suggestions.length > 0 && (
                      <div className="message-suggestions">
                        {suggestions.map((suggestion, index) => (
                          <button
                            type="button"
                            className="suggestion-chip"
                            key={`${index}-${suggestion}`}
                            onClick={() => sendMessage(suggestion)}
                            disabled={sending}
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {sending && (
            <div className="chat-message assistant" role="status" aria-live="polite">
              <span className="chat-avatar" aria-hidden="true">
                <Bot size={17} />
              </span>
              <div className="chat-message-body">
                <div className="typing" aria-label="Assistant is typing">
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </div>
                <div className="bubble-meta">
                  <span>Assistant is thinking…</span>
                </div>
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        <div className="chat-bottom">
          <div className="suggestion-bar" aria-label="Suggested questions">
            <span className="suggestion-label">
              <Lightbulb size={15} aria-hidden="true" />
              Try asking
            </span>
            <div className="suggestion-list">
              {STARTER_SUGGESTIONS.map((suggestion) => (
                <button
                  type="button"
                  className="suggestion-chip"
                  key={suggestion}
                  onClick={() => sendMessage(suggestion)}
                  disabled={sending}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          <div className="composer">
            <label className="composer-toggle">
              <input
                type="checkbox"
                checked={includeLatest}
                onChange={(event) => setIncludeLatest(event.target.checked)}
                disabled={latestAnalysisId === null}
              />
              <span>Include my latest detection</span>
            </label>
            {latestAnalysisId === null && (
              <p className="composer-hint muted text-xs">
                Analyze a leaf first to ground answers in your most recent result.
              </p>
            )}

            <div className="composer-wrap">
              <textarea
                ref={textareaRef}
                className="textarea composer-input"
                rows={2}
                placeholder="Ask a question about tomato care…"
                aria-label="Your message"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleComposerKeyDown}
                disabled={sending}
              />
              <button
                type="button"
                className="btn btn-primary composer-send"
                onClick={() => sendMessage(draft)}
                disabled={sending || !draft.trim()}
                aria-label="Send message"
              >
                <Send size={17} aria-hidden="true" />
                Send
              </button>
            </div>
            <p className="composer-hint muted text-xs">
              Press Enter to send · Shift + Enter for a new line. Your conversation is saved
              automatically.
            </p>
          </div>
        </div>
      </div>

      <p className="assistant-footnote muted text-sm">
        <MessageSquare size={14} aria-hidden="true" />
        The assistant gives general guidance and is not a substitute for local agricultural advice.
      </p>
    </div>
  );
}
