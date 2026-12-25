import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  ChevronDown,
  Film,
  Globe,
  Loader2,
  Mic,
  MicOff,
  ShieldCheck,
  X,
} from 'lucide-react';
import { HistoryLog } from './components/HistoryLog';
import { ResultCard } from './components/ResultCard';
import { VideoStudio } from './components/VideoStudio';
import {
  SAFE_EXAMPLES,
  SCAM_CATEGORIES,
  SCAM_EXAMPLES,
} from './data/examples';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { SPEECH_LANG_MAP, SUPPORTED_LANGUAGES } from './types';
import type {
  AnalysisResult,
  HistoryEntry,
  SupportedLanguage,
  VideoStoryboard,
  VideoThemeId,
} from './types';

const MAX_CHARS = 6000;
const MAX_HISTORY_ITEMS = 5;
const HISTORY_STORAGE_KEY = 'ai_scam_detector_history_v1';

function loadHistory(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is HistoryEntry =>
          item &&
          typeof item.id === 'string' &&
          typeof item.message === 'string' &&
          typeof item.checkedAt === 'number' &&
          item.result &&
          (item.result.verdict === 'SCAM' || item.result.verdict === 'SAFE'),
      )
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

function saveHistory(entries: HistoryEntry[]): void {
  try {
    window.localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_HISTORY_ITEMS)),
    );
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export default function App() {
  const [language, setLanguage] = useState<SupportedLanguage>('English');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const [scamIndex, setScamIndex] = useState(0);
  const [safeIndex, setSafeIndex] = useState(0);

  const [activeTab, setActiveTab] = useState<'checker' | 'video'>('checker');
  const [videoSeed, setVideoSeed] = useState<{
    key: number;
    text: string;
    language: SupportedLanguage;
    theme: VideoThemeId;
    storyboard: VideoStoryboard | null;
  }>({
    key: 0,
    text: '',
    language: 'English',
    theme: 'ocean-studio',
    storyboard: null,
  });

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  const handleVoiceTranscript = useCallback((finalChunk: string) => {
    setMessage((prev) => {
      const base = prev.trimEnd();
      const next = base ? `${base} ${finalChunk}` : finalChunk;
      return next.slice(0, MAX_CHARS);
    });
    setError(null);
  }, []);

  const {
    isSupported: isSpeechSupported,
    isListening,
    interimText,
    speechError,
    toggle: toggleListening,
    stop: stopListening,
    clearSpeechError,
  } = useSpeechRecognition({
    lang: SPEECH_LANG_MAP[language],
    onTranscript: handleVoiceTranscript,
  });

  const handleTryScamExample = () => {
    stopListening();
    clearSpeechError();
    const sample = SCAM_EXAMPLES[scamIndex % SCAM_EXAMPLES.length];
    setMessage(sample.text);
    setScamIndex((prev) => prev + 1);
    setError(null);
    setResult(null);
    textareaRef.current?.focus();
  };

  const handleTrySafeExample = () => {
    stopListening();
    clearSpeechError();
    const sample = SAFE_EXAMPLES[safeIndex % SAFE_EXAMPLES.length];
    setMessage(sample.text);
    setSafeIndex((prev) => prev + 1);
    setError(null);
    setResult(null);
    textareaRef.current?.focus();
  };

  const handleClear = () => {
    stopListening();
    clearSpeechError();
    setMessage('');
    setError(null);
    setResult(null);
    textareaRef.current?.focus();
  };

  const handleCheckAnother = () => {
    stopListening();
    clearSpeechError();
    setMessage('');
    setError(null);
    setResult(null);
    setTimeout(() => {
      textareaRef.current?.focus();
      textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const handleSelectHistoryEntry = (entry: HistoryEntry) => {
    stopListening();
    clearSpeechError();
    setMessage(entry.message);
    setLanguage(entry.result.language);
    setResult(entry.result);
    setError(null);
    setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleClearHistory = () => {
    setHistory([]);
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handleCreateVideoFromResult = (entryResult: AnalysisResult) => {
    const isScam = entryResult.verdict === 'SCAM';
    const theme: VideoThemeId = isScam ? 'crimson-alert' : 'emerald-guard';
    const composedText = [
      `${entryResult.resultLabel}: ${entryResult.verdictText}${entryResult.scamType ? ` (${entryResult.scamType})` : ''}.`,
      entryResult.reason,
      entryResult.advice,
    ].join(' ');

    const nowId = Date.now();
    const storyboard: VideoStoryboard = {
      title: isScam
        ? entryResult.scamType || `${entryResult.verdictText}`
        : `${entryResult.verdictText}`,
      language: entryResult.language,
      suggestedTheme: theme,
      scenes: [
        {
          id: `res-${nowId}-0`,
          badge: entryResult.resultLabel || (isScam ? 'WARNING' : 'SAFE'),
          headline: entryResult.verdictText,
          caption: isScam && entryResult.scamType ? entryResult.scamType : entryResult.language,
          durationSec: 3,
        },
        {
          id: `res-${nowId}-1`,
          badge: entryResult.reasonLabel || 'REASON',
          headline: isScam ? 'Why This Looks Risky' : 'Why It Looks Safe',
          caption: entryResult.reason,
          durationSec: 5,
        },
        {
          id: `res-${nowId}-2`,
          badge: entryResult.adviceLabel || 'ADVICE',
          headline: isScam ? 'Stay Protected' : 'Stay Alert Online',
          caption: entryResult.advice,
          durationSec: 5,
        },
      ],
    };

    setVideoSeed({
      key: nowId,
      text: composedText,
      language: entryResult.language,
      theme,
      storyboard,
    });
    setActiveTab('video');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    stopListening();
    clearSpeechError();

    const trimmed = message.trim();
    if (!trimmed) {
      setError('Please paste or speak a message, email, or link first.');
      textareaRef.current?.focus();
      return;
    }

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, language }),
      });

      const rawBody = await response.text();
      let payload: (AnalysisResult & { error?: string }) | null = null;
      if (rawBody) {
        try {
          payload = JSON.parse(rawBody) as AnalysisResult & { error?: string };
        } catch {
          payload = null;
        }
      }

      if (!response.ok) {
        throw new Error(
          payload?.error ||
            `Could not reach the analysis service (HTTP ${response.status}). Please try again in a moment.`,
        );
      }

      if (!payload || (payload.verdict !== 'SCAM' && payload.verdict !== 'SAFE')) {
        throw new Error('The server returned an unexpected response. Please try again in a moment.');
      }

      setResult(payload);

      const newEntry: HistoryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        message: trimmed,
        result: payload,
        checkedAt: Date.now(),
      };
      setHistory((prev) => {
        const updated = [newEntry, ...prev].slice(0, MAX_HISTORY_ITEMS);
        saveHistory(updated);
        return updated;
      });

      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while checking the message. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#071426] text-slate-50">
      <header className="w-full border-b border-[#1A3356]/80 bg-[#071426]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 sm:gap-8 px-4 py-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab('checker')}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-400 rounded-md"
          >
            <ShieldCheck className="h-6 w-6 text-emerald-400" aria-hidden="true" />
            AI Scam Detector
          </button>

          <nav className="flex items-center gap-2 sm:gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('checker')}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'checker'
                  ? 'bg-white/10 text-white'
                  : 'text-[#B8CBE0] hover:text-white'
              }`}
            >
              Message Checker
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('video')}
              className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'video'
                  ? 'bg-white/10 text-white'
                  : 'text-[#B8CBE0] hover:text-white'
              }`}
            >
              <Film className="h-4 w-4 text-sky-300" aria-hidden="true" />
              Video Studio
            </button>
            <a
              href="#scam-types"
              onClick={() => setActiveTab('checker')}
              className="hidden md:inline-block text-[#B8CBE0] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Scam Types
            </a>
          </nav>

          <button
            type="button"
            onClick={() => {
              if (activeTab === 'checker') {
                setActiveTab('video');
              } else {
                setActiveTab('checker');
                setTimeout(() => {
                  textareaRef.current?.focus();
                  textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 40);
              }
            }}
            className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
          >
            {activeTab === 'checker' ? (
              <>
                <Film className="h-4 w-4" aria-hidden="true" />
                Create Video
              </>
            ) : (
              'Check Message'
            )}
          </button>
        </div>
      </header>

      <main id="top" className="flex-1 w-full">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
          {activeTab === 'video' ? (
            <VideoStudio
              initialText={videoSeed.text}
              initialLanguage={videoSeed.language}
              initialTheme={videoSeed.theme}
              initialStoryboard={videoSeed.storyboard}
              seedKey={videoSeed.key}
            />
          ) : (
            <>
              <div className="max-w-3xl mb-8 sm:mb-10">
                <h1 className="text-[clamp(2rem,4.5vw,3.25rem)] font-extrabold tracking-tight text-white leading-[1.12]">
                  AI Scam Detector
                </h1>
                <p className="mt-3 text-lg sm:text-xl text-[#C2D4E8] leading-relaxed max-w-2xl">
                  Paste any suspicious message or link. AI will tell you if it is a scam or safe.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div id="checker" className="lg:col-span-8 space-y-6">
              <form
                onSubmit={handleSubmit}
                className="rounded-2xl bg-[#0F2340] border border-[#224069] p-5 sm:p-7 shadow-2xl shadow-black/25 space-y-6"
              >
                <div>
                  <label
                    htmlFor="language-select"
                    className="flex items-center gap-2 text-sm sm:text-base font-semibold text-white mb-2.5"
                  >
                    <Globe className="h-4 w-4 text-sky-300" aria-hidden="true" />
                    Choose Your Language
                  </label>
                  <div className="relative">
                    <select
                      id="language-select"
                      value={language}
                      onChange={(e) => {
                        stopListening();
                        clearSpeechError();
                        setLanguage(e.target.value as SupportedLanguage);
                        setError(null);
                      }}
                      className="w-full min-h-[52px] appearance-none rounded-xl bg-[#09182E] border border-[#2A4C7C] px-4 pr-11 py-3 text-base font-medium text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/35 transition-colors cursor-pointer"
                    >
                      {SUPPORTED_LANGUAGES.map((lang) => (
                        <option key={lang} value={lang} className="bg-[#09182E] text-white">
                          {lang}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-[#9DB7D4]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 text-xs sm:text-sm text-[#9DB7D4]">
                    The result will be shown only in {language}.
                  </p>
                </div>

                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-2.5">
                    <label
                      htmlFor="message-input"
                      className="text-sm sm:text-base font-semibold text-white"
                    >
                      Suspicious Message, Email, or Link
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTryScamExample}
                        className="min-h-[40px] sm:min-h-[38px] rounded-lg border border-red-400/40 bg-red-500/15 px-3.5 py-2 text-xs sm:text-sm font-medium text-red-100 hover:bg-red-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
                      >
                        Try Scam Example
                      </button>
                      <button
                        type="button"
                        onClick={handleTrySafeExample}
                        className="min-h-[40px] sm:min-h-[38px] rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs sm:text-sm font-medium text-emerald-100 hover:bg-emerald-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
                      >
                        Try Safe Example
                      </button>
                    </div>
                  </div>

                  <div className="flex items-stretch gap-2.5">
                    <div className="relative flex-1 min-w-0">
                      <textarea
                        ref={textareaRef}
                        id="message-input"
                        value={message}
                        onChange={(e) => {
                          setMessage(e.target.value);
                          if (error) setError(null);
                        }}
                        rows={6}
                        maxLength={MAX_CHARS}
                        placeholder="Paste SMS, WhatsApp text, email, job offer, or website link here..."
                        className="w-full h-full min-h-[180px] rounded-xl bg-[#09182E] border border-[#2A4C7C] p-4 pr-11 text-base sm:text-[17px] leading-relaxed text-white placeholder:text-[#7E9BBE] focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/35 transition-colors resize-y"
                      />
                      {message ? (
                        <button
                          type="button"
                          onClick={handleClear}
                          aria-label="Clear message"
                          className="absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-lg text-[#9DB7D4] hover:bg-white/10 hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={toggleListening}
                      disabled={!isSpeechSupported}
                      aria-label={isListening ? 'Stop voice input' : 'Speak your message'}
                      aria-pressed={isListening}
                      title={
                        !isSpeechSupported
                          ? 'Voice input is not supported in this browser'
                          : isListening
                            ? 'Tap to stop recording'
                            : `Speak message (${language})`
                      }
                      className={`shrink-0 w-[68px] sm:w-[80px] min-h-[180px] flex flex-col items-center justify-center gap-2 rounded-xl border px-2 py-4 text-xs font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:opacity-45 disabled:cursor-not-allowed ${
                        isListening
                          ? 'bg-red-600/25 border-red-400 text-red-100 ring-2 ring-red-400/40'
                          : 'bg-[#09182E] border-[#2A4C7C] text-sky-200 hover:bg-[#12294A] hover:border-sky-400/70 hover:text-white'
                      }`}
                    >
                      {isListening ? (
                        <>
                          <MicOff className="h-6 w-6 text-red-300" aria-hidden="true" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Mic className="h-6 w-6" aria-hidden="true" />
                          <span>Speak</span>
                        </>
                      )}
                    </button>
                  </div>

                  {isListening ? (
                    <div
                      aria-live="polite"
                      className="mt-2.5 flex items-start gap-2 rounded-xl border border-red-400/35 bg-red-950/35 px-3.5 py-2.5 text-sm text-red-100"
                    >
                      <span
                        className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-red-400 animate-pulse"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words">
                        {interimText ? (
                          <>Listening: &ldquo;{interimText}&rdquo;</>
                        ) : (
                          <>Listening in {language}... speak your message clearly.</>
                        )}
                      </span>
                    </div>
                  ) : null}

                  {speechError ? (
                    <div
                      role="alert"
                      className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-amber-400/40 bg-amber-950/40 px-3.5 py-2.5 text-sm text-amber-100"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
                      <span>{speechError}</span>
                    </div>
                  ) : null}

                  <div className="mt-2 flex items-center justify-between gap-4 text-xs sm:text-sm text-[#9DB7D4]">
                    <span>Last 5 checks are saved only on this device.</span>
                    <span className="tabular-nums shrink-0">
                      {message.length}/{MAX_CHARS}
                    </span>
                  </div>
                </div>

                {error ? (
                  <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-red-400/45 bg-red-950/55 px-4 py-3.5 text-sm sm:text-base text-red-100"
                  >
                    <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-300" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full min-h-[58px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed px-6 py-4 text-lg font-bold text-white shadow-lg shadow-emerald-950/50 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                      Checking Message...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                      Check Now
                    </>
                  )}
                </button>
              </form>

              <div ref={resultRef}>
                {result ? (
                  <ResultCard
                    result={result}
                    onCheckAnother={handleCheckAnother}
                    onCreateVideo={() => handleCreateVideoFromResult(result)}
                  />
                ) : null}
              </div>

              <HistoryLog
                entries={history}
                onSelectEntry={handleSelectHistoryEntry}
                onClearHistory={handleClearHistory}
              />
            </div>

            <aside
              id="scam-types"
              className="lg:col-span-4 rounded-2xl bg-[#0C1D36] border border-[#1E3A61] p-5 sm:p-6"
            >
              <h2 className="text-lg font-bold text-white">
                Scams We Check For
              </h2>
              <p className="mt-1.5 text-sm text-[#A6BFD9] leading-relaxed">
                Paste suspicious texts, emails, or links from anywhere in the world.
              </p>

              <ul className="mt-5 divide-y divide-[#1D3659]">
                {SCAM_CATEGORIES.map((category) => (
                  <li key={category.name} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold text-slate-100">
                      {category.name}
                    </p>
                    <p className="mt-0.5 text-xs sm:text-sm text-[#9DB7D4] leading-snug">
                      {category.description}
                    </p>
                  </li>
                ))}
              </ul>
            </aside>
              </div>
            </>
          )}
        </div>
      </main>

      <footer className="w-full border-t border-[#1A3356]/80 bg-[#061020]">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-[#A6BFD9]">
          <p className="font-medium text-slate-200">
            Works worldwide in your own language.
          </p>
          <p className="text-xs sm:text-sm text-[#8CA8C8]">
            Created by <span className="font-semibold text-slate-200">Aleeza Fayaz Abbasi</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
