import { useState } from 'react';
import {
  ChevronDown,
  History,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { RTL_LANGUAGES } from '../types';
import type { HistoryEntry } from '../types';

interface HistoryLogProps {
  entries: HistoryEntry[];
  onSelectEntry: (entry: HistoryEntry) => void;
  onClearHistory: () => void;
}

function formatTimestamp(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

export function HistoryLog({
  entries,
  onSelectEntry,
  onClearHistory,
}: HistoryLogProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (entries.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Recent checks history"
      className="rounded-2xl bg-[#0C1D36] border border-[#1E3A61] overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="history-log-panel"
        className="w-full min-h-[56px] flex items-center justify-between gap-4 px-5 py-4 sm:px-6 text-left hover:bg-[#122747]/70 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-sky-400"
      >
        <div className="flex items-center gap-3 min-w-0">
          <History className="h-5 w-5 text-sky-300 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <span className="text-base font-semibold text-white">
              Recent Checks
            </span>
            <span className="ml-2 text-sm text-[#9DB7D4] tabular-nums">
              {entries.length} / 5
            </span>
          </div>
        </div>

        <ChevronDown
          className={`h-5 w-5 text-[#9DB7D4] shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen ? (
        <div
          id="history-log-panel"
          className="border-t border-[#1D3659]"
        >
          <ul className="divide-y divide-[#1D3659]">
            {entries.map((entry) => {
              const isScam = entry.result.verdict === 'SCAM';
              const isRtl = RTL_LANGUAGES.has(entry.result.language);

              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => onSelectEntry(entry)}
                    className="w-full px-5 py-4 sm:px-6 flex items-start gap-3.5 text-left hover:bg-[#13294B] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-sky-400"
                  >
                    <div
                      className={`mt-0.5 shrink-0 flex h-9 w-9 items-center justify-center rounded-lg ${
                        isScam
                          ? 'bg-red-500/20 text-red-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {isScam ? (
                        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm">
                        <span
                          dir={isRtl ? 'rtl' : 'ltr'}
                          className={`font-semibold ${
                            isScam ? 'text-red-300' : 'text-emerald-300'
                          }`}
                        >
                          {entry.result.verdictText}
                        </span>
                        <span className="text-[#6F8CAD]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#A6BFD9]">
                          {entry.result.language}
                        </span>
                        <span className="text-[#6F8CAD]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#8CA8C8] tabular-nums">
                          {formatTimestamp(entry.checkedAt)}
                        </span>
                      </div>

                      <p className="text-sm text-slate-200 line-clamp-2 break-words leading-snug">
                        {entry.message}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center justify-between gap-4 border-t border-[#1D3659] bg-[#09182E]/60 px-5 py-3 sm:px-6">
            <span className="text-xs text-[#8CA8C8]">
              Stored only in this browser.
            </span>
            <button
              type="button"
              onClick={onClearHistory}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/15 hover:text-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear History
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
