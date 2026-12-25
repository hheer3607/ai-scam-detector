export type SupportedLanguage =
  | 'English'
  | 'Roman Urdu'
  | 'Urdu'
  | 'Pashto'
  | 'Arabic'
  | 'Hindi'
  | 'Spanish'
  | 'French';

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  'English',
  'Roman Urdu',
  'Urdu',
  'Pashto',
  'Arabic',
  'Hindi',
  'Spanish',
  'French',
];

export const RTL_LANGUAGES: ReadonlySet<SupportedLanguage> = new Set([
  'Urdu',
  'Pashto',
  'Arabic',
]);

export const SPEECH_LANG_MAP: Record<SupportedLanguage, string> = {
  English: 'en-US',
  'Roman Urdu': 'ur-PK',
  Urdu: 'ur-PK',
  Pashto: 'ps-AF',
  Arabic: 'ar-SA',
  Hindi: 'hi-IN',
  Spanish: 'es-ES',
  French: 'fr-FR',
};

export interface AnalysisResult {
  verdict: 'SCAM' | 'SAFE';
  resultLabel: string;
  verdictText: string;
  reasonLabel: string;
  reason: string;
  adviceLabel: string;
  advice: string;
  scamType: string;
  language: SupportedLanguage;
  riskLevel?: 'High' | 'Medium' | 'Low';
  score?: number;
  reasons?: string[];
  note?: string;
  usedFallback?: boolean;
}

export interface HistoryEntry {
  id: string;
  message: string;
  result: AnalysisResult;
  checkedAt: number;
}

export type VideoAspectRatio = '16:9' | '9:16';

export type VideoThemeId = 'emerald-guard' | 'ocean-studio' | 'amber-spotlight' | 'crimson-alert';

export interface VideoScene {
  id: string;
  badge: string;
  headline: string;
  caption: string;
  durationSec: number;
}

export interface VideoStoryboard {
  title: string;
  language: SupportedLanguage;
  suggestedTheme: VideoThemeId;
  scenes: VideoScene[];
}

export interface VideoThemeConfig {
  id: VideoThemeId;
  name: string;
  bgStart: string;
  bgEnd: string;
  glowA: string;
  glowB: string;
  accent: string;
  accentSoft: string;
  textPrimary: string;
  textSecondary: string;
  badgeText: string;
}
