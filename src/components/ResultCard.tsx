import { useState } from 'react';
import { Check, Copy, Film, RotateCcw, Share2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { RTL_LANGUAGES } from '../types';
import type { AnalysisResult } from '../types';

interface ResultCardProps {
  result: AnalysisResult;
  onCheckAnother: () => void;
  onCreateVideo?: () => void;
}

function getScriptClass(language: AnalysisResult['language']): string {
  if (language === 'Urdu') return 'lang-result-urdu';
  if (language === 'Arabic' || language === 'Pashto') return 'lang-result-arabic';
  if (language === 'Hindi') return 'lang-result-devanagari';
  return '';
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy
  }

  try {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', 'true');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    helper.style.pointerEvents = 'none';
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(helper);
    return ok;
  } catch {
    return false;
  }
}

export function ResultCard({ result, onCheckAnother, onCreateVideo }: ResultCardProps) {
  const [copied, setCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<'shared' | 'copied' | null>(null);

  const isScam = result.verdict === 'SCAM';
  const isRtl = RTL_LANGUAGES.has(result.language);
  const scriptClass = getScriptClass(result.language);

  const buildSummaryText = (includeHeader: boolean): string => {
    const lines = [
      ...(includeHeader ? ['AI Scam Detector'] : []),
      `${result.resultLabel}: ${result.verdictText}`,
      ...(result.riskLevel && typeof result.score === 'number'
        ? [`Risk: ${result.riskLevel} (${result.score}/100)`]
        : []),
      ...(isScam && result.scamType ? [result.scamType] : []),
      `${result.reasonLabel}: ${result.reason}`,
      `${result.adviceLabel}: ${result.advice}`,
      ...(result.note ? [result.note] : []),
    ];
    return lines.join('\n\n');
  };

  const handleCopy = async () => {
    const ok = await copyTextSafely(buildSummaryText(false));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShare = async () => {
    const summary = buildSummaryText(true);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'AI Scam Detector',
          text: summary,
        });
        setShareFeedback('shared');
        setTimeout(() => setShareFeedback(null), 2200);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        // Fall back to copying summary to clipboard
      }
    }

    const ok = await copyTextSafely(summary);
    if (ok) {
      setShareFeedback('copied');
      setTimeout(() => setShareFeedback(null), 2200);
    }
  };

  return (
    <section
      aria-live="polite"
      className={`animate-result-in rounded-2xl border p-6 sm:p-8 shadow-xl ${
        isScam
          ? 'bg-[#3B0D14] border-[#DC2626]/70 text-[#FFF5F5]'
          : 'bg-[#093221] border-[#16A34A]/70 text-[#F2FFF7]'
      }`}
    >
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className={`space-y-6 ${isRtl ? 'text-right' : 'text-left'} ${scriptClass}`}
      >
        <div
          className={`flex items-start gap-4 pb-5 border-b ${
            isScam ? 'border-red-400/25' : 'border-emerald-400/25'
          }`}
        >
          <div
            className={`shrink-0 flex h-12 w-12 items-center justify-center rounded-xl ${
              isScam
                ? 'bg-red-600/30 text-red-100'
                : 'bg-emerald-600/30 text-emerald-100'
            }`}
          >
            {isScam ? (
              <ShieldAlert className="h-7 w-7" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-7 w-7" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p
              className={`text-sm font-semibold ${
                isScam ? 'text-red-200' : 'text-emerald-200'
              }`}
            >
              {result.resultLabel}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {result.verdictText}
            </h2>
            {isScam && result.scamType ? (
              <p className="mt-1.5 text-sm text-red-100/90">
                {result.scamType}
              </p>
            ) : null}
            {result.riskLevel && typeof result.score === 'number' ? (
              <p
                dir="ltr"
                className={`mt-1.5 text-xs sm:text-sm font-medium tabular-nums ${
                  isScam ? 'text-red-200/90' : 'text-emerald-200/90'
                }`}
              >
                Risk: {result.riskLevel} · Score: {result.score}/100
              </p>
            ) : null}
            {result.note ? (
              <p
                dir="ltr"
                className={`mt-2 inline-block rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  isScam
                    ? 'border-amber-300/35 bg-amber-950/45 text-amber-100'
                    : 'border-amber-300/35 bg-amber-950/35 text-amber-100'
                }`}
              >
                {result.note}
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <h3
              className={`text-sm font-semibold ${
                isScam ? 'text-red-200' : 'text-emerald-200'
              }`}
            >
              {result.reasonLabel}
            </h3>
            <p className="mt-1.5 text-base sm:text-[17px] text-white/95 leading-relaxed whitespace-pre-line">
              {result.reason}
            </p>
          </div>

          <div
            className={`pt-5 border-t ${
              isScam ? 'border-red-400/25' : 'border-emerald-400/25'
            }`}
          >
            <h3
              className={`text-sm font-semibold ${
                isScam ? 'text-red-200' : 'text-emerald-200'
              }`}
            >
              {result.adviceLabel}
            </h3>
            <p className="mt-1.5 text-base sm:text-[17px] text-white/95 leading-relaxed whitespace-pre-line">
              {result.advice}
            </p>
          </div>
        </div>
      </div>

      <div
        className={`mt-7 pt-5 border-t flex flex-col sm:flex-row sm:flex-wrap gap-3 ${
          isScam ? 'border-red-400/25' : 'border-emerald-400/25'
        }`}
      >
        <button
          type="button"
          onClick={handleShare}
          className={`min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
            isScam
              ? 'bg-red-600 text-white hover:bg-red-500'
              : 'bg-emerald-600 text-white hover:bg-emerald-500'
          }`}
        >
          {shareFeedback ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              {shareFeedback === 'shared' ? 'Shared!' : 'Summary Copied!'}
            </>
          ) : (
            <>
              <Share2 className="h-4 w-4" aria-hidden="true" />
              Share Result
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className={`min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
            isScam
              ? 'bg-red-950/60 text-red-50 hover:bg-red-950/85 border border-red-400/35'
              : 'bg-emerald-950/60 text-emerald-50 hover:bg-emerald-950/85 border border-emerald-400/35'
          }`}
        >
          {copied ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copy Result
            </>
          )}
        </button>

        {onCreateVideo ? (
          <button
            type="button"
            onClick={onCreateVideo}
            className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-5 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Film className="h-4 w-4" aria-hidden="true" />
            Make Alert Video
          </button>
        ) : null}

        <button
          type="button"
          onClick={onCheckAnother}
          className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-5 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Check Another Message
        </button>
      </div>
    </section>
  );
}
