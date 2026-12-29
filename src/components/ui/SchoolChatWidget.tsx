import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Globe, GraduationCap, Send, Sparkles, Square, X } from 'lucide-react';
import { ChatMarkdown } from './ChatMarkdown';

interface CitationSource {
  url: string;
  title?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
  searchStatus?: string;
  sources?: CitationSource[];
  isError?: boolean;
}

const INITIAL_QUICK_PROMPTS = [
  'Total Students & Classes?',
  'Teacher List & Subjects?',
  'Manjunatha N. R. biodata?',
  'Sangram Mankare biodata?',
  'SSLC Results & Highlights?',
  'कक्षा और शिक्षक जानकारी?',
  'ಯಾವ ತರಗತಿಗಳು ಇವೆ?',
];

function createMsgId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function SchoolChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [quickPrompts, setQuickPrompts] = useState<string[]>(INITIAL_QUICK_PROMPTS);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      content: '👋 Namaste! Welcome to Government High School Ranjolkheni. Ask me about any teacher’s full biodata, subjects, classes, enrollment stats, events, or SSLC highlights! 😊',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const threadRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const shouldAutoScrollRef = useRef(true);

  // Smooth word-by-word stream drain refs so text always prints fluidly as chunks arrive
  const streamQueueRef = useRef('');
  const drainTimerRef = useRef<number | null>(null);
  const activeStreamMsgIdRef = useRef<string | null>(null);
  const streamDoneRef = useRef<{
    finished: boolean;
    errorText?: string;
    isAbort?: boolean;
    completedCleanly?: boolean;
  }>({ finished: false });

  const updateMessageById = (id: string, updater: (msg: ChatMessage) => ChatMessage) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? updater(m) : m)));
  };

  const stopDrainTimer = () => {
    if (drainTimerRef.current !== null) {
      window.clearInterval(drainTimerRef.current);
      drainTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopDrainTimer();
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleThreadScroll = () => {
    const el = threadRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceFromBottom < 110;
  };

  useEffect(() => {
    if (!isOpen || !shouldAutoScrollRef.current) return;
    messagesEndRef.current?.scrollIntoView({ behavior: loading ? 'auto' : 'smooth' });
  }, [isOpen, messages, loading]);

  const startDrainLoop = (msgId: string) => {
    if (drainTimerRef.current !== null) return;
    drainTimerRef.current = window.setInterval(() => {
      const targetId = activeStreamMsgIdRef.current;
      if (!targetId || targetId !== msgId) {
        stopDrainTimer();
        return;
      }

      const queued = streamQueueRef.current;
      if (queued.length > 0) {
        // Adaptive chunk step: types smoothly word-by-word on normal speed, accelerates gently if a big burst arrives
        let sliceLen = 0;
        if (queued.length > 260) {
          const match = queued.match(/^(?:\S+\s*){1,5}/);
          sliceLen = match ? match[0].length : Math.min(28, queued.length);
        } else if (queued.length > 90) {
          const match = queued.match(/^(?:\S+\s*){1,3}/);
          sliceLen = match ? match[0].length : Math.min(16, queued.length);
        } else {
          const match = queued.match(/^\S+\s*/);
          sliceLen = match ? match[0].length : Math.min(6, queued.length);
        }
        const chunk = queued.slice(0, Math.max(1, sliceLen));
        streamQueueRef.current = queued.slice(chunk.length);
        updateMessageById(msgId, (m) => ({
          ...m,
          searchStatus: undefined,
          content: m.content + chunk,
        }));
        return;
      }

      const doneInfo = streamDoneRef.current;
      if (doneInfo.finished) {
        stopDrainTimer();
        activeStreamMsgIdRef.current = null;
        setLoading(false);
        updateMessageById(msgId, (m) => {
          const hasText = Boolean(m.content.trim());
          if (doneInfo.isAbort) {
            return {
              ...m,
              searchStatus: undefined,
              content: m.content || 'Generation stopped.',
              isError: false,
              isStreaming: false,
            };
          }
          if (doneInfo.errorText) {
            return {
              ...m,
              searchStatus: undefined,
              content: hasText ? `${m.content}\n\n⚠️ ${doneInfo.errorText}` : `⚠️ ${doneInfo.errorText}`,
              isError: true,
              isStreaming: false,
            };
          }
          return {
            ...m,
            searchStatus: undefined,
            content: hasText
              ? m.content
              : doneInfo.completedCleanly
                ? 'Sorry, no response was generated. Please try asking again.'
                : '⚠️ Response was interrupted before completion. Please try again.',
            isError: !hasText || !doneInfo.completedCleanly,
            isStreaming: false,
          };
        });
      }
    }, 18);
  };

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim().slice(0, 4000);
    if (!query || loading) return;

    if (textToSend) {
      setQuickPrompts((prev) => prev.filter((p) => p !== textToSend));
    }

    const userMsg: ChatMessage = { id: createMsgId('user'), role: 'user', content: query };
    const assistantMsgId = createMsgId('assistant');
    const historyPayload = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: query },
    ];

    shouldAutoScrollRef.current = true;
    streamQueueRef.current = '';
    activeStreamMsgIdRef.current = assistantMsgId;
    streamDoneRef.current = { finished: false };

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantMsgId, role: 'assistant', content: '', isStreaming: true },
    ]);
    if (!textToSend) setInput('');
    setLoading(true);
    startDrainLoop(assistantMsgId);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: historyPayload }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Failed to connect to AI assistant.');
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('No response body stream.');

      const decoder = new TextDecoder();
      let buffer = '';
      let streamCompletedCleanly = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const evt of events) {
          const trimmed = evt.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === '[DONE]') {
            streamCompletedCleanly = true;
            break;
          }

          let parsed: {
            text?: string;
            searching?: boolean;
            status?: string;
            sources?: CitationSource[];
            error?: string;
          } | null = null;
          try {
            parsed = JSON.parse(payload);
          } catch {
            continue;
          }

          if (!parsed) continue;
          if (parsed.error) {
            throw new Error(parsed.error);
          }

          if (parsed.searching && parsed.status) {
            updateMessageById(assistantMsgId, (m) => ({
              ...m,
              searchStatus: parsed?.status,
            }));
          }

          if (parsed.text) {
            streamQueueRef.current += parsed.text;
          }

          if (Array.isArray(parsed.sources) && parsed.sources.length > 0) {
            const incoming = parsed.sources;
            updateMessageById(assistantMsgId, (m) => {
              const seen = new Set<string>();
              const deduped = incoming.filter((s) => {
                if (!s?.url || seen.has(s.url)) return false;
                seen.add(s.url);
                return true;
              });
              return { ...m, sources: deduped };
            });
          }
        }
      }

      streamDoneRef.current = {
        finished: true,
        completedCleanly: streamCompletedCleanly,
      };
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const errMessage = err instanceof Error ? err.message : 'Connection error. Please try again.';
      if (isAbort) {
        streamQueueRef.current = '';
      }
      streamDoneRef.current = {
        finished: true,
        isAbort,
        errorText: isAbort ? undefined : errMessage,
      };
    }
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
    streamQueueRef.current = '';
    const targetId = activeStreamMsgIdRef.current;
    stopDrainTimer();
    activeStreamMsgIdRef.current = null;
    setLoading(false);
    if (targetId) {
      updateMessageById(targetId, (m) => ({
        ...m,
        searchStatus: undefined,
        content: m.content || 'Generation stopped.',
        isStreaming: false,
      }));
    }
  };

  return (
    <>
      {/* Floating Dark Theme Chat Trigger Button (low idle CPU on mobile) */}
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50">
        <motion.button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.94 }}
          aria-label={isOpen ? 'Close AI Assistant' : 'Open GHS Ranjolkheni AI Assistant'}
          className="relative group flex items-center justify-center w-13 h-13 sm:w-16 sm:h-16 rounded-full bg-slate-950 text-white shadow-[0_18px_40px_-12px_rgba(15,23,42,0.65)] border-2 border-blue-500/80 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/50"
        >
          <div className="relative flex items-center justify-center w-full h-full rounded-full bg-gradient-to-tr from-slate-900 via-slate-950 to-blue-950">
            <AnimatePresence mode="wait" initial={false}>
              {isOpen ? (
                <motion.span
                  key="close"
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 90, opacity: 0 }}
                  transition={{ duration: 0.16 }}
                >
                  <X className="w-6 h-6 sm:w-7 sm:h-7 text-blue-400" />
                </motion.span>
              ) : (
                <motion.span
                  key="chat"
                  initial={{ rotate: 90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: -90, opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  className="relative flex items-center justify-center"
                >
                  <GraduationCap className="w-7 h-7 sm:w-8 sm:h-8 text-blue-400" />
                  <Sparkles className="absolute -top-1 -right-1 w-3.5 h-3.5 text-amber-400" />
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          {!isOpen && (
            <span className="absolute -top-1 -right-1 inline-flex rounded-full h-4.5 w-4.5 bg-blue-600 text-[9px] text-white font-bold items-center justify-center shadow-sm ring-2 ring-white/80">
              AI
            </span>
          )}
        </motion.button>
      </div>

      {/* Dark Theme Chat Window Modal / Popup */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-20 sm:bottom-24 right-3 left-3 sm:left-auto sm:right-6 z-50 w-auto sm:w-[420px] h-[72svh] sm:h-[560px] max-h-[82svh] bg-slate-950 text-slate-100 rounded-3xl shadow-2xl border border-slate-800 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-slate-950 to-blue-950 text-white flex items-center justify-between shrink-0 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="relative w-11 h-11 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-inner">
                  <GraduationCap className="w-6 h-6" />
                  <Sparkles className="absolute -top-1 -right-1 w-3 h-3 text-amber-400" />
                </div>
                <div>
                  <h3 className="font-display text-base sm:text-lg font-semibold leading-tight text-white flex items-center gap-1.5">
                    <span>GHS Ranjolkheni AI</span>
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium">
                    Official Multilingual School Assistant
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close chat"
                className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Message Thread */}
            <div
              ref={threadRef}
              onScroll={handleThreadScroll}
              className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-950"
            >
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[92%] text-xs sm:text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-blue-600 text-white px-4 py-3 rounded-2xl rounded-br-xs font-medium shadow-sm whitespace-pre-wrap'
                        : m.isError
                          ? 'bg-transparent text-amber-300 py-1 font-normal'
                          : 'bg-transparent text-slate-100 py-1 font-normal'
                    }`}
                  >
                    {m.role === 'user' ? (
                      m.content
                    ) : (
                      <>
                        {m.searchStatus && !m.content && (
                          <div className="inline-flex items-center gap-2 text-xs text-blue-300 mb-1">
                            <Globe className="w-3.5 h-3.5 animate-pulse" />
                            <span>{m.searchStatus}</span>
                          </div>
                        )}
                        <ChatMarkdown content={m.content} isStreaming={m.isStreaming} />
                        {Array.isArray(m.sources) && m.sources.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex flex-wrap gap-1.5">
                            {m.sources.slice(0, 4).map((src, sIdx) => (
                              <a
                                key={sIdx}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[10px] text-blue-300 hover:text-blue-200 hover:border-blue-500/50 transition-colors"
                              >
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate max-w-[160px]">
                                  {src.title || (() => { try { return new URL(src.url).hostname; } catch { return src.url; } })()}
                                </span>
                              </a>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Suggestion Chips */}
            {quickPrompts.length > 0 && (
              <div className="px-3 py-2 bg-slate-900 border-t border-slate-800 flex gap-1.5 overflow-x-auto hide-scrollbar shrink-0">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    disabled={loading}
                    className="px-3 py-1.5 rounded-full bg-slate-950 border border-slate-800 text-[11px] font-medium text-slate-300 hover:text-white hover:border-blue-500/50 hover:bg-slate-900 whitespace-nowrap transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Input Bar with Send/Stop Button */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (loading) {
                  handleStop();
                } else {
                  handleSend();
                }
              }}
              className="p-3 bg-slate-900 border-t border-slate-800 flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                placeholder="Ask in English, हिंदी, ಕನ್ನಡ, తెలుగు..."
                value={input}
                maxLength={4000}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-800 bg-slate-950 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!loading && !input.trim()}
                aria-label={loading ? 'Stop generation' : 'Send message'}
                className={`inline-flex items-center justify-center w-10 h-10 rounded-xl text-white transition-colors shrink-0 cursor-pointer shadow-sm ${
                  loading
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-blue-600 hover:bg-blue-500 disabled:opacity-50'
                }`}
              >
                {loading ? <Square className="w-4 h-4 fill-current" /> : <Send className="w-4 h-4" />}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
