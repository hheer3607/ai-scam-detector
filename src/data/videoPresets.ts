import type { VideoThemeConfig, VideoThemeId } from '../types';

export const VIDEO_THEMES: Record<VideoThemeId, VideoThemeConfig> = {
  'emerald-guard': {
    id: 'emerald-guard',
    name: 'Emerald Guard',
    bgStart: '#061A2B',
    bgEnd: '#063226',
    glowA: 'rgba(16, 185, 129, 0.34)',
    glowB: 'rgba(56, 189, 248, 0.22)',
    accent: '#34D399',
    accentSoft: 'rgba(52, 211, 153, 0.16)',
    textPrimary: '#F8FAFC',
    textSecondary: '#C7E7DB',
    badgeText: '#A7F3D0',
  },
  'ocean-studio': {
    id: 'ocean-studio',
    name: 'Ocean Studio',
    bgStart: '#071426',
    bgEnd: '#102A54',
    glowA: 'rgba(56, 189, 248, 0.34)',
    glowB: 'rgba(99, 102, 241, 0.26)',
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    textPrimary: '#F8FAFC',
    textSecondary: '#C7DDF5',
    badgeText: '#BAE6FD',
  },
  'amber-spotlight': {
    id: 'amber-spotlight',
    name: 'Amber Spotlight',
    bgStart: '#1B1410',
    bgEnd: '#331F0E',
    glowA: 'rgba(245, 158, 11, 0.32)',
    glowB: 'rgba(251, 113, 133, 0.18)',
    accent: '#FBBF24',
    accentSoft: 'rgba(251, 191, 36, 0.16)',
    textPrimary: '#FFFBEB',
    textSecondary: '#FDE6C4',
    badgeText: '#FDE68A',
  },
  'crimson-alert': {
    id: 'crimson-alert',
    name: 'Alert Red',
    bgStart: '#1F0A10',
    bgEnd: '#3E0E18',
    glowA: 'rgba(239, 68, 68, 0.36)',
    glowB: 'rgba(249, 115, 22, 0.2)',
    accent: '#F87171',
    accentSoft: 'rgba(248, 113, 113, 0.18)',
    textPrimary: '#FFF5F5',
    textSecondary: '#FAD1D1',
    badgeText: '#FECACA',
  },
};

export const VIDEO_THEME_LIST: VideoThemeConfig[] = [
  VIDEO_THEMES['emerald-guard'],
  VIDEO_THEMES['ocean-studio'],
  VIDEO_THEMES['amber-spotlight'],
  VIDEO_THEMES['crimson-alert'],
];

export interface VideoSamplePrompt {
  id: string;
  label: string;
  theme: VideoThemeId;
  text: string;
}

export const VIDEO_SAMPLE_PROMPTS: VideoSamplePrompt[] = [
  {
    id: 'product',
    label: 'Product Description',
    theme: 'ocean-studio',
    text: 'Meet AeroMug: a self-heating ceramic travel mug that keeps coffee at 140°F for up to 6 hours. Spill-proof lid, USB-C fast charging dock, and minimalist matte finishes in Obsidian, Fog, and Sage. Pre-orders open today with free shipping.',
  },
  {
    id: 'blog',
    label: 'Blog Post',
    theme: 'emerald-guard',
    text: 'How to spot a phishing link in 5 seconds: First, slow down—scammers always create fake urgency. Second, hover or press and hold the link to read the real domain name. Third, never type a password or OTP from an SMS link; open the official app directly instead.',
  },
  {
    id: 'script',
    label: 'Short Script',
    theme: 'amber-spotlight',
    text: 'Opening shot: your phone buzzes with a fake delivery fee text. Scene two: explain that real couriers never ask for card details over a shortened link. Final callout: share this clip with family so everyone stays one step ahead of scammers.',
  },
];
