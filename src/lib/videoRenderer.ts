import type {
  SupportedLanguage,
  VideoAspectRatio,
  VideoScene,
  VideoStoryboard,
  VideoThemeConfig,
  VideoThemeId,
} from '../types';
import { RTL_LANGUAGES } from '../types';

export function getCanvasDimensions(aspectRatio: VideoAspectRatio): { width: number; height: number } {
  if (aspectRatio === '9:16') {
    return { width: 720, height: 1280 };
  }
  return { width: 1280, height: 720 };
}

export function getTotalDurationSec(scenes: VideoScene[]): number {
  return scenes.reduce((sum, scene) => sum + Math.max(2, scene.durationSec), 0);
}

export function getActiveSceneAtTime(
  scenes: VideoScene[],
  elapsedSec: number,
): { scene: VideoScene; index: number; sceneElapsedSec: number; sceneProgress: number } | null {
  if (scenes.length === 0) return null;

  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const duration = Math.max(2, scenes[i].durationSec);
    if (elapsedSec < cursor + duration || i === scenes.length - 1) {
      const localElapsed = Math.max(0, Math.min(duration, elapsedSec - cursor));
      return {
        scene: scenes[i],
        index: i,
        sceneElapsedSec: localElapsed,
        sceneProgress: localElapsed / duration,
      };
    }
    cursor += duration;
  }

  const last = scenes[scenes.length - 1];
  return { scene: last, index: scenes.length - 1, sceneElapsedSec: last.durationSec, sceneProgress: 1 };
}

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

function easeInOutQuad(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5 ? 2 * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (!cleaned) return [];

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        const remaining = words.slice(i).join(' ');
        let truncated = remaining;
        while (truncated.length > 0 && ctx.measureText(`${truncated}…`).width > maxWidth) {
          const lastSpace = truncated.lastIndexOf(' ');
          truncated = lastSpace > 0 ? truncated.slice(0, lastSpace) : truncated.slice(0, -1);
        }
        lines.push(truncated.length < remaining.length ? `${truncated}…` : truncated);
        return lines;
      }
      current = words[i];
    }
  }

  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  options: {
    width: number;
    height: number;
    scenes: VideoScene[];
    title: string;
    theme: VideoThemeConfig;
    language: SupportedLanguage;
    elapsedSec: number;
  },
): void {
  const { width, height, scenes, title, theme, language, elapsedSec } = options;
  const isVertical = height > width;
  const isRtl = RTL_LANGUAGES.has(language);
  const totalSec = Math.max(1, getTotalDurationSec(scenes));
  const globalProgress = Math.max(0, Math.min(1, elapsedSec / totalSec));

  ctx.save();

  // Base gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, theme.bgStart);
  bgGrad.addColorStop(1, theme.bgEnd);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Moving ambient glows for dynamic cinematic motion
  const driftX1 = Math.sin(elapsedSec * 0.55) * (width * 0.1);
  const driftY1 = Math.cos(elapsedSec * 0.42) * (height * 0.08);
  const glow1 = ctx.createRadialGradient(
    width * 0.22 + driftX1,
    height * 0.25 + driftY1,
    0,
    width * 0.22 + driftX1,
    height * 0.25 + driftY1,
    Math.max(width, height) * 0.55,
  );
  glow1.addColorStop(0, theme.glowA);
  glow1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const driftX2 = Math.cos(elapsedSec * 0.48) * (width * 0.1);
  const driftY2 = Math.sin(elapsedSec * 0.36) * (height * 0.09);
  const glow2 = ctx.createRadialGradient(
    width * 0.8 + driftX2,
    height * 0.78 + driftY2,
    0,
    width * 0.8 + driftX2,
    height * 0.78 + driftY2,
    Math.max(width, height) * 0.5,
  );
  glow2.addColorStop(0, theme.glowB);
  glow2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric dot/grid accent
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  const gridStep = isVertical ? 64 : 72;
  const gridOffset = (elapsedSec * 14) % gridStep;
  ctx.beginPath();
  for (let x = gridOffset; x < width; x += gridStep) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = gridOffset; y < height; y += gridStep) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Concentric decorative ring pulse in the corner
  const pulse = 1 + Math.sin(elapsedSec * 1.4) * 0.05;
  ctx.strokeStyle = theme.accentSoft;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(
    isVertical ? width * 0.85 : width * 0.88,
    isVertical ? height * 0.16 : height * 0.22,
    (isVertical ? 150 : 190) * pulse,
    0,
    Math.PI * 2,
  );
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(
    isVertical ? width * 0.85 : width * 0.88,
    isVertical ? height * 0.16 : height * 0.22,
    (isVertical ? 225 : 275) * (2 - pulse),
    0,
    Math.PI * 2,
  );
  ctx.stroke();

  const active = getActiveSceneAtTime(scenes, elapsedSec);
  const padX = isVertical ? 64 : 96;
  const padTop = isVertical ? 84 : 64;
  const contentWidth = width - padX * 2;

  // Top bar: clip title + scene counter
  ctx.font = `600 ${isVertical ? 22 : 20}px "DM Sans", system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  const safeTitle = title.trim() || 'Short Video Clip';
  const titleLines = wrapTextLines(ctx, safeTitle, contentWidth * 0.72, 1);
  if (titleLines[0]) {
    ctx.fillText(titleLines[0], isRtl ? width - padX : padX, padTop);
  }

  if (active) {
    ctx.direction = 'ltr';
    ctx.textAlign = isRtl ? 'left' : 'right';
    ctx.fillStyle = theme.accent;
    ctx.font = `700 ${isVertical ? 22 : 20}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(
      `${String(active.index + 1).padStart(2, '0')} / ${String(scenes.length).padStart(2, '0')}`,
      isRtl ? padX : width - padX,
      padTop,
    );
  }

  if (active) {
    const { scene, sceneElapsedSec, sceneProgress } = active;
    const duration = Math.max(2, scene.durationSec);
    const enterT = easeOutCubic(Math.min(1, sceneElapsedSec / 0.52));
    const exitT =
      sceneElapsedSec > duration - 0.36
        ? easeInOutQuad(Math.max(0, (duration - sceneElapsedSec) / 0.36))
        : 1;
    const alpha = Math.max(0, Math.min(1, enterT * exitT));
    const slideY = (1 - enterT) * 34 - (1 - exitT) * 18;

    const fontStackDisplay =
      language === 'Urdu'
        ? '"Noto Nastaliq Urdu", "Noto Sans Arabic", system-ui, sans-serif'
        : language === 'Arabic' || language === 'Pashto'
          ? '"Noto Sans Arabic", "DM Sans", system-ui, sans-serif'
          : language === 'Hindi'
            ? '"Noto Sans Devanagari", "DM Sans", system-ui, sans-serif'
            : '"Plus Jakarta Sans", system-ui, sans-serif';

    const fontStackBody =
      language === 'Urdu'
        ? '"Noto Nastaliq Urdu", "Noto Sans Arabic", system-ui, sans-serif'
        : language === 'Arabic' || language === 'Pashto'
          ? '"Noto Sans Arabic", "DM Sans", system-ui, sans-serif'
          : language === 'Hindi'
            ? '"Noto Sans Devanagari", "DM Sans", system-ui, sans-serif'
            : '"DM Sans", system-ui, sans-serif';

    // Measure text blocks to center vertically cleanly
    const headlineSize = isVertical ? 58 : 66;
    const headlineLineH = headlineSize * (language === 'Urdu' ? 1.55 : 1.18);
    ctx.font = `800 ${headlineSize}px ${fontStackDisplay}`;
    const headlineLines = wrapTextLines(ctx, scene.headline, contentWidth * (isVertical ? 1 : 0.9), 3);

    const captionSize = isVertical ? 30 : 30;
    const captionLineH = captionSize * (language === 'Urdu' ? 1.7 : 1.42);
    ctx.font = `400 ${captionSize}px ${fontStackBody}`;
    const captionLines = wrapTextLines(ctx, scene.caption, contentWidth * (isVertical ? 0.96 : 0.8), 4);

    const badgeH = 44;
    const gapBadgeToHeadline = 30;
    const gapHeadlineToBar = 28;
    const barH = 6;
    const gapBarToCaption = 28;
    const totalBlockH =
      badgeH +
      gapBadgeToHeadline +
      headlineLines.length * headlineLineH +
      (captionLines.length > 0 ? gapHeadlineToBar + barH + gapBarToCaption + captionLines.length * captionLineH : 0);

    let y = (height - totalBlockH) / 2 + slideY;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.direction = isRtl ? 'rtl' : 'ltr';

    // Scene badge
    const badgeText = (scene.badge || `SCENE ${active.index + 1}`).toUpperCase();
    ctx.font = `700 ${isVertical ? 20 : 18}px ${fontStackDisplay}`;
    const badgeW = Math.min(contentWidth, ctx.measureText(badgeText).width + 40);
    const badgeX = isRtl ? width - padX - badgeW : padX;
    drawRoundedRect(ctx, badgeX, y, badgeW, badgeH, 10);
    ctx.fillStyle = theme.accentSoft;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = alpha * 0.65;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = theme.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, badgeX + badgeW / 2, y + badgeH / 2 + 1);

    y += badgeH + gapBadgeToHeadline;

    // Headline lines
    ctx.font = `800 ${headlineSize}px ${fontStackDisplay}`;
    ctx.fillStyle = theme.textPrimary;
    ctx.textAlign = isRtl ? 'right' : 'left';
    ctx.textBaseline = 'top';
    const anchorX = isRtl ? width - padX : padX;

    for (let i = 0; i < headlineLines.length; i++) {
      const lineDelay = i * 0.08;
      const lineEnter = easeOutCubic(Math.min(1, Math.max(0, (sceneElapsedSec - lineDelay) / 0.45)));
      ctx.globalAlpha = alpha * lineEnter;
      ctx.fillText(headlineLines[i], anchorX, y + i * headlineLineH + (1 - lineEnter) * 14);
    }

    y += headlineLines.length * headlineLineH;

    // Animated accent divider bar + caption
    if (captionLines.length > 0) {
      y += gapHeadlineToBar;
      const barMaxW = isVertical ? 140 : 180;
      const barW = barMaxW * easeOutCubic(Math.min(1, sceneElapsedSec / 0.6));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = theme.accent;
      drawRoundedRect(ctx, isRtl ? width - padX - barW : padX, y, barW, barH, 3);
      ctx.fill();

      y += barH + gapBarToCaption;
      ctx.font = `400 ${captionSize}px ${fontStackBody}`;
      ctx.fillStyle = theme.textSecondary;
      const captionEnter = easeOutCubic(Math.min(1, Math.max(0, (sceneElapsedSec - 0.18) / 0.5)));
      ctx.globalAlpha = alpha * captionEnter;
      for (let i = 0; i < captionLines.length; i++) {
        ctx.fillText(captionLines[i], anchorX, y + i * captionLineH + (1 - captionEnter) * 10);
      }
    }

    // Subtle scene progress micro-bar inside bottom area
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#FFFFFF';
    const segGap = 10;
    const segTotalW = contentWidth;
    const segW = (segTotalW - segGap * (scenes.length - 1)) / scenes.length;
    const barY = height - (isVertical ? 84 : 58);

    for (let i = 0; i < scenes.length; i++) {
      const sx = padX + i * (segW + segGap);
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, sx, barY, segW, 6, 3);
      ctx.fill();

      if (i < active.index) {
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = theme.accent;
        drawRoundedRect(ctx, sx, barY, segW, 6, 3);
        ctx.fill();
      } else if (i === active.index) {
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = theme.accent;
        drawRoundedRect(ctx, sx, barY, Math.max(6, segW * sceneProgress), 6, 3);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // Thin global bottom edge progress indicator
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, height - 4, width * globalProgress, 4);

  ctx.restore();
}

export function splitTextLocallyToStoryboard(
  text: string,
  language: SupportedLanguage,
  preferredTheme: VideoThemeId = 'ocean-studio',
): VideoStoryboard {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  const rawChunks = cleaned
    .split(/(?<=[.!?।۔])\s+|\n+/)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 0);

  const chunks: string[] = [];
  if (rawChunks.length <= 1) {
    const words = cleaned.split(' ');
    const size = Math.max(8, Math.ceil(words.length / Math.min(4, Math.max(1, Math.ceil(words.length / 12)))));
    for (let i = 0; i < words.length; i += size) {
      chunks.push(words.slice(i, i + size).join(' '));
    }
  } else if (rawChunks.length > 6) {
    const perScene = Math.ceil(rawChunks.length / 6);
    for (let i = 0; i < rawChunks.length; i += perScene) {
      chunks.push(rawChunks.slice(i, i + perScene).join(' '));
    }
  } else {
    chunks.push(...rawChunks);
  }

  const finalChunks = chunks.slice(0, 6);
  const scenes: VideoScene[] = finalChunks.map((chunk, idx) => {
    const words = chunk.split(' ');
    const headlineWords = words.slice(0, Math.min(7, words.length));
    const captionWords = words.slice(headlineWords.length);
    const headline = headlineWords.join(' ').replace(/[.,;:]+$/, '');
    const caption = captionWords.length > 0 ? captionWords.join(' ') : chunk;
    const label =
      idx === 0
        ? 'HOOK'
        : idx === finalChunks.length - 1
          ? 'TAKEAWAY'
          : `POINT 0${idx}`;
    return {
      id: `local-${Date.now()}-${idx}`,
      badge: label,
      headline: headline || `Slide ${idx + 1}`,
      caption: caption === headline ? '' : caption,
      durationSec: Math.max(3, Math.min(6, Math.ceil(words.length / 5))),
    };
  });

  const firstTitle = scenes[0]?.headline.split(' ').slice(0, 5).join(' ') || 'Short Video Clip';
  return {
    title: firstTitle,
    language,
    suggestedTheme: preferredTheme,
    scenes:
      scenes.length > 0
        ? scenes
        : [
            {
              id: `local-${Date.now()}-0`,
              badge: 'SCENE 1',
              headline: 'Your Video Title',
              caption: cleaned.slice(0, 140),
              durationSec: 4,
            },
          ],
  };
}

function chooseSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  if (typeof MediaRecorder === 'undefined') return '';
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

function startAmbientAudioBed(totalSec: number): {
  stream: MediaStream | null;
  stop: () => void;
} {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return { stream: null, stop: () => {} };

    const audioCtx = new AudioCtx();
    const dest = audioCtx.createMediaStreamDestination();
    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(0.06, audioCtx.currentTime + 1.0);
    masterGain.gain.setValueAtTime(0.06, Math.max(audioCtx.currentTime + 1.0, audioCtx.currentTime + totalSec - 1.2));
    masterGain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + totalSec);
    masterGain.connect(dest);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 640;
    filter.connect(masterGain);

    // Warm, calm ambient chord (C major 9 pad)
    const freqs = [130.81, 196.0, 246.94, 293.66];
    const oscs: OscillatorNode[] = freqs.map((freq, idx) => {
      const osc = audioCtx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      const g = audioCtx.createGain();
      g.gain.value = 0.25 / (idx + 1);
      osc.connect(g);
      g.connect(filter);
      osc.start();
      return osc;
    });

    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    return {
      stream: dest.stream,
      stop: () => {
        try {
          oscs.forEach((osc) => osc.stop());
          void audioCtx.close();
        } catch {
          // Ignore teardown errors
        }
      },
    };
  } catch {
    return { stream: null, stop: () => {} };
  }
}

export interface RenderVideoOptions {
  scenes: VideoScene[];
  title: string;
  theme: VideoThemeConfig;
  language: SupportedLanguage;
  aspectRatio: VideoAspectRatio;
  includeAudio: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: number) => void;
}

export interface RenderedVideoResult {
  blob: Blob;
  url: string;
  mimeType: string;
  durationSec: number;
  filename: string;
}

export function renderStoryboardToVideo(options: RenderVideoOptions): Promise<RenderedVideoResult> {
  const { scenes, title, theme, language, aspectRatio, includeAudio, signal, onProgress } = options;

  if (typeof MediaRecorder === 'undefined') {
    return Promise.reject(
      new Error('Video recording is not supported in this browser. Please try Chrome, Edge, or Firefox.'),
    );
  }

  const { width, height } = getCanvasDimensions(aspectRatio);
  const totalSec = Math.max(2, getTotalDurationSec(scenes));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return Promise.reject(new Error('Could not initialize the video canvas renderer.'));
  }

  const mimeType = chooseSupportedMimeType();
  const canvasStream = canvas.captureStream(30);
  const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  const audioBed = includeAudio ? startAmbientAudioBed(totalSec) : { stream: null, stop: () => {} };
  if (audioBed.stream) {
    tracks.push(...audioBed.stream.getAudioTracks());
  }

  const combinedStream = new MediaStream(tracks);

  return new Promise<RenderedVideoResult>((resolve, reject) => {
    const chunks: BlobPart[] = [];
    let settled = false;
    let rafId = 0;

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      audioBed.stop();
      combinedStream.getTracks().forEach((track) => track.stop());
    };

    let recorder: MediaRecorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 3_500_000 })
        : new MediaRecorder(combinedStream);
    } catch {
      cleanup();
      reject(new Error('Could not start the browser video encoder.'));
      return;
    }

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('An error occurred while encoding the video clip.'));
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (signal?.aborted) {
        reject(new DOMException('Video export cancelled.', 'AbortError'));
        return;
      }
      const actualType = recorder.mimeType || mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: actualType });
      const url = URL.createObjectURL(blob);
      const slug = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'video-clip';
      resolve({
        blob,
        url,
        mimeType: actualType,
        durationSec: totalSec,
        filename: `${slug}.webm`,
      });
    };

    const handleAbort = () => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      } else {
        cleanup();
      }
    };

    if (signal) {
      if (signal.aborted) {
        cleanup();
        reject(new DOMException('Video export cancelled.', 'AbortError'));
        return;
      }
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    renderVideoFrame(ctx, { width, height, scenes, title, theme, language, elapsedSec: 0 });
    recorder.start(250);

    const startMs = performance.now();
    const tick = (nowMs: number) => {
      if (settled || signal?.aborted) return;
      const elapsedSec = (nowMs - startMs) / 1000;
      const clampedSec = Math.min(totalSec, elapsedSec);

      renderVideoFrame(ctx, {
        width,
        height,
        scenes,
        title,
        theme,
        language,
        elapsedSec: clampedSec,
      });

      onProgress?.(clampedSec / totalSec);

      if (elapsedSec >= totalSec) {
        // Hold final frame briefly so the ending isn't cut short
        setTimeout(() => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        }, 180);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
