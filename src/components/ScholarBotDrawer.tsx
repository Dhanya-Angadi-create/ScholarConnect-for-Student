import React, { useEffect, useRef, useState } from 'react';
import { Globe, MessageSquare, Send, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiToken } from '../lib/api';
import type { ScholarshipItem } from '../types/scholarship';

interface ScholarBotDrawerProps {
  open: boolean;
  focusedScholarship: ScholarshipItem | null;
  onClose: () => void;
}

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTED_PROMPTS_EN = [
  'Which scholarships can I apply for right now?',
  'Which scholarships have upcoming deadlines?',
  'What documents do I need to prepare?',
  'How can I improve my chances?',
];

const SUGGESTED_PROMPTS_KN = [
  'ನಾನು ಈಗ ಯಾವ ವಿದ್ಯಾರ್ಥಿವೇತನಗಳಿಗೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಬಹುದು?',
  'ಮುಂಬರುವ ಕೊನೆಯ ದಿನಾಂಕಗಳು ಯಾವುವು?',
  'ಯಾವ ದಾಖಲೆಗಳು ಅಗತ್ಯವಿದೆ?',
];

export function ScholarBotDrawer({
  open,
  focusedScholarship,
  onClose,
}: ScholarBotDrawerProps) {
  const { language, setLanguage } = useAuth();
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      content:
        language === 'kn'
          ? 'ನಮಸ್ಕಾರ! ನಾನು ScholarBot. ದೃಢೀಕೃತ ವಿದ್ಯಾರ್ಥಿವೇತನ ನಿಯಮಗಳು, ಕೊನೆಯ ದಿನಾಂಕಗಳು ಮತ್ತು ದಾಖಲೆಗಳ ಬಗ್ಗೆ ನಿಮ್ಮ ಪ್ರಶ್ನೆಗಳನ್ನು ಕೇಳಿ.'
          : 'Hello! I am ScholarBot. Ask me about scholarships you may qualify for, required documents, official application steps, or upcoming deadlines.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending, error]);

  if (!open) return null;

  const sendMessage = async (textToSend?: string, isRetry = false) => {
    const query = (textToSend ?? input).trim();
    if (!query || sending) return;

    const baseHistory = isRetry ? messages : [...messages, { role: 'user' as const, content: query }];
    if (!isRetry) {
      setMessages(baseHistory);
      if (!textToSend) setInput('');
    }
    setSending(true);
    setError(null);
    setLastFailedPrompt(null);

    const token = getApiToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let assistantAdded = false;
    let accumulated = '';

    try {
      const res = await fetch('/api/assistant/stream', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: query,
          language,
          history: baseHistory.slice(-7, -1),
          scholarshipId: focusedScholarship?.id ?? null,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !res.body || contentType.includes('application/json')) {
        const data = contentType.includes('application/json') ? await res.json() : null;
        throw new Error(
          (data && typeof data.error === 'string' && data.error) ||
            `Request failed (${res.status})`
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const evt of events) {
          const line = evt
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!line) continue;

          const payload = JSON.parse(line.slice(6)) as {
            chunk?: string;
            done?: boolean;
            error?: string;
          };

          if (payload.error) {
            throw new Error(payload.error);
          }

          if (payload.chunk) {
            accumulated += payload.chunk;
            if (!assistantAdded) {
              assistantAdded = true;
              setMessages([...baseHistory, { role: 'assistant', content: accumulated }]);
            } else {
              setMessages((prev) => {
                const next = [...prev];
                next[next.length - 1] = { role: 'assistant', content: accumulated };
                return next;
              });
            }
          }
        }
      }

      if (!assistantAdded) {
        throw new Error('ScholarBot returned an empty response. Please try again.');
      }
    } catch (err) {
      if (assistantAdded && !accumulated.trim()) {
        setMessages(baseHistory);
      }
      setLastFailedPrompt(query);
      setError(
        err instanceof Error ? err.message : 'ScholarBot could not respond right now.'
      );
    } finally {
      setSending(false);
    }
  };

  const prompts = language === 'kn' ? SUGGESTED_PROMPTS_KN : SUGGESTED_PROMPTS_EN;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div className="w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                ScholarBot Assistant
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Grounded in verified database records
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'kn' : 'en')}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{language === 'en' ? 'English' : 'ಕನ್ನಡ'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close ScholarBot"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {focusedScholarship && (
          <div className="px-5 py-2.5 bg-indigo-50 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900 text-xs text-indigo-800 dark:text-indigo-200">
            Context: <strong>{focusedScholarship.title}</strong>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white rounded-br-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}
          {sending && (
            <div className="text-xs text-slate-400">ScholarBot is replying...</div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
              <span>{error}</span>
              {lastFailedPrompt && (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessage(lastFailedPrompt, true)}
                  className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold shrink-0"
                >
                  Retry
                </button>
              )}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Prompts */}
        <div className="px-5 py-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
          {prompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => sendMessage(p)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 text-left"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              language === 'kn'
                ? 'ನಿಮ್ಮ ವಿದ್ಯಾರ್ಥಿವೇತನ ಪ್ರಶ್ನೆಯನ್ನು ಕೇಳಿ...'
                : 'Ask about eligibility, documents, or deadlines...'
            }
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
