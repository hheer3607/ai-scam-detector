import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  ChevronDown,
  Download,
  Film,
  Globe,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { VIDEO_SAMPLE_PROMPTS, VIDEO_THEMES, VIDEO_THEME_LIST } from '../data/videoPresets';
import {
  getCanvasDimensions,
  getTotalDurationSec,
  renderStoryboardToVideo,
  renderVideoFrame,
  splitTextLocallyToStoryboard,
} from '../lib/videoRenderer';
import type { RenderedVideoResult } from '../lib/videoRenderer';
import { SUPPORTED_LANGUAGES } from '../types';
import type {
  SupportedLanguage,
  VideoAspectRatio,
  VideoScene,
  VideoStoryboard,
  VideoThemeId,
} from '../types';

const MAX_SOURCE_CHARS = 8000;

interface VideoStudioProps {
  initialText?: string;
  initialLanguage?: SupportedLanguage;
  initialTheme?: VideoThemeId;
  initialStoryboard?: VideoStoryboard | null;
  seedKey?: number;
}

export function VideoStudio({
  initialText = '',
  initialLanguage = 'English',
  initialTheme = 'ocean-studio',
  initialStoryboard = null,
  seedKey = 0,
}: VideoStudioProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [sourceText, setSourceText] = useState<string>(initialText);
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [themeId, setThemeId] = useState<VideoThemeId>(initialTheme);
  const [includeAudio, setIncludeAudio] = useState(true);

  const [videoTitle, setVideoTitle] = useState<string>(
    initialStoryboard?.title || 'Short Video Clip',
  );
  const [scenes, setScenes] = useState<VideoScene[]>(
    initialStoryboard?.scenes || [],
  );

  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);

  // Live canvas preview state
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playStartRef = useRef<number>(0);
  const playheadRef = useRef<number>(0);
  const rafRef = useRef<number>(0);

  // Video export state
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [exportedVideo, setExportedVideo] = useState<RenderedVideoResult | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const exportSectionRef = useRef<HTMLDivElement | null>(null);

  const theme = VIDEO_THEMES[themeId];
  const totalDurationSec = useMemo(() => getTotalDurationSec(scenes), [scenes]);
  const canvasDims = useMemo(() => getCanvasDimensions(aspectRatio), [aspectRatio]);

  // Revoke object URL on replacement or unmount
  useEffect(() => {
    return () => {
      if (exportedVideo?.url) {
        URL.revokeObjectURL(exportedVideo.url);
      }
    };
  }, [exportedVideo]);

  // Abort ongoing export on unmount
  useEffect(() => {
    return () => {
      exportAbortRef.current?.abort();
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Apply external seed when sent from Message Checker (ResultCard)
  useEffect(() => {
    if (seedKey === 0) return;
    setLanguage(initialLanguage);
    setSourceText(initialText);
    setThemeId(initialTheme);
    setScriptError(null);
    setRenderError(null);
    setExportedVideo((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    if (initialStoryboard && initialStoryboard.scenes.length > 0) {
      setVideoTitle(initialStoryboard.title);
      setScenes(initialStoryboard.scenes);
      setPlayheadSec(0);
      playheadRef.current = 0;
      setIsPlaying(true);
    }
  }, [seedKey, initialLanguage, initialText, initialTheme, initialStoryboard]);

  const drawCurrentFrame = useCallback(
    (timeSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderVideoFrame(ctx, {
        width: canvasDims.width,
        height: canvasDims.height,
        scenes,
        title: videoTitle,
        theme,
        language,
        elapsedSec: timeSec,
      });
    },
    [canvasDims.height, canvasDims.width, language, scenes, theme, videoTitle],
  );

  // Redraw static frame when visual settings or scenes change
  useEffect(() => {
    if (scenes.length === 0) return;
    const clamped = Math.min(playheadRef.current, Math.max(0, totalDurationSec - 0.05));
    playheadRef.current = clamped;
    drawCurrentFrame(clamped);
  }, [drawCurrentFrame, scenes.length, totalDurationSec]);

  // Playback animation loop
  useEffect(() => {
    if (!isPlaying || scenes.length === 0) {
      cancelAnimationFrame(rafRef.current);
      return;
    }

    const total = Math.max(1, totalDurationSec);
    if (playheadRef.current >= total - 0.05) {
      playheadRef.current = 0;
      setPlayheadSec(0);
    }
    playStartRef.current = performance.now() - playheadRef.current * 1000;

    const tick = (nowMs: number) => {
      const elapsed = (nowMs - playStartRef.current) / 1000;
      if (elapsed >= total) {
        playheadRef.current = total;
        setPlayheadSec(total);
        drawCurrentFrame(total);
        setIsPlaying(false);
        return;
      }
      playheadRef.current = elapsed;
      setPlayheadSec(elapsed);
      drawCurrentFrame(elapsed);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [drawCurrentFrame, isPlaying, scenes.length, totalDurationSec]);

  const applyStoryboard = (storyboard: VideoStoryboard) => {
    setVideoTitle(storyboard.title);
    setScenes(storyboard.scenes);
    setThemeId(storyboard.suggestedTheme);
    setPlayheadSec(0);
    playheadRef.current = 0;
    setIsPlaying(true);
    setRenderError(null);
    setExportedVideo((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const handleLoadSample = (sampleId: string) => {
    const sample = VIDEO_SAMPLE_PROMPTS.find((item) => item.id === sampleId);
    if (!sample) return;
    setSourceText(sample.text);
    setThemeId(sample.theme);
    setScriptError(null);
  };

  const handleSplitLocally = () => {
    const trimmed = sourceText.trim();
    if (!trimmed) {
      setScriptError('Please paste a blog post, script, or product description first.');
      return;
    }
    setScriptError(null);
    const localBoard = splitTextLocallyToStoryboard(trimmed, language, themeId);
    applyStoryboard(localBoard);
  };

  const handleGenerateStoryboard = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = sourceText.trim();
    if (!trimmed) {
      setScriptError('Please paste a blog post, script, or product description first.');
      return;
    }

    setIsGeneratingScript(true);
    setScriptError(null);
    setIsPlaying(false);

    try {
      const response = await fetch('/api/video-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed, language }),
      });

      const rawBody = await response.text();
      let payload: (VideoStoryboard & { error?: string }) | null = null;
      if (rawBody) {
        try {
          payload = JSON.parse(rawBody) as VideoStoryboard & { error?: string };
        } catch {
          payload = null;
        }
      }

      if (!response.ok) {
        throw new Error(
          payload?.error ||
            `Could not generate storyboard (HTTP ${response.status}). Please retry or use "Split Locally".`,
        );
      }

      if (!payload || !Array.isArray(payload.scenes) || payload.scenes.length === 0) {
        throw new Error('The server returned an empty storyboard. Please retry or use "Split Locally".');
      }

      applyStoryboard(payload);
    } catch (err) {
      setScriptError(
        err instanceof Error
          ? err.message
          : 'Could not generate AI storyboard right now. Try "Split Locally" to build scenes right away.',
      );
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handleUpdateScene = (id: string, patch: Partial<VideoScene>) => {
    setScenes((prev) =>
      prev.map((scene) => (scene.id === id ? { ...scene, ...patch } : scene)),
    );
    setExportedVideo((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const handleAddScene = () => {
    if (scenes.length >= 8) return;
    setScenes((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        badge: `SCENE 0${prev.length + 1}`,
        headline: 'New scene headline',
        caption: 'Add a short supporting line for this slide.',
        durationSec: 4,
      },
    ]);
  };

  const handleRemoveScene = (id: string) => {
    if (scenes.length <= 1) return;
    setScenes((prev) => prev.filter((scene) => scene.id !== id));
    setPlayheadSec(0);
    playheadRef.current = 0;
  };

  const handleRenderVideo = async () => {
    if (scenes.length === 0 || isRendering) return;
    setIsPlaying(false);
    setIsRendering(true);
    setRenderProgress(0);
    setRenderError(null);
    setExportedVideo((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });

    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const rendered = await renderStoryboardToVideo({
        scenes,
        title: videoTitle,
        theme,
        language,
        aspectRatio,
        includeAudio,
        signal: controller.signal,
        onProgress: (p) => setRenderProgress(Math.max(0, Math.min(1, p))),
      });
      setExportedVideo(rendered);
      setTimeout(() => {
        exportSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setRenderError(
        err instanceof Error
          ? err.message
          : 'Failed to export video clip. Please try again.',
      );
    } finally {
      setIsRendering(false);
      setRenderProgress(0);
      exportAbortRef.current = null;
    }
  };

  const handleCancelRender = () => {
    exportAbortRef.current?.abort();
  };

  const handleScrub = (nextValue: number) => {
    setIsPlaying(false);
    playheadRef.current = nextValue;
    setPlayheadSec(nextValue);
    drawCurrentFrame(nextValue);
  };

  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <h1 className="text-[clamp(2rem,4.2vw,3.1rem)] font-extrabold tracking-tight text-white leading-[1.12]">
          Text to Video Studio
        </h1>
        <p className="mt-3 text-lg sm:text-xl text-[#C2D4E8] leading-relaxed max-w-2xl">
          Turn blog posts, scripts, product descriptions, or scam warnings into short animated video clips right in your browser.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: text input + storyboard builder */}
        <div className="lg:col-span-6 space-y-6">
          <form
            onSubmit={handleGenerateStoryboard}
            className="rounded-2xl bg-[#0F2340] border border-[#224069] p-5 sm:p-7 shadow-2xl shadow-black/25 space-y-5"
          >
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 mb-2.5">
                <label
                  htmlFor="video-source-text"
                  className="text-sm sm:text-base font-semibold text-white"
                >
                  Blog Post, Script, or Product Description
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {VIDEO_SAMPLE_PROMPTS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleLoadSample(sample.id)}
                      className="min-h-[34px] rounded-lg border border-sky-400/35 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-100 hover:bg-sky-500/20 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                id="video-source-text"
                value={sourceText}
                onChange={(e) => {
                  setSourceText(e.target.value);
                  if (scriptError) setScriptError(null);
                }}
                rows={6}
                maxLength={MAX_SOURCE_CHARS}
                placeholder="Paste a blog post, video script, product launch note, or safety alert..."
                className="w-full min-h-[160px] rounded-xl bg-[#09182E] border border-[#2A4C7C] p-4 text-base leading-relaxed text-white placeholder:text-[#7E9BBE] focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/35 transition-colors resize-y"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-[#9DB7D4]">
                <span>Rendered free locally as animated WebM clips.</span>
                <span className="tabular-nums">
                  {sourceText.length}/{MAX_SOURCE_CHARS}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="video-lang-select"
                  className="flex items-center gap-1.5 text-sm font-semibold text-white mb-2"
                >
                  <Globe className="h-4 w-4 text-sky-300" aria-hidden="true" />
                  Video Language
                </label>
                <div className="relative">
                  <select
                    id="video-lang-select"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                    className="w-full min-h-[46px] appearance-none rounded-xl bg-[#09182E] border border-[#2A4C7C] px-3.5 pr-10 py-2.5 text-sm font-medium text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/35 cursor-pointer"
                  >
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang} className="bg-[#09182E] text-white">
                        {lang}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9DB7D4]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-white mb-2">
                  Format
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['16:9', '9:16'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setAspectRatio(ratio)}
                      className={`min-h-[46px] rounded-xl border px-3 text-sm font-semibold transition-colors cursor-pointer ${
                        aspectRatio === ratio
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : 'bg-[#09182E] border-[#2A4C7C] text-[#A6BFD9] hover:text-white'
                      }`}
                    >
                      {ratio === '16:9' ? '16:9 Wide' : '9:16 Reel'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-white mb-2">
                Visual Theme
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {VIDEO_THEME_LIST.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setThemeId(item.id)}
                    className={`min-h-[44px] flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      themeId === item.id
                        ? 'bg-white/10 border-white/70 text-white'
                        : 'bg-[#09182E] border-[#2A4C7C] text-[#B8CBE0] hover:border-sky-400/60 hover:text-white'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full shrink-0 border border-white/25"
                      style={{ backgroundColor: item.accent }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl bg-[#09182E] border border-[#224069] px-4 py-3">
              <div className="flex items-center gap-2.5 text-sm font-medium text-slate-100">
                {includeAudio ? (
                  <Volume2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#9DB7D4]" aria-hidden="true" />
                )}
                <span>Soft ambient background audio</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={includeAudio}
                onClick={() => setIncludeAudio((prev) => !prev)}
                className={`relative h-7 w-12 rounded-full transition-colors cursor-pointer shrink-0 ${
                  includeAudio ? 'bg-emerald-600' : 'bg-[#224069]'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    includeAudio ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {scriptError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-amber-400/45 bg-amber-950/45 px-4 py-3 text-sm text-amber-100"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
                <span>{scriptError}</span>
              </div>
            ) : null}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="submit"
                disabled={isGeneratingScript || isRendering}
                className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-65 disabled:cursor-not-allowed px-5 py-3 text-base font-bold text-white transition-colors cursor-pointer"
              >
                {isGeneratingScript ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    Writing Scenes...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                    Generate Video Scenes
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isGeneratingScript || isRendering}
                onClick={handleSplitLocally}
                className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#2A4C7C] bg-[#09182E] hover:bg-[#12294A] px-4 py-3 text-sm font-semibold text-sky-100 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <Scissors className="h-4 w-4" aria-hidden="true" />
                Split Locally
              </button>
            </div>
          </form>

          {/* Editable scene list */}
          {scenes.length > 0 ? (
            <section className="rounded-2xl bg-[#0C1D36] border border-[#1E3A61] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Storyboard Scenes ({scenes.length})
                  </h2>
                  <p className="text-xs text-[#9DB7D4]">
                    Total duration: {totalDurationSec}s — edit any slide before exporting.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddScene}
                  disabled={scenes.length >= 8}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-100 hover:bg-sky-500/20 disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Scene
                </button>
              </div>

              <div>
                <label htmlFor="video-clip-title" className="block text-xs font-semibold text-[#A6BFD9] mb-1">
                  Video Title
                </label>
                <input
                  id="video-clip-title"
                  type="text"
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  maxLength={90}
                  className="w-full min-h-[42px] rounded-lg bg-[#09182E] border border-[#2A4C7C] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div className="space-y-3">
                {scenes.map((scene, index) => (
                  <div
                    key={scene.id}
                    className="rounded-xl bg-[#09182E] border border-[#224069] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-sky-300">
                        Scene {index + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1.5 text-xs text-[#9DB7D4]">
                          Duration
                          <select
                            value={scene.durationSec}
                            onChange={(e) =>
                              handleUpdateScene(scene.id, {
                                durationSec: Number(e.target.value),
                              })
                            }
                            className="rounded-md bg-[#0F2340] border border-[#2A4C7C] px-2 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            {[3, 4, 5, 6].map((sec) => (
                              <option key={sec} value={sec}>
                                {sec}s
                              </option>
                            ))}
                          </select>
                        </label>
                        {scenes.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveScene(scene.id)}
                            aria-label={`Remove scene ${index + 1}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9DB7D4] hover:bg-red-500/15 hover:text-red-200 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={scene.badge}
                        onChange={(e) =>
                          handleUpdateScene(scene.id, { badge: e.target.value })
                        }
                        placeholder="Badge"
                        maxLength={28}
                        className="rounded-lg bg-[#0F2340] border border-[#224069] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-white focus:border-sky-400 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={scene.headline}
                        onChange={(e) =>
                          handleUpdateScene(scene.id, { headline: e.target.value })
                        }
                        placeholder="Headline"
                        maxLength={120}
                        className="sm:col-span-2 rounded-lg bg-[#0F2340] border border-[#224069] px-3 py-2 text-sm font-semibold text-white focus:border-sky-400 focus:outline-none"
                      />
                    </div>

                    <textarea
                      value={scene.caption}
                      onChange={(e) =>
                        handleUpdateScene(scene.id, { caption: e.target.value })
                      }
                      rows={2}
                      placeholder="Short supporting caption..."
                      maxLength={260}
                      className="w-full rounded-lg bg-[#0F2340] border border-[#224069] px-3 py-2 text-sm text-[#D6E4F5] focus:border-sky-400 focus:outline-none resize-none"
                    />
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        {/* Right column: live video preview & export */}
        <div className="lg:col-span-6 lg:sticky lg:top-6 space-y-6">
          <section className="rounded-2xl bg-[#0F2340] border border-[#224069] p-5 sm:p-6 shadow-2xl shadow-black/25 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Film className="h-5 w-5 text-emerald-300" aria-hidden="true" />
                <h2 className="text-lg font-bold text-white">Live Preview</h2>
              </div>
              <span className="text-xs font-medium text-[#9DB7D4] tabular-nums">
                {aspectRatio} · {scenes.length > 0 ? `${totalDurationSec}s` : 'Ready'}
              </span>
            </div>

            {scenes.length > 0 ? (
              <>
                <div
                  className={`mx-auto w-full overflow-hidden rounded-xl border border-[#2A4C7C] bg-[#061020] shadow-inner ${
                    aspectRatio === '9:16' ? 'max-w-[300px] aspect-[9/16]' : 'aspect-video'
                  }`}
                >
                  <canvas
                    ref={canvasRef}
                    width={canvasDims.width}
                    height={canvasDims.height}
                    className="h-full w-full block"
                  />
                </div>

                {/* Scrubber & playback controls */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="w-10 text-xs font-medium text-[#9DB7D4] tabular-nums">
                      {playheadSec.toFixed(1)}s
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, totalDurationSec)}
                      step={0.05}
                      value={Math.min(playheadSec, Math.max(1, totalDurationSec))}
                      onChange={(e) => handleScrub(Number(e.target.value))}
                      aria-label="Preview timeline"
                      className="flex-1 accent-emerald-500 cursor-pointer"
                    />
                    <span className="w-10 text-right text-xs font-medium text-[#9DB7D4] tabular-nums">
                      {totalDurationSec.toFixed(1)}s
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (playheadRef.current >= totalDurationSec - 0.05) {
                          playheadRef.current = 0;
                          setPlayheadSec(0);
                        }
                        setIsPlaying((prev) => !prev);
                      }}
                      disabled={isRendering}
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="h-4 w-4" aria-hidden="true" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" aria-hidden="true" />
                          Play
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playheadRef.current = 0;
                        setPlayheadSec(0);
                        setIsPlaying(true);
                      }}
                      disabled={isRendering}
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#2A4C7C] bg-[#09182E] hover:bg-[#12294A] px-3.5 py-2 text-sm font-medium text-[#C7DDF5] cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      Restart
                    </button>
                  </div>
                </div>

                {renderError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-red-400/45 bg-red-950/50 px-4 py-3 text-sm text-red-100"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-300" aria-hidden="true" />
                    <span>{renderError}</span>
                  </div>
                ) : null}

                {isRendering ? (
                  <div className="space-y-3 rounded-xl border border-emerald-400/35 bg-emerald-950/30 p-4">
                    <div className="flex items-center justify-between text-sm font-semibold text-emerald-100">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Rendering video clip...
                      </span>
                      <span className="tabular-nums">{Math.round(renderProgress * 100)}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-100"
                        style={{ width: `${Math.round(renderProgress * 100)}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelRender}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-medium text-white/90 hover:bg-white/10 cursor-pointer"
                    >
                      <Square className="h-3 w-3" aria-hidden="true" />
                      Cancel Export
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleRenderVideo}
                    className="w-full min-h-[54px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-950/50 transition-colors cursor-pointer"
                  >
                    <Download className="h-5 w-5" aria-hidden="true" />
                    Export &amp; Download Video (.webm)
                  </button>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#2A4C7C] bg-[#09182E]/70 px-6 py-16 text-center">
                <Film className="h-10 w-10 text-sky-400/75 mb-3" aria-hidden="true" />
                <p className="text-base font-semibold text-white">
                  No storyboard yet
                </p>
                <p className="mt-1.5 max-w-sm text-sm text-[#9DB7D4] leading-relaxed">
                  Paste your text on the left and click <span className="text-slate-100 font-medium">Generate Video Scenes</span> or pick a sample prompt to start.
                </p>
              </div>
            )}
          </section>

          {exportedVideo ? (
            <section
              ref={exportSectionRef}
              className="animate-result-in rounded-2xl border border-emerald-400/50 bg-[#093221] p-5 sm:p-6 space-y-4 shadow-xl"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">Your Video Is Ready</h3>
                  <p className="text-xs text-emerald-200 tabular-nums">
                    {exportedVideo.durationSec}s · {(exportedVideo.blob.size / (1024 * 1024)).toFixed(2)} MB · WebM
                  </p>
                </div>
                <a
                  href={exportedVideo.url}
                  download={exportedVideo.filename}
                  className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition-colors whitespace-nowrap"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download
                </a>
              </div>

              <div
                className={`mx-auto w-full overflow-hidden rounded-xl border border-emerald-400/35 bg-black ${
                  aspectRatio === '9:16' ? 'max-w-[280px]' : ''
                }`}
              >
                <video
                  src={exportedVideo.url}
                  controls
                  playsInline
                  className="w-full h-auto block"
                />
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
