import { ArrayBufferTarget, FileSystemWritableFileStreamTarget, Muxer } from 'mp4-muxer';
import {
  computeGalleryLayout,
  computeGallerySchedule,
  getEffectiveGalleryItems,
  getSoundEvents,
  getStyleSfxProfile,
  isFlyerStyleId,
  isGalleryActive,
  renderQuoteFrame,
  resolveActiveStyleId,
  resolveFlyerCreature,
  resolveGalleryStyleId,
} from '../styles';
import {
  ExportResolution,
  ExportSettings,
  GalleryRuntimeMediaEntry,
  QuoteContent,
  SoundSettings,
  StyleCustomization,
  TimelineConfig,
} from '../types';
import {
  clamp,
  computeQuizSchedule,
  computeVideoSourceTime,
  computeVideoTimeline,
  DEFAULT_VIDEO_DURATION,
  getEffectiveTimeline,
  getRenderSize,
  getTargetBitrate,
  getTypingConfigForCustomization,
  isSplitScreenActive,
  resolveBackgroundMode,
  resolveSplitScreenRenderParams,
  resolveSplitScreenSide,
  videoBoxToPixels,
} from './math';
import {
  hasFlyerCricketAudio,
  renderOfflineAudioMix,
  resolveFlyerCricketPreset,
  resolveFlyerCricketVolume,
  VideoClipAudioMixConfig,
} from './sfx';
import { ensureArabicFontsLoaded } from './textLayout';
import { createVideoExportDecoder, getDefaultVideoPosterCanvas } from './videoSource';

export interface ExportProgressState {
  status: 'preparing' | 'rendering' | 'encoding-audio' | 'finalizing' | 'completed' | 'cancelled' | 'error';
  currentFrame: number;
  totalFrames: number;
  percentage: number;
  estimatedRemainingSeconds: number | null;
  fileSizeBytes?: number;
  durationSeconds?: number;
  fileName?: string;
  audioSkippedNotice?: string;
  errorMessage?: string;
}

const H264_CODEC_CANDIDATES = [
  'avc1.640033', // High Profile Level 5.1 (supports 4K@60)
  'avc1.640032', // High Profile Level 5.0
  'avc1.64002a', // High Profile Level 4.2 (1080p@60)
  'avc1.640028', // High Profile Level 4.0 (1080p@30)
  'avc1.4d0032', // Main Profile Level 5.0
  'avc1.4d002a', // Main Profile Level 4.2
  'avc1.4d0028', // Main Profile Level 4.0
  'avc1.420028', // Baseline Profile Level 4.0
  'avc1.42001f', // Baseline Profile Level 3.1
];

/**
 * Formats the export file name according to specification:
 * - Quote mode: quote-{style}-{bg}-{res}.{ext}
 * - Phrase mode: phrase-{style}-{bg}-{position}-{res}.{ext}
 * - Chat mode: chat-{style}-{bg}-{position}-{res}.{ext}
 */
export function buildExportFileName(
  custom: StyleCustomization,
  resolution: ExportResolution,
  ext: 'mp4' | 'webm' | 'png',
  fileNameSuffix: string = ''
): string {
  const mode = custom.mode || 'quote';
  const styleId = resolveActiveStyleId(custom);
  const bg = resolveBackgroundMode(custom);
  const suffix = fileNameSuffix ? `-${fileNameSuffix}` : '';
  const splitSeg = isSplitScreenActive(custom)
    ? `-split-${resolveSplitScreenSide(custom)}`
    : '';
  const creatureSeg = isFlyerStyleId(styleId)
    ? `-${resolveFlyerCreature(custom.flyerCreature)}`
    : '';
  if (isGalleryActive(custom)) {
    const pos = custom.position || 'center';
    const galSlug = styleId === 'gal_circle' ? 'circle' : styleId;
    return `gallery-${galSlug}-${bg}-${pos}${splitSeg}-${resolution}${suffix}.${ext}`;
  }
  if (mode === 'video') {
    const pos = custom.position || 'center';
    return `video-${styleId}-${bg}-${pos}${splitSeg}-${resolution}${suffix}.${ext}`;
  }
  if (mode === 'image') {
    const pos = custom.position || 'center';
    return `image-${styleId}-${bg}-${pos}${splitSeg}-${resolution}${suffix}.${ext}`;
  }
  if (mode === 'lowerthird') {
    const ltType = custom.ltType || 'name_role';
    const pos = custom.ltAnchor && custom.ltAnchor !== 'custom' ? custom.ltAnchor : (custom.position || 'bottom-right');
    return `lowerthird-${styleId}-${ltType}-${bg}-${pos}-${resolution}${suffix}.${ext}`;
  }
  if (mode === 'history') {
    const pos = custom.position || 'fullscreen';
    return `history-${styleId}-${bg}-${pos}${splitSeg}-${resolution}${suffix}.${ext}`;
  }
  if (mode === 'quiz') {
    const pos = custom.position || 'fullscreen';
    return `quiz-${styleId}-${bg}-${pos}${splitSeg}-${resolution}${suffix}.${ext}`;
  }
  if (mode === 'stats') {
    const pos = custom.position || 'center';
    return `stats-${styleId}-${bg}-${pos}${splitSeg}-${resolution}${suffix}.${ext}`;
  }
  if (mode === 'branch') {
    const pos = custom.position || 'center';
    return `branch-${styleId}${creatureSeg}-${bg}-${pos}${splitSeg}-${resolution}${suffix}.${ext}`;
  }
  if (mode === 'points') {
    const pos = custom.position || 'center';
    return `points-${styleId}${creatureSeg}-${bg}-${pos}${splitSeg}-${resolution}${suffix}.${ext}`;
  }
  if (mode === 'chat') {
    const pos = custom.position || 'center';
    return `chat-${styleId}-${bg}-${pos}${splitSeg}-${resolution}${suffix}.${ext}`;
  }
  if (mode === 'phrase') {
    const pos = custom.position || 'center';
    return `phrase-${styleId}${creatureSeg}-${bg}-${pos}${splitSeg}-${resolution}${suffix}.${ext}`;
  }
  return `quote-${styleId}-${bg}${splitSeg}-${resolution}${suffix}.${ext}`;
}

/**
 * Checks if WebCodecs H.264 VideoEncoder is supported in the current browser for the given resolution/fps.
 * Configures BT.709 limited range color space where supported so #00FF00 and #000000 stay exact.
 */
export async function findSupportedH264Config(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }

  for (const codec of H264_CODEC_CANDIDATES) {
    const bt709Candidate: VideoEncoderConfig & {
      colorSpace?: VideoColorSpaceInit;
    } = {
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
      bitrateMode: 'variable',
      latencyMode: 'quality',
      avc: { format: 'avc' },
      colorSpace: {
        primaries: 'bt709',
        transfer: 'bt709',
        matrix: 'bt709',
        fullRange: false,
      },
    };

    try {
      const support = await VideoEncoder.isConfigSupported(bt709Candidate);
      if (support.supported) {
        return support.config || bt709Candidate;
      }
    } catch {
      // Fallback if colorSpace or latencyMode is rejected
    }

    const candidate: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
      bitrateMode: 'variable',
      latencyMode: 'quality',
      avc: { format: 'avc' },
    };

    try {
      const support = await VideoEncoder.isConfigSupported(candidate);
      if (support.supported) {
        return support.config || candidate;
      }
    } catch {
      // Try basic candidate
    }

    const basicCandidate: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
    };
    try {
      const support = await VideoEncoder.isConfigSupported(basicCandidate);
      if (support.supported) {
        return support.config || basicCandidate;
      }
    } catch {
      // Continue trying next profile
    }
  }

  return null;
}

/**
 * Checks whether the current browser supports WebCodecs H.264 MP4 export at 1080p30.
 */
export async function checkWebCodecsMp4Support(): Promise<boolean> {
  const cfg = await findSupportedH264Config(1920, 1080, 30, 12_000_000);
  return cfg !== null;
}

export type Mp4AudioEncoderTier = 'native-aac' | 'wasm-aac' | 'native-opus';

export interface EncodedAudioChunkItem {
  data: Uint8Array;
  type: 'key' | 'delta';
  timestampUs: number;
  durationUs: number;
  meta?: EncodedAudioChunkMetadata;
}

export interface EncodedAudioTrackResult {
  tier: Mp4AudioEncoderTier;
  muxerCodec: 'aac' | 'opus';
  sampleRate: number;
  numberOfChannels: number;
  chunks: EncodedAudioChunkItem[];
}

export interface AudioBufferLike {
  length: number;
  numberOfChannels: number;
  sampleRate: number;
  getChannelData: (channel: number) => Float32Array;
}

export interface AudioEncodingBackend {
  probeNativeAac: (sampleRate: number, numberOfChannels: number) => Promise<AudioEncoderConfig | null>;
  encodeNativeWebCodecs: (
    renderedBuffer: AudioBufferLike,
    config: AudioEncoderConfig,
    shouldCancel: () => boolean
  ) => Promise<EncodedAudioChunkItem[]>;
  encodeWasmAac: (
    renderedBuffer: AudioBufferLike,
    sampleRate: number,
    numberOfChannels: number,
    shouldCancel: () => boolean
  ) => Promise<EncodedAudioChunkItem[]>;
  probeNativeOpus: (sampleRate: number, numberOfChannels: number) => Promise<AudioEncoderConfig | null>;
}

/**
 * Normalizes encoded audio chunks so timestamps start cleanly at 0 µs and remain
 * strictly non-negative and monotonically non-decreasing (required by mp4-muxer strict mode).
 */
export function normalizeEncodedAudioChunks(
  chunks: readonly EncodedAudioChunkItem[]
): EncodedAudioChunkItem[] {
  if (chunks.length === 0) return [];
  const firstTs = Number.isFinite(chunks[0].timestampUs) ? chunks[0].timestampUs : 0;
  const offsetUs = firstTs !== 0 ? -firstTs : 0;
  let lastTs = 0;

  return chunks.map((chunk, idx) => {
    const rawTs = Number.isFinite(chunk.timestampUs) ? chunk.timestampUs + offsetUs : lastTs;
    const timestampUs = idx === 0 ? 0 : Math.max(lastTs, Math.round(rawTs));
    lastTs = timestampUs;
    const durationUs = Number.isFinite(chunk.durationUs) && chunk.durationUs >= 0
      ? Math.round(chunk.durationUs)
      : 0;
    return {
      ...chunk,
      timestampUs,
      durationUs,
    };
  });
}

/**
 * Checks whether native WebCodecs AAC-LC AudioEncoder is supported (tries 192 kbps then 128 kbps).
 */
export async function findSupportedAacConfig(
  sampleRate: number,
  numberOfChannels: number
): Promise<AudioEncoderConfig | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    return null;
  }
  const bitrates = [192_000, 128_000];
  for (const bitrate of bitrates) {
    const config: AudioEncoderConfig = {
      codec: 'mp4a.40.2', // AAC-LC
      sampleRate,
      numberOfChannels,
      bitrate,
    };
    try {
      const res = await AudioEncoder.isConfigSupported(config);
      if (res.supported) {
        return res.config || config;
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

/**
 * Checks whether native WebCodecs Opus AudioEncoder is supported (MP4 fallback tier).
 */
export async function findSupportedOpusConfig(
  sampleRate: number,
  numberOfChannels: number
): Promise<AudioEncoderConfig | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    return null;
  }
  const bitrates = [128_000, 96_000];
  for (const bitrate of bitrates) {
    const config: AudioEncoderConfig = {
      codec: 'opus',
      sampleRate,
      numberOfChannels,
      bitrate,
    };
    try {
      const res = await AudioEncoder.isConfigSupported(config);
      if (res.supported) {
        return res.config || config;
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

/**
 * Encodes an AudioBuffer via native WebCodecs AudioEncoder and resolves with all collected raw chunks.
 * Properly rejects if the async AudioEncoder error callback fires.
 */
async function encodeAudioBufferViaWebCodecs(
  renderedBuffer: AudioBufferLike,
  config: AudioEncoderConfig,
  shouldCancel: () => boolean
): Promise<EncodedAudioChunkItem[]> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    throw new Error('WebCodecs AudioEncoder is not available in this environment.');
  }

  const chunks: EncodedAudioChunkItem[] = [];
  let asyncError: Error | null = null;

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      chunks.push({
        data,
        type: chunk.type,
        timestampUs: chunk.timestamp,
        durationUs: chunk.duration ?? 0,
        meta,
      });
    },
    error: (err) => {
      asyncError = err instanceof Error ? err : new Error(String(err));
    },
  });

  try {
    audioEncoder.configure(config);
    const sampleRate = config.sampleRate;
    const chCount = clamp(config.numberOfChannels, 1, 2);
    const totalSamples = renderedBuffer.length;
    const chunkSize = 4096;

    for (let offset = 0; offset < totalSamples; offset += chunkSize) {
      if (shouldCancel()) break;
      if (asyncError) throw asyncError;

      const framesInChunk = Math.min(chunkSize, totalSamples - offset);
      const planarData = new Float32Array(framesInChunk * chCount);

      for (let ch = 0; ch < chCount; ch++) {
        const srcChannel = renderedBuffer.getChannelData(
          Math.min(ch, renderedBuffer.numberOfChannels - 1)
        );
        const dstOffset = ch * framesInChunk;
        for (let i = 0; i < framesInChunk; i++) {
          planarData[dstOffset + i] = clamp(srcChannel[offset + i], -1, 1);
        }
      }

      const timestampUs = Math.round((offset / sampleRate) * 1_000_000);
      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: framesInChunk,
        numberOfChannels: chCount,
        timestamp: timestampUs,
        data: planarData,
      });

      try {
        audioEncoder.encode(audioData);
      } finally {
        audioData.close();
      }

      while (audioEncoder.encodeQueueSize > 16 && !shouldCancel() && !asyncError) {
        await new Promise((r) => setTimeout(r, 4));
      }
      if (asyncError) throw asyncError;
    }

    if (!shouldCancel()) {
      await audioEncoder.flush();
    }
    if (asyncError) throw asyncError;
  } finally {
    try {
      if (audioEncoder.state !== 'closed') {
        audioEncoder.close();
      }
    } catch {
      // Ignore close errors
    }
  }

  return normalizeEncodedAudioChunks(chunks);
}

/**
 * Encodes an AudioBuffer into AAC-LC packets using the bundled WASM AAC encoder (@mediabunny/aac-encoder).
 * Works reliably in browsers that omit native WebCodecs AAC support (e.g., Chromium/Linux or restricted builds).
 */
async function encodeAudioBufferViaWasmAac(
  renderedBuffer: AudioBufferLike,
  sampleRate: number,
  numberOfChannels: number,
  shouldCancel: () => boolean
): Promise<EncodedAudioChunkItem[]> {
  const [{ registerAacEncoder }, mb] = await Promise.all([
    import('@mediabunny/aac-encoder'),
    import('mediabunny'),
  ]);
  registerAacEncoder();

  const chCount = clamp(numberOfChannels, 1, 2);
  const target = new mb.BufferTarget();
  const output = new mb.Output({
    format: new mb.Mp4OutputFormat(),
    target,
  });
  const source = new mb.AudioSampleSource({
    codec: 'aac',
    bitrate: 160_000,
  });
  output.addAudioTrack(source);
  await output.start();

  let finalized = false;
  try {
    const totalSamples = renderedBuffer.length;
    const chunkSize = 4096;

    for (let offset = 0; offset < totalSamples; offset += chunkSize) {
      if (shouldCancel()) {
        await output.cancel().catch(() => {});
        return [];
      }

      const framesInChunk = Math.min(chunkSize, totalSamples - offset);
      const interleaved = new Float32Array(framesInChunk * chCount);

      for (let ch = 0; ch < chCount; ch++) {
        const srcChannel = renderedBuffer.getChannelData(
          Math.min(ch, renderedBuffer.numberOfChannels - 1)
        );
        for (let i = 0; i < framesInChunk; i++) {
          interleaved[i * chCount + ch] = clamp(srcChannel[offset + i], -1, 1);
        }
      }

      const sample = new mb.AudioSample({
        data: interleaved,
        format: 'f32',
        numberOfChannels: chCount,
        sampleRate,
        timestamp: offset / sampleRate,
      });

      try {
        await source.add(sample);
      } finally {
        sample.close();
      }
    }

    if (shouldCancel()) {
      await output.cancel().catch(() => {});
      return [];
    }

    await output.finalize();
    finalized = true;
  } finally {
    if (!finalized) {
      await output.cancel().catch(() => {});
    }
  }

  const mp4Buffer = target.buffer;
  if (!mp4Buffer || mp4Buffer.byteLength === 0) {
    throw new Error('WASM AAC encoder produced an empty output buffer.');
  }

  const input = new mb.Input({
    formats: [mb.MP4],
    source: new mb.BufferSource(mp4Buffer),
  });
  try {
    const audioTrack = await input.getPrimaryAudioTrack();
    if (!audioTrack) {
      throw new Error('WASM AAC encoder output did not contain an audio track.');
    }
    const decoderConfig = await audioTrack.getDecoderConfig();
    const sink = new mb.EncodedPacketSink(audioTrack);
    const chunks: EncodedAudioChunkItem[] = [];
    let isFirst = true;

    for await (const packet of sink.packets()) {
      if (shouldCancel()) return [];
      chunks.push({
        data: packet.data,
        type: packet.type,
        timestampUs: Math.round(packet.timestamp * 1_000_000),
        durationUs: Math.round(packet.duration * 1_000_000),
        meta: isFirst && decoderConfig ? { decoderConfig } : undefined,
      });
      isFirst = false;
    }

    return normalizeEncodedAudioChunks(chunks);
  } finally {
    input.dispose();
  }
}

const DEFAULT_AUDIO_ENCODING_BACKEND: AudioEncodingBackend = {
  probeNativeAac: findSupportedAacConfig,
  encodeNativeWebCodecs: encodeAudioBufferViaWebCodecs,
  encodeWasmAac: encodeAudioBufferViaWasmAac,
  probeNativeOpus: findSupportedOpusConfig,
};

/**
 * Encodes a mixed AudioBuffer through a resilient 3-tier pipeline:
 * 1) Native WebCodecs AAC-LC (`mp4a.40.2`)
 * 2) Bundled in-browser WASM AAC-LC (`@mediabunny/aac-encoder`)
 * 3) Native WebCodecs Opus fallback (supported inside MP4)
 */
export async function encodeAudioMixWithFallback(params: {
  renderedBuffer: AudioBufferLike;
  sampleRate?: number;
  numberOfChannels?: number;
  shouldCancel?: () => boolean;
  backend?: AudioEncodingBackend;
}): Promise<EncodedAudioTrackResult | null> {
  const {
    renderedBuffer,
    sampleRate = 48000,
    numberOfChannels = 2,
    shouldCancel = () => false,
    backend = DEFAULT_AUDIO_ENCODING_BACKEND,
  } = params;

  // Tier 1: Native WebCodecs AAC-LC
  try {
    const nativeAacConfig = await backend.probeNativeAac(sampleRate, numberOfChannels);
    if (nativeAacConfig && !shouldCancel()) {
      const chunks = normalizeEncodedAudioChunks(
        await backend.encodeNativeWebCodecs(renderedBuffer, nativeAacConfig, shouldCancel)
      );
      if (chunks.length > 0 && !shouldCancel()) {
        return {
          tier: 'native-aac',
          muxerCodec: 'aac',
          sampleRate,
          numberOfChannels,
          chunks,
        };
      }
    }
  } catch (err) {
    console.warn('Native WebCodecs AAC encoding failed; falling back to WASM AAC encoder:', err);
  }

  if (shouldCancel()) return null;

  // Tier 2: In-browser WASM AAC-LC encoder
  try {
    const chunks = normalizeEncodedAudioChunks(
      await backend.encodeWasmAac(renderedBuffer, sampleRate, numberOfChannels, shouldCancel)
    );
    if (chunks.length > 0 && !shouldCancel()) {
      return {
        tier: 'wasm-aac',
        muxerCodec: 'aac',
        sampleRate,
        numberOfChannels,
        chunks,
      };
    }
  } catch (err) {
    console.warn('WASM AAC encoding failed; trying Opus fallback:', err);
  }

  if (shouldCancel()) return null;

  // Tier 3: Native WebCodecs Opus inside MP4
  try {
    const opusConfig = await backend.probeNativeOpus(sampleRate, numberOfChannels);
    if (opusConfig && !shouldCancel()) {
      const chunks = normalizeEncodedAudioChunks(
        await backend.encodeNativeWebCodecs(renderedBuffer, opusConfig, shouldCancel)
      );
      if (chunks.length > 0 && !shouldCancel()) {
        return {
          tier: 'native-opus',
          muxerCodec: 'opus',
          sampleRate,
          numberOfChannels,
          chunks,
        };
      }
    }
  } catch (err) {
    console.warn('Native WebCodecs Opus encoding also failed:', err);
  }

  return null;
}

/**
 * Main frame-by-frame deterministic WebCodecs MP4 exporter.
 */
export async function exportMp4Video(params: {
  content: QuoteContent;
  timeline: TimelineConfig;
  custom: StyleCustomization;
  exportSettings: ExportSettings;
  soundSettings?: SoundSettings;
  videoFile?: File | null;
  fileNameSuffix?: string;
  onProgress: (state: ExportProgressState) => void;
  abortSignal: { cancelled: boolean };
}): Promise<void> {
  const {
    content,
    timeline,
    custom,
    exportSettings,
    soundSettings,
    videoFile,
    fileNameSuffix,
    onProgress,
    abortSignal,
  } = params;

  onProgress({
    status: 'preparing',
    currentFrame: 0,
    totalFrames: 1,
    percentage: 0,
    estimatedRemainingSeconds: null,
  });

  await ensureArabicFontsLoaded();

  const renderSize = getRenderSize(custom.format, exportSettings.resolution);
  const fps = exportSettings.fps;
  const bitrate = getTargetBitrate(exportSettings.resolution, fps, exportSettings.quality);

  const mode = custom.mode || 'quote';
  const activeStyleId = resolveActiveStyleId(custom);
  const effectiveTimeline = getEffectiveTimeline(
    timeline,
    content.quoteText,
    mode,
    activeStyleId === 'annotate' ? 0.55 : 0.35,
    getTypingConfigForCustomization(custom)
  );
  const paddingSec = exportSettings.endPadding ? 0.4 : 0;
  const fullDurationSec = effectiveTimeline.total + paddingSec;
  const exportDurationSec = exportSettings.quickTest
    ? Math.min(3.0, fullDurationSec)
    : fullDurationSec;

  const totalFrames = Math.max(1, Math.round(exportDurationSec * fps));
  const fileName = buildExportFileName(custom, exportSettings.resolution, 'mp4', fileNameSuffix);

  // 1. Verify H.264 encoder config
  const videoEncoderConfig = await findSupportedH264Config(
    renderSize.width,
    renderSize.height,
    fps,
    bitrate
  );

  if (!videoEncoderConfig) {
    onProgress({
      status: 'error',
      currentFrame: 0,
      totalFrames,
      percentage: 0,
      estimatedRemainingSeconds: null,
      errorMessage:
        'متصفحك الحالي لا يدعم ترميز H.264 عبر WebCodecs لهذه الدقة. يرجى استخدام متصفح Chrome أو Edge على سطح المكتب أو استخدام خيار تصدير WebM الاحتياطي.',
    });
    return;
  }

  // 2. Check optional audio track support (music, SFX, or Video Insert clip audio)
  const videoSpeed = custom.videoSpeed ?? 1.0;
  const videoDuration =
    content.videoMeta?.duration || custom.videoDurationSec || DEFAULT_VIDEO_DURATION;
  const vt = computeVideoTimeline({
    videoDuration,
    trimIn: custom.videoTrimIn ?? 0,
    trimOut: custom.videoTrimOut ?? videoDuration,
    speed: videoSpeed,
    customDurationEnabled: custom.videoCustomDurationEnabled,
    customDuration: custom.videoCustomDuration,
  });
  const galleryActive = isGalleryActive(custom);
  const galleryItems = galleryActive ? getEffectiveGalleryItems(content, custom) : [];
  const gallerySchedule = galleryActive
    ? computeGallerySchedule({
        itemCount: galleryItems.length,
        appearance: custom.galleryAppearance,
        interval: custom.galleryInterval,
        endHold: custom.galleryEndHold,
      })
    : null;
  const galleryAudioConfigs: VideoClipAudioMixConfig[] = [];
  if (galleryActive && gallerySchedule) {
    for (let idx = 0; idx < galleryItems.length; idx++) {
      const item = galleryItems[idx];
      if (item.kind !== 'video' || !item.audioEnabled || item.hasAudio === false) continue;
      const mediaEntry = content.galleryMedia?.[item.id];
      if (!mediaEntry?.file) continue;
      const dur = Math.max(0.2, item.duration || mediaEntry.duration || DEFAULT_VIDEO_DURATION);
      const trimIn = clamp(item.trimIn ?? 0, 0, Math.max(0, dur - 0.1));
      const trimOut = clamp(item.trimOut ?? dur, trimIn + 0.1, dur);
      galleryAudioConfigs.push({
        file: mediaEntry.file,
        hasAudio: item.hasAudio ?? mediaEntry.hasAudio,
        enabled: true,
        speed: clamp(item.speed ?? 1.0, 0.5, 2.0),
        volume: clamp(item.audioVolume ?? 0.8, 0, 1),
        trimIn,
        trimOut,
        clipStartSec: gallerySchedule.itemStarts[idx] ?? gallerySchedule.intro,
        clipEndSec: gallerySchedule.total,
        endBehavior: item.endBehavior || 'loop',
      });
    }
  }

  const hasClipAudioToExport = Boolean(
    !galleryActive &&
      mode === 'video' &&
      videoFile &&
      content.videoMeta?.hasAudio !== false &&
      (custom.videoAudioEnabled ?? true) &&
      (custom.videoAudioVolume ?? 0.85) > 0.01
  );
  const cricketAudioEnabled = hasFlyerCricketAudio(custom);
  const hasAudioToExport = Boolean(
    exportSettings.audioFile ||
      soundSettings?.enabled ||
      hasClipAudioToExport ||
      galleryAudioConfigs.length > 0 ||
      cricketAudioEnabled
  );
  let encodedAudio: EncodedAudioTrackResult | null = null;
  let audioSkippedNotice: string | undefined;
  const audioSampleRate = 48000;
  const audioChannels = 2;

  // Create OffscreenCanvas (or fallback HTMLCanvasElement) at exact export pixel dimensions
  const useOffscreen = typeof OffscreenCanvas !== 'undefined';
  const renderCanvas = useOffscreen
    ? new OffscreenCanvas(renderSize.width, renderSize.height)
    : document.createElement('canvas');

  if (!useOffscreen) {
    (renderCanvas as HTMLCanvasElement).width = renderSize.width;
    (renderCanvas as HTMLCanvasElement).height = renderSize.height;
  }

  const ctx = renderCanvas.getContext('2d', { alpha: false }) as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D;

  // 3. Try File System Access API (showSaveFilePicker) if available in top-level context; fallback to ArrayBufferTarget
  let writableStream: FileSystemWritableFileStream | null = null;
  if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
    try {
      const handle = await (window as unknown as {
        showSaveFilePicker: (opts: unknown) => Promise<FileSystemFileHandle>;
      }).showSaveFilePicker({
        suggestedName: fileName,
        types: [
          {
            description: 'MP4 Video File',
            accept: { 'video/mp4': ['.mp4'] },
          },
        ],
      });
      writableStream = await handle.createWritable();
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        onProgress({
          status: 'cancelled',
          currentFrame: 0,
          totalFrames,
          percentage: 0,
          estimatedRemainingSeconds: null,
        });
        return;
      }
      writableStream = null;
    }
  }

  // 4. Pre-flight offline audio mixing & tiered encoding (Native AAC -> WASM AAC-LC -> Opus)
  // Done BEFORE creating the Muxer so the audio track codec & valid packets are 100% guaranteed.
  if (hasAudioToExport && !abortSignal.cancelled) {
    onProgress({
      status: 'encoding-audio',
      currentFrame: 0,
      totalFrames,
      percentage: 2,
      estimatedRemainingSeconds: null,
    });
    try {
      const audioClipSpans: Array<{ start: number; end: number }> = [];
      if (hasClipAudioToExport) {
        audioClipSpans.push({ start: vt.clipStart, end: vt.clipEnd });
      }
      for (const ga of galleryAudioConfigs) {
        audioClipSpans.push({ start: ga.clipStartSec, end: ga.clipEndSec });
      }
      const soundEvents = getSoundEvents({
        ctx,
        content,
        timeline,
        custom,
        size: renderSize,
        hasVideoClipAudio: audioClipSpans.length > 0,
        videoClipAudioSpans: audioClipSpans.length > 0 ? audioClipSpans : undefined,
        intensity: soundSettings?.intensity,
        totalDurationOverride: effectiveTimeline.total,
      });
      const soundProfile = getStyleSfxProfile(activeStyleId, mode, custom);
      const mixedBuffer = await renderOfflineAudioMix({
        targetDurationSec: exportDurationSec,
        soundSettings,
        soundProfile,
        soundEvents,
        musicFile: exportSettings.audioFile,
        musicVolume: exportSettings.audioVolume,
        seed: custom.seed,
        flyerCricket: cricketAudioEnabled
          ? {
              enabled: true,
              preset: resolveFlyerCricketPreset(custom.flyerCricketPreset),
              volume: resolveFlyerCricketVolume(custom.flyerCricketVolume),
            }
          : undefined,
        videoClipAudio:
          !galleryActive && mode === 'video' && videoFile
            ? {
                file: videoFile,
                hasAudio: content.videoMeta?.hasAudio,
                enabled: custom.videoAudioEnabled ?? true,
                speed: videoSpeed,
                volume: custom.videoAudioVolume ?? 0.85,
                trimIn: vt.trimIn,
                trimOut: vt.trimOut,
                clipStartSec: vt.clipStart,
                clipEndSec: vt.clipEnd,
                endBehavior: custom.videoEndBehavior || 'freeze',
              }
            : undefined,
        galleryVideoAudios:
          galleryAudioConfigs.length > 0 ? galleryAudioConfigs : undefined,
      });

      encodedAudio = await encodeAudioMixWithFallback({
        renderedBuffer: mixedBuffer,
        sampleRate: audioSampleRate,
        numberOfChannels: audioChannels,
        shouldCancel: () => abortSignal.cancelled,
      });

      if (!encodedAudio && !abortSignal.cancelled) {
        audioSkippedNotice =
          'تعذر ترميز المسار الصوتي داخل المتصفح، لذلك تم تصدير الفيديو بدون صوت.';
      }
    } catch (audioErr) {
      console.warn('Failed to prepare/encode audio mix:', audioErr);
      encodedAudio = null;
      audioSkippedNotice =
        'تعذر معالجة المسار الصوتي، لذلك تم تصدير الفيديو بدون صوت.';
    }
  }

  if (abortSignal.cancelled) {
    if (writableStream) {
      await writableStream.abort().catch(() => {});
    }
    onProgress({
      status: 'cancelled',
      currentFrame: 0,
      totalFrames,
      percentage: 0,
      estimatedRemainingSeconds: null,
    });
    return;
  }

  const muxerTarget = writableStream
    ? new FileSystemWritableFileStreamTarget(writableStream)
    : new ArrayBufferTarget();

  const muxer = new Muxer({
    target: muxerTarget,
    video: {
      codec: 'avc',
      width: renderSize.width,
      height: renderSize.height,
    },
    audio: encodedAudio
      ? {
          codec: encodedAudio.muxerCodec,
          sampleRate: encodedAudio.sampleRate,
          numberOfChannels: encodedAudio.numberOfChannels,
        }
      : undefined,
    fastStart: writableStream ? false : 'in-memory',
  });

  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err;
    },
  });

  videoEncoder.configure(videoEncoderConfig);

  let audioChunkCursor = 0;
  const feedEncodedAudioUpTo = (limitTimestampUs: number) => {
    if (!encodedAudio) return;
    while (audioChunkCursor < encodedAudio.chunks.length) {
      const ch = encodedAudio.chunks[audioChunkCursor];
      if (ch.timestampUs > limitTimestampUs) break;
      muxer.addAudioChunkRaw(ch.data, ch.type, ch.timestampUs, ch.durationUs, ch.meta);
      audioChunkCursor++;
    }
  };

  const startTimePerf = performance.now();
  const frameDurationUs = Math.round((1 / fps) * 1_000_000);
  const keyFrameInterval = fps * 2;

  let exportVideoDecoder: Awaited<ReturnType<typeof createVideoExportDecoder>> | null = null;
  const galleryExportDecoders = new Map<
    string,
    {
      decoder: Awaited<ReturnType<typeof createVideoExportDecoder>>;
      index: number;
      itemStart: number;
      trimIn: number;
      trimOut: number;
      speed: number;
      endBehavior: 'loop' | 'freeze';
    }
  >();

  try {
    let activeContent = content;
    const splitResolved = resolveSplitScreenRenderParams(custom, renderSize);
    const decCustom = splitResolved.active ? splitResolved.panelCustom : custom;
    const decSizeW = splitResolved.active ? splitResolved.panelSize.width : renderSize.width;
    const decSizeH = splitResolved.active ? splitResolved.panelSize.height : renderSize.height;
    if (galleryActive && gallerySchedule) {
      const boxPx = videoBoxToPixels(
        decCustom.videoBox,
        decSizeW,
        decSizeH,
        Boolean(decCustom.videoAllowOutOfMargin)
      );
      const galLayout = computeGalleryLayout({
        items: galleryItems,
        boxX: boxPx.boxX,
        boxY: boxPx.boxY,
        boxWidth: boxPx.boxWidth,
        boxHeight: boxPx.boxHeight,
        format: decCustom.format,
        seed: decCustom.seed,
        styleId: resolveGalleryStyleId(activeStyleId),
        floatIntensity: decCustom.galleryFloatIntensity ?? 1.0,
        highlightEnabled: decCustom.galleryHighlightCurrent !== false,
      });

      const patchedMedia: Record<string, GalleryRuntimeMediaEntry> = {
        ...(content.galleryMedia || {}),
      };

      for (let idx = 0; idx < galleryItems.length; idx++) {
        const item = galleryItems[idx];
        if (item.kind !== 'video') continue;
        const entry = content.galleryMedia?.[item.id];
        if (!entry?.file) continue;
        const dur = Math.max(0.2, item.duration || entry.duration || DEFAULT_VIDEO_DURATION);
        const trimIn = clamp(item.trimIn ?? 0, 0, Math.max(0, dur - 0.1));
        const trimOut = clamp(item.trimOut ?? dur, trimIn + 0.1, dur);
        const decoder = await createVideoExportDecoder({
          file: entry.file,
          posterCanvas:
            (entry.poster as HTMLCanvasElement) || getDefaultVideoPosterCanvas(),
          maxOnCanvasWidth: Math.max(240, galLayout.maxSlotPxWidth || boxPx.boxWidth),
          maxOnCanvasHeight: Math.max(240, galLayout.maxSlotPxHeight || boxPx.boxHeight),
          trimIn,
          trimOut,
          forceDownscaleToSlot: true,
        });
        galleryExportDecoders.set(item.id, {
          decoder,
          index: idx,
          itemStart: gallerySchedule.itemStarts[idx] ?? gallerySchedule.intro,
          trimIn,
          trimOut,
          speed: clamp(item.speed ?? 1.0, 0.5, 2.0),
          endBehavior: item.endBehavior || 'loop',
        });
        patchedMedia[item.id] = {
          ...entry,
          getFrame: (sourceTime: number) => decoder.getFrame(sourceTime),
        };
      }

      activeContent = {
        ...content,
        galleryMedia: patchedMedia,
      };
    } else if (mode === 'video' && videoFile) {
      const boxPx = videoBoxToPixels(
        decCustom.videoBox,
        decSizeW,
        decSizeH,
        Boolean(decCustom.videoAllowOutOfMargin)
      );
      exportVideoDecoder = await createVideoExportDecoder({
        file: videoFile,
        posterCanvas:
          (content.videoPosterSource as HTMLCanvasElement) || getDefaultVideoPosterCanvas(),
        maxOnCanvasWidth: boxPx.boxWidth,
        maxOnCanvasHeight: boxPx.boxHeight,
        trimIn: vt.trimIn,
        trimOut: vt.trimOut,
      });
      activeContent = {
        ...content,
        videoGetFrame: (sourceTime: number) => exportVideoDecoder!.getFrame(sourceTime),
      };
    }

    for (let i = 0; i < totalFrames; i++) {
      if (abortSignal.cancelled) {
        try {
          videoEncoder.close();
          if (writableStream) await writableStream.abort();
        } catch {
          // Ignore close errors
        }
        onProgress({
          status: 'cancelled',
          currentFrame: i,
          totalFrames,
          percentage: Math.round((i / totalFrames) * 100),
          estimatedRemainingSeconds: null,
        });
        return;
      }

      if (encoderError) {
        throw encoderError;
      }

      const t = i / fps;
      const clampedT = Math.min(t, effectiveTimeline.total);

      if (galleryExportDecoders.size > 0 && gallerySchedule) {
        for (const decInfo of galleryExportDecoders.values()) {
          if (abortSignal.cancelled) break;
          // Only decode videos that are currently visible on canvas
          if (clampedT < decInfo.itemStart - 0.05) continue;
          const sourceT = computeVideoSourceTime(clampedT, {
            clipStart: decInfo.itemStart,
            clipEnd: gallerySchedule.total,
            trimIn: decInfo.trimIn,
            trimOut: decInfo.trimOut,
            speed: decInfo.speed,
            endBehavior: decInfo.endBehavior,
          });
          await decInfo.decoder.prepareFrameAtSourceTime(sourceT);
        }
      } else if (exportVideoDecoder) {
        const sourceT = computeVideoSourceTime(clampedT, {
          clipStart: vt.clipStart,
          clipEnd: vt.clipEnd,
          trimIn: vt.trimIn,
          trimOut: vt.trimOut,
          speed: vt.speed,
          endBehavior: custom.videoEndBehavior || 'freeze',
        });
        await exportVideoDecoder.prepareFrameAtSourceTime(sourceT);
      }

      renderQuoteFrame(ctx, clampedT, activeContent, timeline, custom, renderSize);

      const timestampUs = Math.round((i / fps) * 1_000_000);
      const videoFrame = new VideoFrame(renderCanvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });

      const isKeyFrame = i % keyFrameInterval === 0;
      videoEncoder.encode(videoFrame, { keyFrame: isKeyFrame });
      videoFrame.close();

      // Interleave pre-encoded audio chunks up to the current video frame timestamp
      feedEncodedAudioUpTo(timestampUs);

      while (videoEncoder.encodeQueueSize > 8 && !abortSignal.cancelled) {
        await new Promise((r) => setTimeout(r, 4));
      }

      if (i % 3 === 0 || i === totalFrames - 1) {
        const elapsedSec = (performance.now() - startTimePerf) / 1000;
        const framesDone = i + 1;
        const rate = framesDone / Math.max(0.05, elapsedSec);
        const remainingSec = Math.max(0, (totalFrames - framesDone) / rate);

        onProgress({
          status: 'rendering',
          currentFrame: framesDone,
          totalFrames,
          percentage: Math.round((framesDone / totalFrames) * 100),
          estimatedRemainingSeconds: Math.round(remainingSec),
          audioSkippedNotice,
        });

        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress({
      status: 'finalizing',
      currentFrame: totalFrames,
      totalFrames,
      percentage: 99,
      estimatedRemainingSeconds: 0,
      audioSkippedNotice,
    });

    await videoEncoder.flush();
    videoEncoder.close();

    // Flush any trailing pre-encoded audio chunks into the muxer
    feedEncodedAudioUpTo(Number.POSITIVE_INFINITY);

    muxer.finalize();

    let finalByteSize = 0;
    if (writableStream) {
      await writableStream.close();
      finalByteSize = Math.round((bitrate / 8) * exportDurationSec * 0.65);
    } else if (muxerTarget instanceof ArrayBufferTarget) {
      const buffer = muxerTarget.buffer;
      finalByteSize = buffer.byteLength;
      const blob = new Blob([buffer], { type: 'video/mp4' });
      triggerBlobDownload(blob, fileName);
    }

    onProgress({
      status: 'completed',
      currentFrame: totalFrames,
      totalFrames,
      percentage: 100,
      estimatedRemainingSeconds: 0,
      fileSizeBytes: finalByteSize,
      durationSeconds: Number(exportDurationSec.toFixed(1)),
      fileName,
      audioSkippedNotice,
    });
  } catch (err: unknown) {
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
      if (writableStream) await writableStream.abort();
    } catch {
      // Ignore close errors
    }
    const rawMsg = err instanceof Error ? err.message : String(err);
    const friendlyMsg = /decoding error/i.test(rawMsg)
      ? `تعذر فك ترميز ملف الفيديو المرفق (${rawMsg}). يُنصح بتحويل المقطع إلى MP4 بترميز H.264 القياسي والمحاولة مرة أخرى.`
      : rawMsg;
    onProgress({
      status: 'error',
      currentFrame: 0,
      totalFrames,
      percentage: 0,
      estimatedRemainingSeconds: null,
      errorMessage: `حدث خطأ أثناء تصدير الفيديو: ${friendlyMsg}`,
    });
  } finally {
    if (exportVideoDecoder) {
      await exportVideoDecoder.dispose().catch(() => {});
    }
    for (const decInfo of galleryExportDecoders.values()) {
      await decInfo.decoder.dispose().catch(() => {});
    }
    galleryExportDecoders.clear();
  }
}

/**
 * Fallback real-time WebM exporter using canvas.captureStream + MediaRecorder (VP9 -> VP8).
 */
export async function exportWebMFallback(params: {
  content: QuoteContent;
  timeline: TimelineConfig;
  custom: StyleCustomization;
  exportSettings: ExportSettings;
  videoFile?: File | null;
  onProgress: (state: ExportProgressState) => void;
  abortSignal: { cancelled: boolean };
}): Promise<void> {
  const { content, timeline, custom, exportSettings, videoFile, onProgress, abortSignal } = params;
  await ensureArabicFontsLoaded();

  const renderSize = getRenderSize(custom.format, exportSettings.resolution);
  const fps = exportSettings.fps;
  const bitrate = getTargetBitrate(exportSettings.resolution, fps, exportSettings.quality);
  const mode = custom.mode || 'quote';
  const activeStyleId = resolveActiveStyleId(custom);
  const effectiveTimeline = getEffectiveTimeline(
    timeline,
    content.quoteText,
    mode,
    activeStyleId === 'annotate' ? 0.55 : 0.35,
    getTypingConfigForCustomization(custom)
  );
  const exportDurationSec = exportSettings.quickTest
    ? Math.min(3.0, effectiveTimeline.total)
    : effectiveTimeline.total;
  const totalFrames = Math.max(1, Math.round(exportDurationSec * fps));

  const canvas = document.createElement('canvas');
  canvas.width = renderSize.width;
  canvas.height = renderSize.height;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const supportedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType: supportedMime,
    videoBitsPerSecond: bitrate,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: supportedMime }));
    };
  });

  const videoDuration =
    content.videoMeta?.duration || custom.videoDurationSec || DEFAULT_VIDEO_DURATION;
  const vt = computeVideoTimeline({
    videoDuration,
    trimIn: custom.videoTrimIn ?? 0,
    trimOut: custom.videoTrimOut ?? videoDuration,
    speed: custom.videoSpeed ?? 1.0,
    customDurationEnabled: custom.videoCustomDurationEnabled,
    customDuration: custom.videoCustomDuration,
  });

  const galleryActive = isGalleryActive(custom);
  const galleryItems = galleryActive ? getEffectiveGalleryItems(content, custom) : [];
  const gallerySchedule = galleryActive
    ? computeGallerySchedule({
        itemCount: galleryItems.length,
        appearance: custom.galleryAppearance,
        interval: custom.galleryInterval,
        endHold: custom.galleryEndHold,
      })
    : null;

  let exportVideoDecoder: Awaited<ReturnType<typeof createVideoExportDecoder>> | null = null;
  const galleryExportDecoders = new Map<
    string,
    {
      decoder: Awaited<ReturnType<typeof createVideoExportDecoder>>;
      itemStart: number;
      trimIn: number;
      trimOut: number;
      speed: number;
      endBehavior: 'loop' | 'freeze';
    }
  >();
  let activeContent = content;

  try {
    const splitResolvedWebm = resolveSplitScreenRenderParams(custom, renderSize);
    const decCustomWebm = splitResolvedWebm.active ? splitResolvedWebm.panelCustom : custom;
    const decSizeWebmW = splitResolvedWebm.active ? splitResolvedWebm.panelSize.width : renderSize.width;
    const decSizeWebmH = splitResolvedWebm.active ? splitResolvedWebm.panelSize.height : renderSize.height;
    if (galleryActive && gallerySchedule) {
      const boxPx = videoBoxToPixels(
        decCustomWebm.videoBox,
        decSizeWebmW,
        decSizeWebmH,
        Boolean(decCustomWebm.videoAllowOutOfMargin)
      );
      const galLayout = computeGalleryLayout({
        items: galleryItems,
        boxX: boxPx.boxX,
        boxY: boxPx.boxY,
        boxWidth: boxPx.boxWidth,
        boxHeight: boxPx.boxHeight,
        format: decCustomWebm.format,
        seed: decCustomWebm.seed,
        styleId: resolveGalleryStyleId(activeStyleId),
        floatIntensity: decCustomWebm.galleryFloatIntensity ?? 1.0,
        highlightEnabled: decCustomWebm.galleryHighlightCurrent !== false,
      });
      const patchedMedia: Record<string, GalleryRuntimeMediaEntry> = {
        ...(content.galleryMedia || {}),
      };
      for (let idx = 0; idx < galleryItems.length; idx++) {
        const item = galleryItems[idx];
        if (item.kind !== 'video') continue;
        const entry = content.galleryMedia?.[item.id];
        if (!entry?.file) continue;
        const dur = Math.max(0.2, item.duration || entry.duration || DEFAULT_VIDEO_DURATION);
        const trimIn = clamp(item.trimIn ?? 0, 0, Math.max(0, dur - 0.1));
        const trimOut = clamp(item.trimOut ?? dur, trimIn + 0.1, dur);
        const decoder = await createVideoExportDecoder({
          file: entry.file,
          posterCanvas:
            (entry.poster as HTMLCanvasElement) || getDefaultVideoPosterCanvas(),
          maxOnCanvasWidth: Math.max(240, galLayout.maxSlotPxWidth || boxPx.boxWidth),
          maxOnCanvasHeight: Math.max(240, galLayout.maxSlotPxHeight || boxPx.boxHeight),
          trimIn,
          trimOut,
          forceDownscaleToSlot: true,
        });
        galleryExportDecoders.set(item.id, {
          decoder,
          itemStart: gallerySchedule.itemStarts[idx] ?? gallerySchedule.intro,
          trimIn,
          trimOut,
          speed: clamp(item.speed ?? 1.0, 0.5, 2.0),
          endBehavior: item.endBehavior || 'loop',
        });
        patchedMedia[item.id] = {
          ...entry,
          getFrame: (sourceTime: number) => decoder.getFrame(sourceTime),
        };
      }
      activeContent = { ...content, galleryMedia: patchedMedia };
    } else if (mode === 'video' && videoFile) {
      const boxPx = videoBoxToPixels(
        decCustomWebm.videoBox,
        decSizeWebmW,
        decSizeWebmH,
        Boolean(decCustomWebm.videoAllowOutOfMargin)
      );
      exportVideoDecoder = await createVideoExportDecoder({
        file: videoFile,
        posterCanvas:
          (content.videoPosterSource as HTMLCanvasElement) || getDefaultVideoPosterCanvas(),
        maxOnCanvasWidth: boxPx.boxWidth,
        maxOnCanvasHeight: boxPx.boxHeight,
        trimIn: vt.trimIn,
        trimOut: vt.trimOut,
      });
      activeContent = {
        ...content,
        videoGetFrame: (sourceTime: number) => exportVideoDecoder!.getFrame(sourceTime),
      };
    }

    recorder.start(100);
    const startPerf = performance.now();

    for (let i = 0; i < totalFrames; i++) {
      if (abortSignal.cancelled) {
        recorder.stop();
        onProgress({
          status: 'cancelled',
          currentFrame: i,
          totalFrames,
          percentage: Math.round((i / totalFrames) * 100),
          estimatedRemainingSeconds: null,
        });
        return;
      }

      const t = i / fps;
      const clampedT = Math.min(t, effectiveTimeline.total);
      if (galleryExportDecoders.size > 0 && gallerySchedule) {
        for (const decInfo of galleryExportDecoders.values()) {
          if (abortSignal.cancelled) break;
          if (clampedT < decInfo.itemStart - 0.05) continue;
          const sourceT = computeVideoSourceTime(clampedT, {
            clipStart: decInfo.itemStart,
            clipEnd: gallerySchedule.total,
            trimIn: decInfo.trimIn,
            trimOut: decInfo.trimOut,
            speed: decInfo.speed,
            endBehavior: decInfo.endBehavior,
          });
          await decInfo.decoder.prepareFrameAtSourceTime(sourceT);
        }
      } else if (exportVideoDecoder) {
        const sourceT = computeVideoSourceTime(clampedT, {
          clipStart: vt.clipStart,
          clipEnd: vt.clipEnd,
          trimIn: vt.trimIn,
          trimOut: vt.trimOut,
          speed: vt.speed,
          endBehavior: custom.videoEndBehavior || 'freeze',
        });
        await exportVideoDecoder.prepareFrameAtSourceTime(sourceT);
      }

      renderQuoteFrame(ctx, t, activeContent, timeline, custom, renderSize);

      const remainingSec = Math.max(0, exportDurationSec - t);
      onProgress({
        status: 'rendering',
        currentFrame: i + 1,
        totalFrames,
        percentage: Math.round(((i + 1) / totalFrames) * 100),
        estimatedRemainingSeconds: Math.ceil(remainingSec),
      });

      const targetNextMs = ((i + 1) / fps) * 1000;
      const elapsedMs = performance.now() - startPerf;
      const waitMs = Math.max(4, targetNextMs - elapsedMs);
      await new Promise((r) => setTimeout(r, waitMs));
    }

    recorder.stop();
    const blob = await stopPromise;
    const fileName = buildExportFileName(custom, exportSettings.resolution, 'webm');
    triggerBlobDownload(blob, fileName);

    onProgress({
      status: 'completed',
      currentFrame: totalFrames,
      totalFrames,
      percentage: 100,
      estimatedRemainingSeconds: 0,
      fileSizeBytes: blob.size,
      durationSeconds: Number(exportDurationSec.toFixed(1)),
      fileName,
    });
  } finally {
    if (exportVideoDecoder) {
      await exportVideoDecoder.dispose().catch(() => {});
    }
    for (const decInfo of galleryExportDecoders.values()) {
      await decInfo.decoder.dispose().catch(() => {});
    }
    galleryExportDecoders.clear();
  }
}

/**
 * Exports a high-resolution PNG still image of the fully visible frame (middle of the hold phase).
 */
export async function exportStillPng(params: {
  content: QuoteContent;
  timeline: TimelineConfig;
  custom: StyleCustomization;
  resolution: ExportResolution;
}): Promise<{ fileName: string; width: number; height: number }> {
  const { content, timeline, custom, resolution } = params;
  await ensureArabicFontsLoaded();

  const renderSize = getRenderSize(custom.format, resolution);
  const mode = custom.mode || 'quote';
  const activeStyleId = resolveActiveStyleId(custom);
  const effective = getEffectiveTimeline(
    timeline,
    content.quoteText,
    mode,
    activeStyleId === 'annotate' ? 0.55 : 0.35,
    getTypingConfigForCustomization(custom)
  );
  // In Quiz mode sample Question 1's REVEAL + EXPLANATION frame; in Chat/Points/Branch/Stats/Gallery pick settled end-hold frame
  const quizRevealT =
    mode === 'quiz'
      ? (() => {
          const sched = computeQuizSchedule(
            content.quizQuestions ?? custom.quizQuestions,
            custom.quizTiming
          );
          const firstQ = sched.questions[0];
          return firstQ
            ? Math.min(firstQ.revealHoldEnd - 0.12, firstQ.revealTime + 0.65)
            : effective.enter + effective.hold * 0.5;
        })()
      : null;
  const holdMidTime =
    quizRevealT !== null
      ? quizRevealT
      : mode === 'chat' ||
          mode === 'points' ||
          mode === 'branch' ||
          mode === 'stats' ||
          mode === 'history' ||
          isGalleryActive(custom)
        ? Math.max(effective.enter + 0.2, effective.exitStart - 0.35)
        : effective.enter + effective.hold * 0.5;

  const canvas = document.createElement('canvas');
  canvas.width = renderSize.width;
  canvas.height = renderSize.height;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  renderQuoteFrame(ctx, holdMidTime, content, timeline, custom, renderSize);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  const fileName = buildExportFileName(custom, resolution, 'png');
  if (blob) {
    triggerBlobDownload(blob, fileName);
  }
  return { fileName, width: renderSize.width, height: renderSize.height };
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
