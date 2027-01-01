(() => {
  'use strict';

  const GifLib = window.GifLib;
  if (!GifLib || typeof GifLib.parseGIF !== 'function' || typeof GifLib.GIFEncoder !== 'function') {
    console.error('QuickGIF could not load its GIF library.');
    return;
  }

  const { parseGIF, decompressFrames, GIFEncoder, quantize, applyPalette } = GifLib;

  const DEFAULT_FONT_KEY = 'default';
  const FONT_STACKS = {
    default: '"Segoe UI", "Helvetica Neue", Arial, sans-serif',
    arial: 'Arial, "Helvetica Neue", Helvetica, sans-serif',
    verdana: 'Verdana, Geneva, sans-serif',
    tahoma: 'Tahoma, Geneva, sans-serif',
    trebuchet: '"Trebuchet MS", "Lucida Grande", sans-serif',
    georgia: 'Georgia, "Times New Roman", serif',
    times: '"Times New Roman", Times, serif',
    courier: '"Courier New", Courier, monospace',
    impact: 'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif',
    comic: '"Comic Sans MS", "Comic Sans", cursive',
    system: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  };
  const DEFAULT_FONT_WEIGHT = 800;
  const FONT_WEIGHTS = [400, 500, 600, 700, 800, 900];
  const MIN_FONT_SIZE = 4;
  const LINE_HEIGHT = 1.22;
  const MIN_TEXT_SIZE = 1;
  const TEXT_PADDING_RATIO = 0.06;
  const MAX_TEXT_PADDING = 8;
  const MAX_BORDER_WIDTH = 200;
  const MIN_IMAGE_SIZE = 24;
  const MP4_FPS = 15;
  const MP4_MAX_FRAMES = 180;
  const MP4_MAX_SIDE = 480;
  const DEFAULT_BACKGROUND = '#ffffff';
  const MIN_VIEWPORT_SIZE = 16;
  const STAGE_MARGIN = 64;
  const SNAP_THRESHOLD_PX = 6;
  const DOT_LABELS = {
    n: { title: 'Drag to crop or extend the output from the top', aria: 'Crop or extend the output from the top' },
    e: { title: 'Drag to crop or extend the output from the right', aria: 'Crop or extend the output from the right' },
    s: { title: 'Drag to crop or extend the output from the bottom', aria: 'Crop or extend the output from the bottom' },
    w: { title: 'Drag to crop or extend the output from the left', aria: 'Crop or extend the output from the left' },
    nw: {
      title: 'Drag to crop or extend the output from the top-left corner (hold Shift to keep the aspect ratio)',
      aria: 'Crop or extend the output from the top-left corner'
    },
    ne: {
      title: 'Drag to crop or extend the output from the top-right corner (hold Shift to keep the aspect ratio)',
      aria: 'Crop or extend the output from the top-right corner'
    },
    se: {
      title: 'Drag to crop or extend the output from the bottom-right corner (hold Shift to keep the aspect ratio)',
      aria: 'Crop or extend the output from the bottom-right corner'
    },
    sw: {
      title: 'Drag to crop or extend the output from the bottom-left corner (hold Shift to keep the aspect ratio)',
      aria: 'Crop or extend the output from the bottom-left corner'
    }
  };
  const MAX_CLIPBOARD_HTML_BYTES = 8 * 1024 * 1024;
  const PROXY_TIMEOUT_MS = 25000;
  const CORS_PROXY_BUILDERS = [
    (url) => `https://cors.eu.org/${encodeURIComponent(url)}`,
    (url) => `https://test.cors.workers.dev/?${encodeURIComponent(url)}`,
    (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    (url) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`
  ];
  const TRASH_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12h9.2l.9-12M10 11v4.5M14 11v4.5"/></svg>';

  const dom = {
    topbarActions: document.getElementById('topbarActions'),
    emptyState: document.getElementById('emptyState'),
    editor: document.getElementById('editor'),
    emptyOpenBtn: document.getElementById('emptyOpenBtn'),
    openBtn: document.getElementById('openBtn'),
    addTextBtn: document.getElementById('addTextBtn'),
    addOverlayBtn: document.getElementById('addOverlayBtn'),
    renderBtn: document.getElementById('renderBtn'),
    closeBtn: document.getElementById('closeBtn'),
    baseFileInput: document.getElementById('baseFileInput'),
    overlayFileInput: document.getElementById('overlayFileInput'),
    canvasViewport: document.getElementById('canvasViewport'),
    canvasShell: document.getElementById('canvasShell'),
    stageCanvas: document.getElementById('stageCanvas'),
    cropFrame: document.getElementById('cropFrame'),
    cropDim: document.getElementById('cropDim'),
    cropDimParts: {
      top: document.getElementById('cropDimTop'),
      bottom: document.getElementById('cropDimBottom'),
      left: document.getElementById('cropDimLeft'),
      right: document.getElementById('cropDimRight')
    },
    cropCenterDot: document.getElementById('cropCenterDot'),
    snapGuideX: document.getElementById('snapGuideX'),
    snapGuideY: document.getElementById('snapGuideY'),
    selection: document.getElementById('selection'),
    handles: Array.from(document.querySelectorAll('.handle')),
    extendDots: Array.from(document.querySelectorAll('.extend-dot')),
    playToggle: document.getElementById('playToggle'),
    frameReadout: document.getElementById('frameReadout'),
    frameCrop: document.getElementById('frameCrop'),
    frameCropLabel: document.getElementById('frameCropLabel'),
    frameCropTrack: document.getElementById('frameCropTrack'),
    frameCropSelection: document.getElementById('frameCropSelection'),
    frameCropStart: document.getElementById('frameCropStart'),
    frameCropEnd: document.getElementById('frameCropEnd'),
    frameCropPlayhead: document.getElementById('frameCropPlayhead'),
    frameCropRange: document.getElementById('frameCropRange'),
    overlayCropBtn: document.getElementById('overlayCropBtn'),
    overlayCropModal: document.getElementById('overlayCropModal'),
    overlayCropTitle: document.getElementById('overlayCropTitle'),
    overlayCropSize: document.getElementById('overlayCropSize'),
    overlayCropStage: document.getElementById('overlayCropStage'),
    overlayCropCanvas: document.getElementById('overlayCropCanvas'),
    overlayCropFrame: document.getElementById('overlayCropFrame'),
    overlayCropReadout: document.getElementById('overlayCropReadout'),
    overlayCropHandles: Array.from(document.querySelectorAll('.crop-handle')),
    overlayTrimBtn: document.getElementById('overlayTrimBtn'),
    overlayCropResetBtn: document.getElementById('overlayCropResetBtn'),
    overlayCropCancelBtn: document.getElementById('overlayCropCancelBtn'),
    overlayCropApplyBtn: document.getElementById('overlayCropApplyBtn'),
    stageMeta: document.getElementById('stageMeta'),
    layerCount: document.getElementById('layerCount'),
    layerList: document.getElementById('layerList'),
    projectName: document.getElementById('projectName'),
    canvasBgColor: document.getElementById('canvasBgColor'),
    pickCanvasBgBtn: document.getElementById('pickCanvasBgBtn'),
    cropResetBtn: document.getElementById('cropResetBtn'),
    cropMeta: document.getElementById('cropMeta'),
    cropHint: document.getElementById('cropHint'),
    cropPresets: Array.from(document.querySelectorAll('.crop-preset')),
    baseFramesField: document.getElementById('baseFramesField'),
    baseFrameStart: document.getElementById('baseFrameStart'),
    baseFrameEnd: document.getElementById('baseFrameEnd'),
    baseFrameTotal: document.getElementById('baseFrameTotal'),
    overlayFramesField: document.getElementById('overlayFramesField'),
    overlayFrameStart: document.getElementById('overlayFrameStart'),
    overlayFrameEnd: document.getElementById('overlayFrameEnd'),
    overlayFrameTotal: document.getElementById('overlayFrameTotal'),
    inspectorEmpty: document.getElementById('inspectorEmpty'),
    textInspector: document.getElementById('textInspector'),
    imageInspector: document.getElementById('imageInspector'),
    propText: document.getElementById('propText'),
    propFontFamily: document.getElementById('propFontFamily'),
    propFontWeight: document.getElementById('propFontWeight'),
    propFontSize: document.getElementById('propFontSize'),
    propFontSizeValue: document.getElementById('propFontSizeValue'),
    propBorderColor: document.getElementById('propBorderColor'),
    pickBorderColorBtn: document.getElementById('pickBorderColorBtn'),
    propBorderWidth: document.getElementById('propBorderWidth'),
    imageBorderColor: document.getElementById('imageBorderColor'),
    pickImageBorderColorBtn: document.getElementById('pickImageBorderColorBtn'),
    imageBorderWidth: document.getElementById('imageBorderWidth'),
    propTextColor: document.getElementById('propTextColor'),
    propBgColor: document.getElementById('propBgColor'),
    pickTextColorBtn: document.getElementById('pickTextColorBtn'),
    pickBgColorBtn: document.getElementById('pickBgColorBtn'),
    rotateHandle: document.getElementById('rotateHandle'),
    textSelectionMeta: document.getElementById('textSelectionMeta'),
    imageSelectionMeta: document.getElementById('imageSelectionMeta'),
    imageThumb: document.getElementById('imageThumb'),
    imageName: document.getElementById('imageName'),
    imageMeta: document.getElementById('imageMeta'),
    removeTextBtn: document.getElementById('removeTextBtn'),
    removeImageBtn: document.getElementById('removeImageBtn'),
    dropOverlay: document.getElementById('dropOverlay'),
    dropTitle: document.getElementById('dropTitle'),
    renderOverlay: document.getElementById('renderOverlay'),
    renderImage: document.getElementById('renderImage'),
    renderMeta: document.getElementById('renderMeta'),
    renderCloseBtn: document.getElementById('renderCloseBtn'),
    renderMenu: document.getElementById('renderMenu'),
    renderCopyBtn: document.getElementById('renderCopyBtn'),
    renderSaveBtn: document.getElementById('renderSaveBtn'),
    busyOverlay: document.getElementById('busyOverlay'),
    busyTitle: document.getElementById('busyTitle'),
    busyDetail: document.getElementById('busyDetail'),
    busyProgressTrack: document.getElementById('busyProgressTrack'),
    busyProgressBar: document.getElementById('busyProgressBar'),
    toastContainer: document.getElementById('toastContainer')
  };

  const previewCtx = dom.stageCanvas.getContext('2d');

  const state = {
    base: null,
    overlays: [],
    selectedId: null,
    picker: null,
    viewport: null,
    background: DEFAULT_BACKGROUND,
    nextOverlayId: 1,
    timeline: [],
    timelineDuration: 0,
    elapsed: 0,
    isPlaying: false,
    playOrigin: 0,
    rafId: 0,
    loading: false,
    rendering: false,
    renderUrl: '',
    renderBlob: null,
    renderBytes: null,
    renderPngBlob: null,
    drag: null,
    frameTarget: null,
    frameDrag: null,
    frameSeek: null,
    overlayCrop: null,
    overlayCropScale: 1,
    overlayCropDrag: null,
    overlayCropAnimId: 0,
    dragDepth: 0
  };

  // ---------- Small helpers ----------

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function createCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    return canvas;
  }

  function canvasWidth() {
    return state.base ? state.base.width : 0;
  }

  function canvasHeight() {
    return state.base ? state.base.height : 0;
  }

  // The region that gets exported: the crop viewport when cropping, otherwise the full canvas.
  function getOutputView() {
    if (state.viewport) {
      return {
        x: state.viewport.x,
        y: state.viewport.y,
        width: state.viewport.width,
        height: state.viewport.height
      };
    }
    return { x: 0, y: 0, width: canvasWidth(), height: canvasHeight() };
  }

  // The stage covers the base media plus any area the crop viewport reaches into, so overlays
  // dragged into the extended background stay visible on screen.
  function stageExtent() {
    const bounds = overlayBounds();
    return {
      x: bounds.minX,
      y: bounds.minY,
      width: Math.max(1, bounds.maxX - bounds.minX),
      height: Math.max(1, bounds.maxY - bounds.minY)
    };
  }

  function syncCanvasSize() {
    if (!state.base) return;
    const extent = stageExtent();
    if (dom.stageCanvas.width !== extent.width) dom.stageCanvas.width = extent.width;
    if (dom.stageCanvas.height !== extent.height) dom.stageCanvas.height = extent.height;
  }

  // Places the stage bitmap over the shell, offset by the part of the extent above/left of the canvas.
  function updateStageCanvasBox() {
    if (!state.base) return;
    syncCanvasSize();
    const extent = stageExtent();
    const scaleX = parseFloat(dom.canvasShell.style.width) / canvasWidth() || 1;
    const scaleY = parseFloat(dom.canvasShell.style.height) / canvasHeight() || 1;
    dom.stageCanvas.style.left = `${extent.x * scaleX}px`;
    dom.stageCanvas.style.top = `${extent.y * scaleY}px`;
    dom.stageCanvas.style.width = `${Math.max(1, extent.width * scaleX)}px`;
    dom.stageCanvas.style.height = `${Math.max(1, extent.height * scaleY)}px`;
  }

  function isTypingTarget(target) {
    if (!(target instanceof Element)) return false;
    const tag = target.tagName;
    return tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT' || target.isContentEditable;
  }

  function blurTypingTarget() {
    const active = document.activeElement;
    if (active instanceof HTMLElement && isTypingTarget(active)) active.blur();
  }

  function isBusy() {
    return state.loading || state.rendering;
  }

  function nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }

  function formatDuration(ms) {
    if (ms < 1000) return `${Math.round(ms)} ms`;
    if (ms < 60000) {
      const seconds = ms / 1000;
      return `${seconds.toFixed(seconds < 10 ? 1 : 0)}s`;
    }
    const totalSeconds = Math.round(ms / 1000);
    return `${Math.floor(totalSeconds / 60)}m ${String(totalSeconds % 60).padStart(2, '0')}s`;
  }

  function showToast(message, tone = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${tone}`;
    toast.setAttribute('role', tone === 'error' ? 'alert' : 'status');
    toast.textContent = message;

    dom.toastContainer.append(toast);
    while (dom.toastContainer.children.length > 3) {
      dom.toastContainer.firstElementChild.remove();
    }

    let removed = false;
    const remove = () => {
      if (removed || !toast.isConnected) return;
      removed = true;
      toast.classList.add('is-leaving');
      window.setTimeout(() => toast.remove(), 200);
    };
    toast.addEventListener('click', remove);
    window.setTimeout(remove, tone === 'error' ? 5200 : 2800);
  }

  function setBusy(show, title = '', detail = '') {
    dom.busyOverlay.hidden = !show;
    if (!show) {
      dom.busyProgressTrack.hidden = true;
      dom.busyProgressBar.style.width = '0%';
      return;
    }
    dom.busyTitle.textContent = title;
    dom.busyDetail.textContent = detail;
    dom.busyProgressTrack.hidden = true;
    dom.busyProgressTrack.setAttribute('aria-valuenow', '0');
    dom.busyProgressBar.style.width = '0%';
  }

  function setBusyProgress(detail, percent) {
    dom.busyDetail.textContent = detail;
    dom.busyProgressTrack.hidden = false;
    const value = clamp(Math.round(percent), 0, 100);
    dom.busyProgressTrack.setAttribute('aria-valuenow', String(value));
    dom.busyProgressBar.style.width = `${value}%`;
  }

  // ---------- Decoding ----------

  function normalizeDelay(delay) {
    // Match how browsers treat very short (or missing) GIF frame delays.
    if (!Number.isFinite(delay) || delay < 20) return 100;
    return Math.max(20, Math.round(delay / 10) * 10);
  }

  function makeThumbnail(sourceCanvas) {
    const size = 48;
    const thumb = createCanvas(size, size);
    const ctx = thumb.getContext('2d');
    const scale = Math.min(size / sourceCanvas.width, size / sourceCanvas.height);
    const width = Math.max(1, sourceCanvas.width * scale);
    const height = Math.max(1, sourceCanvas.height * scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, (size - width) / 2, (size - height) / 2, width, height);
    return thumb.toDataURL('image/png');
  }

  function finalizeAsset({ name, type, width, height, frames }) {
    const isAnimated = frames.length > 1;
    let cursor = 0;
    for (const frame of frames) {
      if (!isAnimated) frame.delay = 0;
      frame.start = cursor;
      cursor += frame.delay;
    }
    return {
      name,
      type,
      width,
      height,
      frames,
      isAnimated,
      totalDuration: isAnimated ? cursor : 0,
      thumbnail: makeThumbnail(frames[0].canvas)
    };
  }

  function sniffImageType(bytes) {
    if (bytes.length >= 6) {
      const signature = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
      if (signature === 'GIF87a' || signature === 'GIF89a') return 'gif';
    }
    const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (bytes.length >= 8 && pngSignature.every((byte, index) => bytes[index] === byte)) return 'png';
    if (
      bytes.length >= 12 &&
      String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'RIFF' &&
      String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === 'WEBP'
    ) {
      return 'webp';
    }
    for (let offset = 4; offset + 4 <= Math.min(bytes.length, 64); offset += 1) {
      if (bytes[offset] === 0x66 && bytes[offset + 1] === 0x74 && bytes[offset + 2] === 0x79 && bytes[offset + 3] === 0x70) {
        return 'mp4';
      }
    }
    return null;
  }

  function decodeGifAsset(bytes, name) {
    let parsed;
    let rawFrames;
    try {
      parsed = parseGIF(bytes.buffer);
      rawFrames = decompressFrames(parsed, true);
    } catch (error) {
      console.error('GIF decode failed', error);
      throw new Error('This GIF could not be read. It may be corrupted or use an unsupported format.');
    }

    if (!rawFrames || rawFrames.length === 0) {
      throw new Error('This GIF does not contain any frames.');
    }

    const width = parsed && parsed.lsd ? parsed.lsd.width : 0;
    const height = parsed && parsed.lsd ? parsed.lsd.height : 0;
    if (!width || !height) throw new Error('This GIF has invalid dimensions.');

    const workCanvas = createCanvas(width, height);
    const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
    const patchCanvas = createCanvas(1, 1);
    let patchCtx = patchCanvas.getContext('2d');

    let previousDisposal = 0;
    let previousRect = null;
    let previousSnapshot = null;
    const frames = [];

    for (let index = 0; index < rawFrames.length; index += 1) {
      const frame = rawFrames[index];

      if (index > 0) {
        if (previousDisposal === 2 && previousRect) {
          workCtx.clearRect(previousRect.left, previousRect.top, previousRect.width, previousRect.height);
        } else if (previousDisposal === 3 && previousSnapshot) {
          workCtx.putImageData(previousSnapshot, 0, 0);
        }
      }

      const disposal = Number.isInteger(frame.disposalType) ? frame.disposalType : 0;
      const snapshot = disposal === 3 ? workCtx.getImageData(0, 0, width, height) : null;
      const dims = frame.dims;

      if (dims && dims.width > 0 && dims.height > 0 && frame.patch) {
        if (patchCanvas.width !== dims.width || patchCanvas.height !== dims.height) {
          patchCanvas.width = dims.width;
          patchCanvas.height = dims.height;
          patchCtx = patchCanvas.getContext('2d');
        }
        const patchImage = new ImageData(new Uint8ClampedArray(frame.patch), dims.width, dims.height);
        patchCtx.putImageData(patchImage, 0, 0);
        workCtx.drawImage(patchCanvas, dims.left, dims.top);
      }

      const composite = createCanvas(width, height);
      composite.getContext('2d').drawImage(workCanvas, 0, 0);
      frames.push({ canvas: composite, delay: normalizeDelay(frame.delay) });

      previousDisposal = disposal;
      previousRect = dims
        ? { left: dims.left, top: dims.top, width: dims.width, height: dims.height }
        : null;
      previousSnapshot = snapshot;
    }

    return finalizeAsset({ name, type: 'gif', width, height, frames });
  }

  async function decodeStillImageAsset(bytes, name, type, label) {
    const blob = new Blob([bytes], { type: `image/${type}` });
    const url = URL.createObjectURL(blob);
    try {
      const image = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`This ${label} could not be read. It may be corrupted or unsupported.`));
        img.src = url;
      });
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      if (!width || !height) throw new Error(`This ${label} has invalid dimensions.`);
      const canvas = createCanvas(width, height);
      canvas.getContext('2d').drawImage(image, 0, 0);
      return finalizeAsset({ name, type, width, height, frames: [{ canvas, delay: 0 }] });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function decodePngAsset(bytes, name) {
    return decodeStillImageAsset(bytes, name, 'png', 'PNG');
  }

  function webpIsAnimated(bytes) {
    if (bytes.length < 16) return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 12;
    while (offset + 8 <= bytes.length) {
      const fourcc = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
      const size = view.getUint32(offset + 4, true);
      if (fourcc === 'ANIM' || fourcc === 'ANMF') return true;
      offset += 8 + size + (size & 1);
    }
    return false;
  }

  async function decodeAnimatedWebpWithImageDecoder(bytes, name) {
    const decoder = new window.ImageDecoder({ data: bytes, type: 'image/webp' });
    try {
      await decoder.tracks.ready;
      const track = decoder.tracks.selectedTrack;
      const frameCount = Math.max(1, track && Number.isFinite(track.frameCount) ? track.frameCount : 1);
      const frames = [];
      let width = 0;
      let height = 0;

      for (let index = 0; index < frameCount; index += 1) {
        const { image } = await decoder.decode({ frameIndex: index });
        try {
          width = image.displayWidth;
          height = image.displayHeight;
          if (!width || !height) throw new Error('This WebP has invalid dimensions.');
          const canvas = createCanvas(width, height);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(image, 0, 0, width, height);
          const durationMs = Number.isFinite(image.duration) ? image.duration / 1000 : 0;
          frames.push({ canvas, delay: normalizeDelay(durationMs) });
        } finally {
          image.close();
        }
      }

      if (frames.length === 0) throw new Error('This WebP does not contain any frames.');
      return finalizeAsset({ name, type: 'webp', width, height, frames });
    } finally {
      decoder.close();
    }
  }

  async function decodeWebpAsset(bytes, name) {
    if (webpIsAnimated(bytes)) {
      if (typeof window.ImageDecoder !== 'function') {
        throw new Error('Animated WebP is not supported in this browser. Try a Chromium-based browser.');
      }
      return decodeAnimatedWebpWithImageDecoder(bytes, name);
    }
    return decodeStillImageAsset(bytes, name, 'webp', 'WebP');
  }

  function waitForVideoReady(video) {
    return new Promise((resolve, reject) => {
      let timeoutId = 0;
      const cleanup = () => {
        video.removeEventListener('loadeddata', onReady);
        video.removeEventListener('error', onError);
        window.clearTimeout(timeoutId);
      };
      const onReady = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error('This MP4 could not be decoded by this browser.'));
      };
      if (video.readyState >= 2) {
        resolve();
        return;
      }
      video.addEventListener('loadeddata', onReady);
      video.addEventListener('error', onError);
      timeoutId = window.setTimeout(() => {
        cleanup();
        reject(new Error('Timed out loading this MP4.'));
      }, 15000);
    });
  }

  function seekVideo(video, time) {
    return new Promise((resolve, reject) => {
      let timeoutId = 0;
      const cleanup = () => {
        video.removeEventListener('seeked', onSeeked);
        video.removeEventListener('error', onError);
        window.clearTimeout(timeoutId);
      };
      const onSeeked = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error('This MP4 could not be decoded by this browser.'));
      };
      video.addEventListener('seeked', onSeeked);
      video.addEventListener('error', onError);
      timeoutId = window.setTimeout(() => {
        cleanup();
        reject(new Error('Timed out while reading this MP4.'));
      }, 5000);
      try {
        video.currentTime = time;
      } catch (error) {
        cleanup();
        reject(error);
      }
    });
  }

  async function decodeMp4Asset(bytes, name, onProgress) {
    const blob = new Blob([bytes], { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';
    document.body.append(video);

    try {
      const ready = waitForVideoReady(video);
      video.src = url;
      video.load();
      await ready;

      const sourceWidth = video.videoWidth;
      const sourceHeight = video.videoHeight;
      if (!sourceWidth || !sourceHeight) throw new Error('This MP4 has invalid dimensions.');
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) {
        throw new Error('Could not read the duration of this MP4.');
      }

      const scale = Math.min(1, MP4_MAX_SIDE / Math.max(sourceWidth, sourceHeight));
      const width = Math.max(1, Math.round(sourceWidth * scale));
      const height = Math.max(1, Math.round(sourceHeight * scale));
      const frameCount = Math.max(2, Math.min(MP4_MAX_FRAMES, Math.round(duration * MP4_FPS)));
      const delay = Math.max(20, Math.round(((duration * 1000) / frameCount) / 10) * 10);
      const frames = [];

      if (onProgress) onProgress(`Extracting frame 1 of ${frameCount}…`, 0);
      for (let index = 0; index < frameCount; index += 1) {
        if (index > 0) {
          const time = Math.min((index / frameCount) * duration, Math.max(0, duration - 0.001));
          await seekVideo(video, time);
        }
        const canvas = createCanvas(width, height);
        const context = canvas.getContext('2d');
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        context.drawImage(video, 0, 0, width, height);
        frames.push({ canvas, delay });

        if (onProgress) {
          const percent = Math.round(((index + 1) / frameCount) * 100);
          onProgress(`Extracting frame ${index + 1} of ${frameCount}…`, percent);
        }
        if (index % 4 === 3) await new Promise((resolve) => window.setTimeout(resolve, 0));
      }

      return finalizeAsset({ name, type: 'mp4', width, height, frames });
    } finally {
      try {
        video.pause();
      } catch (error) {
        // Ignore cleanup errors.
      }
      video.removeAttribute('src');
      try {
        video.load();
      } catch (error) {
        // Ignore cleanup errors.
      }
      video.remove();
      URL.revokeObjectURL(url);
    }
  }

  async function loadAsset(file, onProgress) {
    if (!file) throw new Error('No file was provided.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImageType(bytes);
    if (!type) throw new Error('Unsupported file. Please choose a GIF, PNG, WebP, or MP4.');
    const fallbackName = type === 'gif' ? 'image.gif' : type === 'mp4' ? 'video.mp4' : type === 'webp' ? 'image.webp' : 'image.png';
    const name = file.name && file.name.trim() ? file.name.trim() : fallbackName;
    if (type === 'gif') return decodeGifAsset(bytes, name);
    if (type === 'mp4') return decodeMp4Asset(bytes, name, onProgress);
    if (type === 'webp') return decodeWebpAsset(bytes, name);
    return decodePngAsset(bytes, name);
  }

  // ---------- Rendering ----------

  function assetFrameRange(asset) {
    const last = asset.frames.length - 1;
    const range = asset.frameRange;
    if (!range) return { start: 0, end: last };
    const start = clamp(Math.round(range.start), 0, last);
    const end = clamp(Math.round(range.end), start, last);
    return { start, end };
  }

  function assetPlayFrameCount(asset) {
    const { start, end } = assetFrameRange(asset);
    return end - start + 1;
  }

  function assetIsAnimated(asset) {
    const { start, end } = assetFrameRange(asset);
    return end > start;
  }

  function assetPlayDuration(asset) {
    const { start, end } = assetFrameRange(asset);
    if (end <= start) return 0;
    let total = 0;
    for (let index = start; index <= end; index += 1) total += asset.frames[index].delay;
    return total;
  }

  function assetFrameIndexAt(asset, time) {
    const frames = asset.frames;
    const { start, end } = assetFrameRange(asset);
    if (end <= start) return start;
    let total = 0;
    for (let index = start; index <= end; index += 1) total += frames[index].delay;
    if (total <= 0) return start;
    let local = time % total;
    if (local < 0) local += total;
    let cursor = 0;
    for (let index = start; index <= end; index += 1) {
      cursor += frames[index].delay;
      if (local < cursor) return index;
    }
    return end;
  }

  function pickFrame(asset, time) {
    return asset.frames[assetFrameIndexAt(asset, time)];
  }

  function wrapText(ctx, text, maxWidth) {
    const output = [];
    const paragraphs = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');

    for (const paragraph of paragraphs) {
      if (paragraph === '') {
        output.push('');
        continue;
      }

      const words = paragraph.split(/\s+/).filter(Boolean);
      let line = '';

      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth) {
          line = candidate;
          continue;
        }

        if (line) {
          output.push(line);
          line = '';
        }

        if (ctx.measureText(word).width <= maxWidth) {
          line = word;
          continue;
        }

        let chunk = '';
        for (const character of word) {
          if (chunk && ctx.measureText(chunk + character).width > maxWidth) {
            output.push(chunk);
            chunk = character;
          } else {
            chunk += character;
          }
        }
        line = chunk;
      }

      output.push(line);
    }

    return output;
  }

  function resolveFontWeight(value) {
    const weight = Number(value);
    return FONT_WEIGHTS.includes(weight) ? weight : DEFAULT_FONT_WEIGHT;
  }

  function resolveFontFamilyKey(value) {
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(FONT_STACKS, value)
      ? value
      : DEFAULT_FONT_KEY;
  }

  function resolveFontFamily(value) {
    return FONT_STACKS[resolveFontFamilyKey(value)];
  }

  function inkMetric(value, fallback) {
    return Number.isFinite(value) ? Math.max(0, value) : fallback;
  }

  // A small, font-scaled cushion between the text and the box edge.
  function textPaddingFor(fontSize) {
    return Math.min(MAX_TEXT_PADDING, Math.max(2, Math.round(fontSize * TEXT_PADDING_RATIO)));
  }

  function textLayoutForSize(ctx, text, width, height, fontSize, fontWeight, fontFamily) {
    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    // The fit uses the glyph ink instead of the line box, leaving a small padding on every side.
    const padding = textPaddingFor(fontSize);
    const innerWidth = Math.max(1, width - padding * 2);
    const lines = wrapText(ctx, text, innerWidth);
    const lineHeight = fontSize * LINE_HEIGHT;
    let maxLineWidth = 0;
    let inkAscent = 0;
    let inkDescent = 0;
    for (const line of lines) {
      const metrics = ctx.measureText(line);
      maxLineWidth = Math.max(maxLineWidth, metrics.width);
      inkAscent = Math.max(inkAscent, inkMetric(metrics.actualBoundingBoxAscent, fontSize * 0.8));
      inkDescent = Math.max(inkDescent, inkMetric(metrics.actualBoundingBoxDescent, fontSize * 0.2));
    }
    const blockHeight = (lines.length - 1) * lineHeight + inkAscent + inkDescent;
    return {
      fontSize,
      lines,
      lineHeight,
      inkAscent,
      inkDescent,
      fits: maxLineWidth <= innerWidth + 0.5 && blockHeight + padding * 2 <= height + 0.01
    };
  }

  function fitTextToBox(ctx, text, width, height, fontWeight, fontFamily) {
    const maxFontSize = Math.max(MIN_FONT_SIZE, Math.ceil(height * 2));
    let low = MIN_FONT_SIZE;
    let high = maxFontSize;
    let best = null;

    while (low <= high) {
      const middle = Math.floor((low + high) / 2);
      const layout = textLayoutForSize(ctx, text, width, height, middle, fontWeight, fontFamily);
      if (layout.fits) {
        best = layout;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }

    return best || textLayoutForSize(ctx, text, width, height, MIN_FONT_SIZE, fontWeight, fontFamily);
  }

  function drawTextBox(ctx, overlay) {
    const { x, y, width, height } = overlay;
    const rotation = ((overlay.rotation || 0) * Math.PI) / 180;

    ctx.save();
    ctx.translate(x + width / 2, y + height / 2);
    if (rotation) ctx.rotate(rotation);
    ctx.translate(-width / 2, -height / 2);

    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();

    ctx.fillStyle = overlay.bgColor;
    ctx.fillRect(0, 0, width, height);

    const text = overlay.text ?? '';
    if (text.length > 0) {
      const fontWeight = resolveFontWeight(overlay.fontWeight);
      const fontFamily = resolveFontFamily(overlay.fontFamily);
      const layout = overlay.fontSize
        ? textLayoutForSize(ctx, text, width, height, overlay.fontSize, fontWeight, fontFamily)
        : fitTextToBox(ctx, text, width, height, fontWeight, fontFamily);
      ctx.font = `${fontWeight} ${layout.fontSize}px ${fontFamily}`;
      ctx.fillStyle = overlay.textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';

      const blockHeight = (layout.lines.length - 1) * layout.lineHeight + layout.inkAscent + layout.inkDescent;
      const firstBaseline = (height - blockHeight) / 2 + layout.inkAscent;
      const centerX = width / 2;

      for (let index = 0; index < layout.lines.length; index += 1) {
        ctx.fillText(layout.lines[index], centerX, firstBaseline + index * layout.lineHeight);
      }
    }

    drawOverlayBorder(ctx, 0, 0, width, height, overlay.borderWidth, overlay.borderColor);
    ctx.restore();
  }

  // Draws the border inside the rect so it never changes the overlay's footprint.
  function drawOverlayBorder(ctx, x, y, width, height, borderWidth, borderColor) {
    const thickness = Math.min(Number(borderWidth) || 0, width / 2, height / 2);
    if (!(thickness > 0)) return;
    ctx.save();
    ctx.lineWidth = thickness;
    ctx.strokeStyle = borderColor || '#000000';
    ctx.strokeRect(x + thickness / 2, y + thickness / 2, width - thickness, height - thickness);
    ctx.restore();
  }

  function drawScene(ctx, time, view = { x: 0, y: 0, width: canvasWidth(), height: canvasHeight() }) {
    const base = state.base;
    if (!base) return;

    ctx.save();
    ctx.translate(-view.x, -view.y);
    // The background fills the whole view, including any area the viewport reaches past the canvas.
    ctx.fillStyle = state.background;
    ctx.fillRect(view.x, view.y, view.width, view.height);

    const baseFrame = pickFrame(base, time);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(baseFrame.canvas, 0, 0, base.width, base.height);

    for (const overlay of state.overlays) {
      if (overlay.type === 'text') {
        drawTextBox(ctx, overlay);
      } else {
        const frame = pickFrame(overlay.asset, time);
        const rotation = ((overlay.rotation || 0) * Math.PI) / 180;
        ctx.save();
        ctx.translate(overlay.x + overlay.width / 2, overlay.y + overlay.height / 2);
        if (rotation) ctx.rotate(rotation);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const crop = overlay.crop;
        if (crop) {
          ctx.drawImage(
            frame.canvas,
            crop.x,
            crop.y,
            crop.width,
            crop.height,
            -overlay.width / 2,
            -overlay.height / 2,
            overlay.width,
            overlay.height
          );
        } else {
          ctx.drawImage(frame.canvas, -overlay.width / 2, -overlay.height / 2, overlay.width, overlay.height);
        }
        drawOverlayBorder(
          ctx,
          -overlay.width / 2,
          -overlay.height / 2,
          overlay.width,
          overlay.height,
          overlay.borderWidth,
          overlay.borderColor
        );
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function activeTime() {
    if (state.timelineDuration <= 0) return 0;
    const time = state.elapsed % state.timelineDuration;
    return time < 0 ? time + state.timelineDuration : time;
  }

  function renderPreview() {
    if (!state.base) return;
    const time = activeTime();
    const extent = stageExtent();
    previewCtx.clearRect(0, 0, extent.width, extent.height);
    drawScene(previewCtx, time, extent);
    updateFrameReadout(time);
    updateFramePlayhead(time);
  }

  // ---------- Timeline and playback ----------

  function assetTimeline(asset) {
    const { start, end } = assetFrameRange(asset);
    const entries = [];
    let cursor = 0;
    for (let index = start; index <= end; index += 1) {
      const duration = end > start ? asset.frames[index].delay : 0;
      entries.push({ start: cursor, duration, index });
      cursor += duration;
    }
    return entries;
  }

  function rebuildTimeline() {
    if (!state.base) {
      state.timeline = [];
      state.timelineDuration = 0;
      return;
    }

    if (assetIsAnimated(state.base)) {
      state.timeline = assetTimeline(state.base);
    } else {
      let source = null;
      for (const overlay of state.overlays) {
        if (
          overlay.type === 'image' &&
          assetIsAnimated(overlay.asset) &&
          (!source || assetPlayDuration(overlay.asset) > assetPlayDuration(source))
        ) {
          source = overlay.asset;
        }
      }
      state.timeline = source ? assetTimeline(source) : [{ start: 0, duration: 0, index: 0 }];
    }

    state.timelineDuration = state.timeline.reduce((total, entry) => total + entry.duration, 0);
  }

  function playTick(now) {
    if (!state.isPlaying || !state.base || state.timelineDuration <= 0) return;
    state.elapsed = (now - state.playOrigin) % state.timelineDuration;
    renderPreview();
    state.rafId = requestAnimationFrame(playTick);
  }

  function startPlayback() {
    if (!state.base || state.timelineDuration <= 0) return;
    state.isPlaying = true;
    state.playOrigin = performance.now() - (state.elapsed % state.timelineDuration);
    cancelAnimationFrame(state.rafId);
    state.rafId = requestAnimationFrame(playTick);
    updatePlayButton();
  }

  function pausePlayback() {
    state.isPlaying = false;
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    updatePlayButton();
  }

  function togglePlayback() {
    if (!state.base || state.timelineDuration <= 0) return;
    if (state.isPlaying) pausePlayback();
    else startPlayback();
  }

  function rebuildAndSyncPlayback() {
    const wasStatic = state.timelineDuration <= 0;
    cancelAnimationFrame(state.rafId);
    state.rafId = 0;
    rebuildTimeline();

    if (state.timelineDuration > 0) {
      if (wasStatic) state.elapsed = 0;
      state.elapsed %= state.timelineDuration;
      if (wasStatic || state.isPlaying) {
        state.isPlaying = true;
        state.playOrigin = performance.now() - state.elapsed;
        state.rafId = requestAnimationFrame(playTick);
      }
    } else {
      state.isPlaying = false;
      state.elapsed = 0;
    }

    updatePlayButton();
  }

  function updateFrameReadout(time) {
    let label = 'Still image';
    if (state.timeline.length > 1) {
      let frameIndex = 0;
      for (let index = 0; index < state.timeline.length; index += 1) {
        const entry = state.timeline[index];
        if (time >= entry.start && time < entry.start + entry.duration) {
          frameIndex = index;
          break;
        }
      }
      label = `Frame ${frameIndex + 1} / ${state.timeline.length}`;
    }
    if (dom.frameReadout.textContent !== label) dom.frameReadout.textContent = label;
  }

  function updatePlayButton() {
    const animated = state.timelineDuration > 0;
    dom.playToggle.disabled = !animated;
    dom.playToggle.classList.toggle('is-playing', animated && state.isPlaying);
    dom.playToggle.setAttribute('aria-label', animated ? (state.isPlaying ? 'Pause' : 'Play') : 'Still image');
    dom.playToggle.title = animated ? (state.isPlaying ? 'Pause animation' : 'Play animation') : 'No animation in this image';
  }

  function updateStageMeta() {
    if (!state.base) {
      dom.stageMeta.textContent = '';
      return;
    }
    const view = getOutputView();
    const animation = state.timelineDuration > 0
      ? `${state.timeline.length} frames · ${formatDuration(state.timelineDuration)}`
      : 'Still image';
    const crop = state.viewport ? ' · Cropped' : '';
    dom.stageMeta.textContent = `${view.width} × ${view.height} · ${animation}${crop}`;
  }

  // ---------- Crop viewport ----------

  function updateCropUI() {
    const cropping = Boolean(state.viewport);
    dom.cropMeta.hidden = !cropping;
    dom.cropResetBtn.hidden = !cropping;
    dom.cropHint.hidden = !cropping;
    dom.canvasShell.classList.toggle('is-cropping', cropping);

    for (const button of dom.cropPresets) {
      const ratio = Number(button.dataset.aspect);
      const active = cropping && ratio > 0 && Math.abs(state.viewport.width / state.viewport.height - ratio) / ratio < 0.02;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }

    for (const dot of dom.extendDots) {
      const labels = DOT_LABELS[dot.dataset.side];
      if (!labels) continue;
      dot.title = labels.title;
      dot.setAttribute('aria-label', labels.aria);
    }

    updateCropMeta();
    updateCropFrame();
    if (!state.picker && !state.drag) dom.stageCanvas.style.cursor = defaultStageCursor();
  }

  // Cuts the crop to the largest frame of the given aspect ratio, keeping its current center.
  function applyAspectPreset(ratio) {
    if (!state.base || isBusy() || !Number.isFinite(ratio) || ratio <= 0) return;
    const canvasW = canvasWidth();
    const canvasH = canvasHeight();
    let width = canvasW;
    let height = Math.round(width / ratio);
    if (height > canvasH) {
      height = canvasH;
      width = Math.round(height * ratio);
    }
    width = clamp(width, MIN_VIEWPORT_SIZE, canvasW);
    height = clamp(height, MIN_VIEWPORT_SIZE, canvasH);
    const centerX = state.viewport ? state.viewport.x + state.viewport.width / 2 : canvasW / 2;
    const centerY = state.viewport ? state.viewport.y + state.viewport.height / 2 : canvasH / 2;
    applyCrop({
      x: clamp(Math.round(centerX - width / 2), 0, Math.max(0, canvasW - width)),
      y: clamp(Math.round(centerY - height / 2), 0, Math.max(0, canvasH - height)),
      width,
      height
    });
  }

  function updateCropMeta() {
    dom.cropMeta.textContent = state.viewport
      ? `Crop ${state.viewport.width} × ${state.viewport.height} px at ${state.viewport.x}, ${state.viewport.y}`
      : '';
  }

  // Draws the crop frame over the stage: the parts of the media outside it stay visible but dimmed,
  // and the part of the viewport that reaches past the canvas shows the background color.
  function updateCropFrame() {
    updateStageCanvasBox();
    const cropping = Boolean(state.viewport) && Boolean(state.base);
    if (!cropping) {
      dom.cropFrame.hidden = true;
      dom.cropDim.hidden = true;
      dom.cropCenterDot.hidden = true;
      for (const dot of dom.extendDots) {
        dot.style.left = '';
        dot.style.top = '';
        dot.style.right = '';
        dot.style.bottom = '';
      }
      return;
    }

    const scaleX = parseFloat(dom.canvasShell.style.width) / canvasWidth() || 1;
    const scaleY = parseFloat(dom.canvasShell.style.height) / canvasHeight() || 1;
    const left = state.viewport.x * scaleX;
    const top = state.viewport.y * scaleY;
    const width = Math.max(1, state.viewport.width * scaleX);
    const height = Math.max(1, state.viewport.height * scaleY);

    dom.cropFrame.hidden = false;
    dom.cropFrame.style.left = `${left}px`;
    dom.cropFrame.style.top = `${top}px`;
    dom.cropFrame.style.width = `${width}px`;
    dom.cropFrame.style.height = `${height}px`;
    updateCropDim(left, top, width, height, scaleX, scaleY);

    // A dot in the middle of the viewport helps line it up while it is being dragged around.
    const moving = Boolean(state.drag) && state.drag.mode === 'crop-move';
    dom.cropCenterDot.hidden = !moving;
    if (moving) {
      dom.cropCenterDot.style.left = `${left + width / 2}px`;
      dom.cropCenterDot.style.top = `${top + height / 2}px`;
    }

    // The movers follow the crop frame so the same dots resize the viewport while cropping.
    const moverPositions = {
      n: { left: left + width / 2, top: top - 18 },
      s: { left: left + width / 2, top: top + height + 6 },
      e: { left: left + width + 6, top: top + height / 2 },
      w: { left: left - 18, top: top + height / 2 },
      nw: { left: left - 18, top: top - 18 },
      ne: { left: left + width + 6, top: top - 18 },
      se: { left: left + width + 6, top: top + height + 6 },
      sw: { left: left - 18, top: top + height + 6 }
    };
    for (const dot of dom.extendDots) {
      const position = moverPositions[dot.dataset.side];
      if (!position) continue;
      dot.style.left = `${position.left}px`;
      dot.style.top = `${position.top}px`;
      dot.style.right = 'auto';
      dot.style.bottom = 'auto';
    }
  }

  // Dims the parts of the stage content that sit outside the viewport with four strips clamped to
  // the content bounds, so the empty stage around the content keeps its own colour.
  function updateCropDim(left, top, width, height, scaleX, scaleY) {
    const extent = stageExtent();
    const areaLeft = extent.x * scaleX;
    const areaTop = extent.y * scaleY;
    const areaWidth = extent.width * scaleX;
    const areaHeight = extent.height * scaleY;
    const areaRight = areaLeft + areaWidth;
    const areaBottom = areaTop + areaHeight;
    const viewLeft = clamp(left, areaLeft, areaRight);
    const viewRight = clamp(left + width, areaLeft, areaRight);
    const viewTop = clamp(top, areaTop, areaBottom);
    const viewBottom = clamp(top + height, areaTop, areaBottom);

    dom.cropDim.hidden = false;
    dom.cropDim.style.left = `${areaLeft}px`;
    dom.cropDim.style.top = `${areaTop}px`;
    dom.cropDim.style.width = `${areaWidth}px`;
    dom.cropDim.style.height = `${areaHeight}px`;
    const parts = dom.cropDimParts;
    setCropDimPart(parts.top, 0, 0, areaWidth, viewTop - areaTop);
    setCropDimPart(parts.bottom, 0, viewBottom - areaTop, areaWidth, areaBottom - viewBottom);
    setCropDimPart(parts.left, 0, viewTop - areaTop, viewLeft - areaLeft, viewBottom - viewTop);
    setCropDimPart(parts.right, viewRight - areaLeft, viewTop - areaTop, areaRight - viewRight, viewBottom - viewTop);
  }

  function setCropDimPart(element, left, top, width, height) {
    if (width <= 0.5 || height <= 0.5) {
      element.hidden = true;
      return;
    }
    element.hidden = false;
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
    element.style.width = `${width}px`;
    element.style.height = `${height}px`;
  }

  function setViewport(viewport) {
    state.viewport = viewport;
    if (state.drag) onDragEnd();
    layoutStage();
    updateCropUI();
    updateStageMeta();
    renderPreview();
  }

  function fullCanvasViewport() {
    return { x: 0, y: 0, width: canvasWidth(), height: canvasHeight() };
  }

  function isFullCanvasViewport(viewport) {
    return (
      viewport.x === 0 &&
      viewport.y === 0 &&
      viewport.width === canvasWidth() &&
      viewport.height === canvasHeight()
    );
  }

  function resetViewport() {
    if (!state.base || !state.viewport) return;
    setViewport(null);
  }

  // ---------- Stage sizing and selection ----------

  function getOverlayById(id) {
    if (id === null || id === undefined) return null;
    return state.overlays.find((overlay) => String(overlay.id) === String(id)) || null;
  }

  function getSelectedOverlay() {
    return getOverlayById(state.selectedId);
  }

  function layoutStage() {
    if (!state.base) return;
    const viewport = dom.canvasViewport;
    const style = window.getComputedStyle(viewport);
    const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const availableWidth = Math.max(20, viewport.clientWidth - padX);
    const availableHeight = Math.max(20, viewport.clientHeight - padY);
    const width = canvasWidth();
    const height = canvasHeight();
    // Fit the stage to the base media plus whatever the crop reaches into, so an expanded crop
    // stays visible; a little slack is kept around it for the edge movers.
    const extent = stageExtent();
    const slackX = Math.min(STAGE_MARGIN, availableWidth * 0.12);
    const slackY = Math.min(STAGE_MARGIN, availableHeight * 0.12);
    const scale = Math.min(
      Math.max(20, availableWidth - slackX * 2) / extent.width,
      Math.max(20, availableHeight - slackY * 2) / extent.height
    );
    dom.canvasShell.style.width = `${Math.max(1, width * scale)}px`;
    dom.canvasShell.style.height = `${Math.max(1, height * scale)}px`;
    // Centre the whole stage extent rather than only the base media.
    const shiftX = (width / 2 - (extent.x + extent.width / 2)) * scale;
    const shiftY = (height / 2 - (extent.y + extent.height / 2)) * scale;
    dom.canvasShell.style.transform = shiftX || shiftY ? `translate(${shiftX}px, ${shiftY}px)` : '';
    // Zoomed-in small GIFs look best with crisp pixels instead of browser blur.
    dom.stageCanvas.style.imageRendering = scale > 1.5 ? 'pixelated' : 'auto';
    updateSelectionBox();
    updateCropFrame();
  }

  function updateSelectionBox() {
    const overlay = getSelectedOverlay();
    if (!overlay || !state.base) {
      dom.selection.hidden = true;
      return;
    }
    const rect = dom.canvasShell.getBoundingClientRect();
    const scaleX = rect.width / canvasWidth();
    const scaleY = rect.height / canvasHeight();
    dom.selection.hidden = false;
    dom.selection.style.left = `${overlay.x * scaleX}px`;
    dom.selection.style.top = `${overlay.y * scaleY}px`;
    dom.selection.style.width = `${overlay.width * scaleX}px`;
    dom.selection.style.height = `${overlay.height * scaleY}px`;
    dom.selection.style.transform = overlay.rotation ? `rotate(${overlay.rotation}deg)` : '';
  }

  function clientToStage(clientX, clientY) {
    const rect = dom.canvasShell.getBoundingClientRect();
    const scaleX = state.base ? rect.width / canvasWidth() : 1;
    const scaleY = state.base ? rect.height / canvasHeight() : 1;
    return {
      x: scaleX ? (clientX - rect.left) / scaleX : 0,
      y: scaleY ? (clientY - rect.top) / scaleY : 0
    };
  }

  function pointInOverlay(point, overlay) {
    const angle = -((overlay.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const dx = point.x - (overlay.x + overlay.width / 2);
    const dy = point.y - (overlay.y + overlay.height / 2);
    const localX = dx * cos - dy * sin + overlay.width / 2;
    const localY = dx * sin + dy * cos + overlay.height / 2;
    return localX >= 0 && localX <= overlay.width && localY >= 0 && localY <= overlay.height;
  }

  function hitTest(point) {
    for (let index = state.overlays.length - 1; index >= 0; index -= 1) {
      if (pointInOverlay(point, state.overlays[index])) return state.overlays[index];
    }
    return null;
  }

  function resizeOverlay(overlay, original, direction, dx, dy, bounds) {
    const boundsWidth = bounds.maxX - bounds.minX;
    const boundsHeight = bounds.maxY - bounds.minY;
    const minWidth = Math.min(overlay.type === 'text' ? MIN_TEXT_SIZE : MIN_IMAGE_SIZE, boundsWidth);
    const minHeight = Math.min(overlay.type === 'text' ? MIN_TEXT_SIZE : MIN_IMAGE_SIZE, boundsHeight);
    const rotation = normalizeRotation(original.rotation || 0);

    if (rotation === 0) {
      let left = original.x;
      let top = original.y;
      let right = original.x + original.width;
      let bottom = original.y + original.height;

      if (direction.includes('e')) right = clamp(original.x + original.width + dx, left + minWidth, bounds.maxX);
      if (direction.includes('s')) bottom = clamp(original.y + original.height + dy, top + minHeight, bounds.maxY);
      if (direction.includes('w')) left = clamp(original.x + dx, bounds.minX, right - minWidth);
      if (direction.includes('n')) top = clamp(original.y + dy, bounds.minY, bottom - minHeight);

      const width = clamp(Math.round(right - left), minWidth, boundsWidth);
      const height = clamp(Math.round(bottom - top), minHeight, boundsHeight);
      overlay.width = width;
      overlay.height = height;
      overlay.x = clamp(Math.round(left), bounds.minX, bounds.maxX - width);
      overlay.y = clamp(Math.round(top), bounds.minY, bounds.maxY - height);
      return;
    }

    const angle = (rotation * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const localDx = dx * cos + dy * sin;
    const localDy = -dx * sin + dy * cos;

    let left = -original.width / 2;
    let right = original.width / 2;
    let top = -original.height / 2;
    let bottom = original.height / 2;

    if (direction.includes('e')) right += localDx;
    if (direction.includes('w')) left += localDx;
    if (direction.includes('s')) bottom += localDy;
    if (direction.includes('n')) top += localDy;

    const width = clamp(right - left, minWidth, boundsWidth);
    const height = clamp(bottom - top, minHeight, boundsHeight);
    if (direction.includes('e')) right = left + width;
    else if (direction.includes('w')) left = right - width;
    if (direction.includes('s')) bottom = top + height;
    else if (direction.includes('n')) top = bottom - height;

    const offsetX = (left + right) / 2;
    const offsetY = (top + bottom) / 2;
    const oldCenterX = original.x + original.width / 2;
    const oldCenterY = original.y + original.height / 2;
    const newCenterX = oldCenterX + offsetX * cos - offsetY * sin;
    const newCenterY = oldCenterY + offsetX * sin + offsetY * cos;

    overlay.width = Math.round(width);
    overlay.height = Math.round(height);
    overlay.x = Math.round(newCenterX - overlay.width / 2);
    overlay.y = Math.round(newCenterY - overlay.height / 2);
  }

  // Overlays may sit anywhere on the canvas or in the background space the crop reaches into.
  function overlayBounds() {
    let minX = 0;
    let minY = 0;
    let maxX = canvasWidth();
    let maxY = canvasHeight();
    if (state.viewport) {
      minX = Math.min(minX, state.viewport.x);
      minY = Math.min(minY, state.viewport.y);
      maxX = Math.max(maxX, state.viewport.x + state.viewport.width);
      maxY = Math.max(maxY, state.viewport.y + state.viewport.height);
    }
    return { minX, minY, maxX, maxY };
  }

  function defaultStageCursor() {
    return state.viewport ? 'move' : 'default';
  }

  function applyCrop(viewport) {
    const next = isFullCanvasViewport(viewport) ? null : viewport;
    const created = !state.viewport && Boolean(next);
    state.viewport = next;
    if (created) {
      showToast('The rendered GIF uses the bordered area. Drag the canvas to move it, or drag the dots to resize it.', 'info');
    }
    if (!state.drag) layoutStage();
    updateCropUI();
    updateStageMeta();
    renderPreview();
  }

  // Resizes the crop from one edge, or from a corner when the side names two edges. The crop can
  // grow past the base media without a limit; the stage zooms out to fit once the drag ends.
  function resizeViewportEdges(original, side, dx, dy) {
    let left = original.x;
    let top = original.y;
    let right = original.x + original.width;
    let bottom = original.y + original.height;

    if (side.includes('e')) {
      right = Math.max(left + MIN_VIEWPORT_SIZE, Math.round(right + dx));
    } else if (side.includes('w')) {
      left = Math.min(right - MIN_VIEWPORT_SIZE, Math.round(left + dx));
    }
    if (side.includes('s')) {
      bottom = Math.max(top + MIN_VIEWPORT_SIZE, Math.round(bottom + dy));
    } else if (side.includes('n')) {
      top = Math.min(bottom - MIN_VIEWPORT_SIZE, Math.round(top + dy));
    }

    return { x: left, y: top, width: right - left, height: bottom - top };
  }

  // Resizes the crop from a corner while keeping the aspect ratio it had when the drag started.
  function resizeViewportCorner(original, side, dx, dy) {
    const growsRight = side.includes('e');
    const growsDown = side.includes('s');
    const anchorX = growsRight ? original.x : original.x + original.width;
    const anchorY = growsDown ? original.y : original.y + original.height;
    const ratio = original.width / original.height || 1;

    let width = Math.max(MIN_VIEWPORT_SIZE, growsRight ? original.width + dx : original.width - dx);
    let height = Math.max(MIN_VIEWPORT_SIZE, growsDown ? original.height + dy : original.height - dy);
    if (width / height > ratio) width = height * ratio;
    else height = width / ratio;
    width = Math.max(MIN_VIEWPORT_SIZE, Math.round(width));
    height = Math.max(MIN_VIEWPORT_SIZE, Math.round(width / ratio));

    return {
      x: growsRight ? anchorX : anchorX - width,
      y: growsDown ? anchorY : anchorY - height,
      width,
      height
    };
  }

  function onDragMove(event) {
    const drag = state.drag;
    if (!drag) return;
    event.preventDefault();

    if (drag.mode === 'crop-resize') {
      const dx = (event.clientX - drag.startClient.x) / drag.startScale;
      const dy = (event.clientY - drag.startClient.y) / drag.startScale;
      const original = drag.originalViewport;
      const side = drag.side;
      const corner = side.length === 2;
      let next = corner && event.shiftKey
        ? resizeViewportCorner(original, side, dx, dy)
        : resizeViewportEdges(original, side, dx, dy);
      if (event.shiftKey) {
        setSnapGuides(null, null);
      } else {
        const scale = dom.canvasShell.getBoundingClientRect().width / canvasWidth() || 1;
        const snapped = snapCropResize(next, side, SNAP_THRESHOLD_PX / scale, original);
        next = snapped.rect;
        setSnapGuides(snapped.guideX, snapped.guideY);
      }
      applyCrop(next);
      return;
    }

    if (drag.mode === 'crop-move') {
      const dx = (event.clientX - drag.startClient.x) / drag.startScale;
      const dy = (event.clientY - drag.startClient.y) / drag.startScale;
      const original = drag.originalViewport;
      let x = Math.round(original.x + dx);
      let y = Math.round(original.y + dy);
      let guideX = null;
      let guideY = null;
      if (!event.shiftKey) {
        const scale = dom.canvasShell.getBoundingClientRect().width / canvasWidth() || 1;
        const snapped = snapRectMove(x, y, original.width, original.height, SNAP_THRESHOLD_PX / scale);
        x = snapped.x;
        y = snapped.y;
        guideX = snapped.guideX;
        guideY = snapped.guideY;
      }
      setSnapGuides(guideX, guideY);
      applyCrop({ ...original, x, y });
      return;
    }

    const point = clientToStage(event.clientX, event.clientY);
    const overlay = drag.overlay;
    const base = state.base;
    if (!overlay || !base) return;

    if (drag.mode === 'rotate') {
      const pointerAngle =
        (Math.atan2(point.y - drag.center.y, point.x - drag.center.x) * 180) / Math.PI;
      let rotation = normalizeRotation(drag.originalRotation + pointerAngle - drag.startAngle);
      if (event.shiftKey) rotation = normalizeRotation(Math.round(rotation / 15) * 15);
      overlay.rotation = rotation;
      updateSelectionBox();
      renderPreview();
      return;
    }

    const dx = point.x - drag.start.x;
    const dy = point.y - drag.start.y;
    const bounds = overlayBounds();
    const snapTargets = overlaySnapTargets();
    // Snapping to the output centre and the base media edges is on unless Shift is held (or the overlay is rotated).
    const scale = dom.canvasShell.getBoundingClientRect().width / canvasWidth() || 1;
    const snapping = !event.shiftKey && normalizeRotation(drag.original.rotation || 0) === 0;

    if (drag.mode === 'move') {
      let x = Math.round(drag.original.x + dx);
      let y = Math.round(drag.original.y + dy);
      let guideX = null;
      let guideY = null;
      if (snapping) {
        const snapped = snapRectMove(x, y, overlay.width, overlay.height, SNAP_THRESHOLD_PX / scale, snapTargets);
        x = snapped.x;
        y = snapped.y;
        guideX = snapped.guideX;
        guideY = snapped.guideY;
      }
      overlay.x = clamp(x, bounds.minX, Math.max(bounds.minX, bounds.maxX - overlay.width));
      overlay.y = clamp(y, bounds.minY, Math.max(bounds.minY, bounds.maxY - overlay.height));
      setSnapGuides(guideX, guideY);
    } else {
      resizeOverlay(overlay, drag.original, drag.direction, dx, dy, bounds);
      if (snapping) {
        const guides = snapOverlayResize(overlay, drag.direction, SNAP_THRESHOLD_PX / scale, snapTargets);
        setSnapGuides(guides.guideX, guides.guideY);
      } else {
        setSnapGuides(null, null);
      }
    }

    updateSelectionBox();
    updateSelectionMeta();
    renderPreview();
  }

  function onDragEnd() {
    if (!state.drag) return;
    state.drag = null;
    document.body.style.cursor = '';
    dom.stageCanvas.style.cursor = defaultStageCursor();
    setSnapGuides(null, null);
    window.removeEventListener('pointermove', onDragMove);
    window.removeEventListener('pointerup', onDragEnd);
    window.removeEventListener('pointercancel', onDragEnd);
    // Re-fit the stage now that the crop stopped changing, so an expanded crop stays on screen.
    layoutStage();
  }

  function canvasSnapTargets() {
    return {
      x: [0, canvasWidth() / 2, canvasWidth()],
      y: [0, canvasHeight() / 2, canvasHeight()]
    };
  }

  function snapValueToTarget(value, targets, threshold) {
    let best = null;
    let bestDistance = threshold;
    for (const target of targets) {
      const distance = Math.abs(target - value);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = target;
      }
    }
    return best;
  }

  // Snap lines for an overlay: the base media edges plus the edges and centre of the output, which
  // is the crop viewport when one is active instead of the base media.
  function overlaySnapTargets() {
    const view = getOutputView();
    return {
      x: uniqueValues([0, canvasWidth(), view.x, view.x + view.width / 2, view.x + view.width]),
      y: uniqueValues([0, canvasHeight(), view.y, view.y + view.height / 2, view.y + view.height])
    };
  }

  function uniqueValues(values) {
    return values.filter((value, index) => values.indexOf(value) === index);
  }

  // Snaps the nearest edge or centre of a rect to the canvas centre lines / edges.
  function snapRectMove(x, y, width, height, threshold, targets = canvasSnapTargets()) {
    let nextX = x;
    let nextY = y;
    let guideX = null;
    let guideY = null;
    let bestX = threshold + 0.001;
    let bestY = threshold + 0.001;

    for (const offset of [0, width / 2, width]) {
      const anchor = x + offset;
      for (const target of targets.x) {
        const distance = Math.abs(target - anchor);
        if (distance < bestX) {
          bestX = distance;
          nextX = Math.round(x + (target - anchor));
          guideX = target;
        }
      }
    }
    for (const offset of [0, height / 2, height]) {
      const anchor = y + offset;
      for (const target of targets.y) {
        const distance = Math.abs(target - anchor);
        if (distance < bestY) {
          bestY = distance;
          nextY = Math.round(y + (target - anchor));
          guideY = target;
        }
      }
    }
    return { x: nextX, y: nextY, guideX, guideY };
  }

  // Snap points for the crop viewport: the borders and centre of the resize window, plus the canvas
  // borders that currently fall inside it (canvas borders outside the window are ignored).
  function viewportSnapTargets(startWindow, rect) {
    const targets = {
      x: [startWindow.x, startWindow.x + startWindow.width / 2, startWindow.x + startWindow.width],
      y: [startWindow.y, startWindow.y + startWindow.height / 2, startWindow.y + startWindow.height]
    };
    for (const edge of [0, canvasWidth()]) {
      if (edge > rect.x && edge < rect.x + rect.width) targets.x.push(edge);
    }
    for (const edge of [0, canvasHeight()]) {
      if (edge > rect.y && edge < rect.y + rect.height) targets.y.push(edge);
    }
    return targets;
  }

  // Snaps the crop viewport edges that are being dragged to the viewport's snap points.
  function snapCropResize(rect, side, threshold, startWindow) {
    const targets = viewportSnapTargets(startWindow, rect);
    let left = rect.x;
    let top = rect.y;
    let right = rect.x + rect.width;
    let bottom = rect.y + rect.height;
    let guideX = null;
    let guideY = null;

    if (side.includes('e')) {
      const target = snapValueToTarget(right, targets.x, threshold);
      if (target !== null && target - left >= MIN_VIEWPORT_SIZE) {
        right = Math.round(target);
        guideX = target;
      }
    } else if (side.includes('w')) {
      const target = snapValueToTarget(left, targets.x, threshold);
      if (target !== null && right - target >= MIN_VIEWPORT_SIZE) {
        left = Math.round(target);
        guideX = target;
      }
    }
    if (side.includes('s')) {
      const target = snapValueToTarget(bottom, targets.y, threshold);
      if (target !== null && target - top >= MIN_VIEWPORT_SIZE) {
        bottom = Math.round(target);
        guideY = target;
      }
    } else if (side.includes('n')) {
      const target = snapValueToTarget(top, targets.y, threshold);
      if (target !== null && bottom - target >= MIN_VIEWPORT_SIZE) {
        top = Math.round(target);
        guideY = target;
      }
    }

    return { rect: { x: left, y: top, width: right - left, height: bottom - top }, guideX, guideY };
  }

  // Snaps only the edges the resize handles are dragging.
  function snapOverlayResize(overlay, direction, threshold, targets = canvasSnapTargets()) {
    const minWidth = overlay.type === 'text' ? MIN_TEXT_SIZE : MIN_IMAGE_SIZE;
    const minHeight = overlay.type === 'text' ? MIN_TEXT_SIZE : MIN_IMAGE_SIZE;
    let guideX = null;
    let guideY = null;

    if (direction.includes('e')) {
      const target = snapValueToTarget(overlay.x + overlay.width, targets.x, threshold);
      const width = target === null ? 0 : Math.round(target - overlay.x);
      if (target !== null && width >= minWidth) {
        overlay.width = width;
        guideX = target;
      }
    } else if (direction.includes('w')) {
      const target = snapValueToTarget(overlay.x, targets.x, threshold);
      const width = target === null ? 0 : Math.round(overlay.x + overlay.width - target);
      if (target !== null && width >= minWidth) {
        overlay.x = Math.round(target);
        overlay.width = width;
        guideX = target;
      }
    }

    if (direction.includes('s')) {
      const target = snapValueToTarget(overlay.y + overlay.height, targets.y, threshold);
      const height = target === null ? 0 : Math.round(target - overlay.y);
      if (target !== null && height >= minHeight) {
        overlay.height = height;
        guideY = target;
      }
    } else if (direction.includes('n')) {
      const target = snapValueToTarget(overlay.y, targets.y, threshold);
      const height = target === null ? 0 : Math.round(overlay.y + overlay.height - target);
      if (target !== null && height >= minHeight) {
        overlay.y = Math.round(target);
        overlay.height = height;
        guideY = target;
      }
    }

    return { guideX, guideY };
  }

  function setSnapGuides(x, y) {
    if (x === null || x === undefined) {
      dom.snapGuideX.hidden = true;
    } else {
      dom.snapGuideX.hidden = false;
      dom.snapGuideX.style.left = `${(x / canvasWidth()) * 100}%`;
    }
    if (y === null || y === undefined) {
      dom.snapGuideY.hidden = true;
    } else {
      dom.snapGuideY.hidden = false;
      dom.snapGuideY.style.top = `${(y / canvasHeight()) * 100}%`;
    }
  }

  function beginCropMove(event) {
    if (!state.viewport) return;
    const rect = dom.canvasShell.getBoundingClientRect();
    const scale = rect.width / canvasWidth() || 1;
    state.drag = {
      mode: 'crop-move',
      startClient: { x: event.clientX, y: event.clientY },
      startScale: scale,
      originalViewport: { ...state.viewport }
    };
    event.preventDefault();
    document.body.style.cursor = 'move';
    dom.stageCanvas.style.cursor = 'move';
    updateCropFrame();
    window.addEventListener('pointermove', onDragMove);
    window.addEventListener('pointerup', onDragEnd);
    window.addEventListener('pointercancel', onDragEnd);
  }

  function beginDrag(event, mode, overlay, direction) {
    const point = clientToStage(event.clientX, event.clientY);
    state.drag = {
      mode,
      direction,
      overlay,
      start: point,
      original: {
        x: overlay.x,
        y: overlay.y,
        width: overlay.width,
        height: overlay.height,
        rotation: overlay.rotation || 0
      }
    };
    document.body.style.cursor = mode === 'move' ? 'grabbing' : 'default';
    if (mode === 'move') dom.stageCanvas.style.cursor = 'grabbing';
    window.addEventListener('pointermove', onDragMove);
    window.addEventListener('pointerup', onDragEnd);
    window.addEventListener('pointercancel', onDragEnd);
  }

  function onCanvasPointerDown(event) {
    if (!state.base || isBusy()) return;
    if (event.button !== undefined && event.button !== 0) return;
    blurTypingTarget();

    const point = clientToStage(event.clientX, event.clientY);
    const hit = hitTest(point);
    if (!hit) {
      if (state.selectedId !== null) selectOverlay(null);
      if (state.viewport) beginCropMove(event);
      return;
    }

    event.preventDefault();
    selectOverlay(hit.id);
    beginDrag(event, 'move', hit, null);
  }

  function onHandlePointerDown(event) {
    if (!state.base || isBusy()) return;
    if (event.button !== undefined && event.button !== 0) return;
    const overlay = getSelectedOverlay();
    if (!overlay) return;
    blurTypingTarget();

    event.preventDefault();
    event.stopPropagation();
    beginDrag(event, 'resize', overlay, event.currentTarget.dataset.dir);
  }

  function onRotatePointerDown(event) {
    if (!state.base || isBusy()) return;
    if (event.button !== undefined && event.button !== 0) return;
    const overlay = getSelectedOverlay();
    if (!overlay) return;
    blurTypingTarget();

    event.preventDefault();
    event.stopPropagation();
    const point = clientToStage(event.clientX, event.clientY);
    const center = {
      x: overlay.x + overlay.width / 2,
      y: overlay.y + overlay.height / 2
    };
    state.drag = {
      mode: 'rotate',
      overlay,
      center,
      startAngle: (Math.atan2(point.y - center.y, point.x - center.x) * 180) / Math.PI,
      originalRotation: normalizeRotation(overlay.rotation ?? 0)
    };
    document.body.style.cursor = 'grabbing';
    window.addEventListener('pointermove', onDragMove);
    window.addEventListener('pointerup', onDragEnd);
    window.addEventListener('pointercancel', onDragEnd);
  }

  function onExtendPointerDown(event) {
    if (!state.base || isBusy()) return;
    if (event.button !== undefined && event.button !== 0) return;
    blurTypingTarget();

    event.preventDefault();
    event.stopPropagation();
    const rect = dom.canvasShell.getBoundingClientRect();
    const scale = rect.width / canvasWidth() || 1;
    const side = event.currentTarget.dataset.side;
    state.drag = {
      mode: 'crop-resize',
      side,
      startClient: { x: event.clientX, y: event.clientY },
      startScale: scale,
      originalViewport: state.viewport ? { ...state.viewport } : fullCanvasViewport()
    };
    document.body.style.cursor = side === 'n' || side === 's' ? 'ns-resize' : 'ew-resize';
    window.addEventListener('pointermove', onDragMove);
    window.addEventListener('pointerup', onDragEnd);
    window.addEventListener('pointercancel', onDragEnd);
  }

  function onRotateDoubleClick(event) {
    event.preventDefault();
    event.stopPropagation();
    const overlay = getSelectedOverlay();
    if (!overlay) return;
    overlay.rotation = 0;
    updateSelectionBox();
    renderPreview();
  }

  function onCanvasPointerMove(event) {
    if (state.drag || !state.base || state.picker) return;
    const point = clientToStage(event.clientX, event.clientY);
    dom.stageCanvas.style.cursor = hitTest(point) ? 'grab' : defaultStageCursor();
  }

  function onCanvasDoubleClick(event) {
    if (!state.base || isBusy() || state.picker) return;
    const point = clientToStage(event.clientX, event.clientY);
    const hit = hitTest(point);
    if (!hit || hit.type !== 'text') return;
    selectOverlay(hit.id);
    dom.propText.focus();
    dom.propText.select();
  }

  // ---------- Sidebar UI ----------

  function assetTypeLabel(asset) {
    if (asset.type === 'gif') return 'GIF';
    if (asset.type === 'mp4') return 'MP4';
    if (asset.type === 'webp') return 'WebP';
    return 'PNG';
  }

  function assetOverlaySubtitle(asset) {
    if (assetIsAnimated(asset)) return `${assetPlayFrameCount(asset)} frames`;
    return assetTypeLabel(asset);
  }

  function makeLayerThumb(asset) {
    const thumb = document.createElement('span');
    thumb.className = 'layer-thumb';
    const image = document.createElement('img');
    image.src = asset.thumbnail;
    image.alt = '';
    thumb.append(image);
    return thumb;
  }

  function createLayerItem({ id, selected, thumbnail, name, subtitle, isBase, deletable }) {
    const item = document.createElement('li');
    item.className = `layer-item${selected ? ' is-selected' : ''}`;
    item.dataset.layerId = String(id);

    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'layer-main';
    main.title = isBase ? 'Base image — click to deselect' : 'Select overlay';
    main.append(thumbnail);

    const text = document.createElement('span');
    text.className = 'layer-text';
    const nameElement = document.createElement('span');
    nameElement.className = 'layer-name';
    nameElement.textContent = name;
    nameElement.title = name;
    const subElement = document.createElement('span');
    subElement.className = 'layer-sub';

    if (isBase) {
      const pill = document.createElement('span');
      pill.className = 'base-pill';
      pill.textContent = 'Base';
      const meta = document.createElement('span');
      meta.textContent = subtitle;
      subElement.append(pill, meta);
    } else {
      subElement.textContent = subtitle;
    }

    text.append(nameElement, subElement);
    main.append(text);
    item.append(main);

    if (deletable) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'layer-delete';
      remove.title = `Remove ${name}`;
      remove.setAttribute('aria-label', `Remove ${name}`);
      remove.innerHTML = TRASH_ICON;
      item.append(remove);
    }

    return item;
  }

  function renderLayerList() {
    dom.layerList.replaceChildren();
    if (!state.base) {
      dom.layerCount.textContent = '0';
      return;
    }

    for (let index = state.overlays.length - 1; index >= 0; index -= 1) {
      const overlay = state.overlays[index];
      const selected = state.selectedId !== null && String(state.selectedId) === String(overlay.id);
      let thumbnail;
      let name;
      let subtitle;

      if (overlay.type === 'text') {
        thumbnail = document.createElement('span');
        thumbnail.className = 'layer-thumb text-thumb';
        thumbnail.textContent = 'T';
        const firstLine = overlay.text.split('\n').find((line) => line.trim().length > 0);
        name = firstLine ? firstLine.trim() : 'Empty text box';
        subtitle = 'Text box';
      } else {
        thumbnail = makeLayerThumb(overlay.asset);
        name = overlay.name;
        subtitle = assetOverlaySubtitle(overlay.asset);
      }

      dom.layerList.append(
        createLayerItem({ id: overlay.id, selected, thumbnail, name, subtitle, isBase: false, deletable: true })
      );
    }

    dom.layerList.append(
      createLayerItem({
        id: 'base',
        selected: false,
        thumbnail: makeLayerThumb(state.base),
        name: state.base.name,
        subtitle: `${state.base.width} × ${state.base.height}`,
        isBase: true,
        deletable: false
      })
    );
    dom.layerCount.textContent = String(state.overlays.length + 1);
  }

  function normalizeRotation(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return 0;
    let rotation = numeric;
    if (rotation < -180 || rotation > 180) {
      rotation = ((rotation % 360) + 360) % 360;
      if (rotation > 180) rotation -= 360;
    }
    return Math.round(rotation);
  }

  function updateSelectionMeta() {
    const overlay = getSelectedOverlay();
    if (!overlay) return;
    const text = `Position ${Math.round(overlay.x)}, ${Math.round(overlay.y)}  ·  Size ${Math.round(overlay.width)} × ${Math.round(overlay.height)} px`;
    if (overlay.type === 'text') {
      dom.textSelectionMeta.textContent = text;
      syncFontSizeUI(overlay);
    } else {
      dom.imageSelectionMeta.textContent = text;
    }
  }

  function autoTextSize(overlay) {
    const fontWeight = resolveFontWeight(overlay.fontWeight);
    const fontFamily = resolveFontFamily(overlay.fontFamily);
    return fitTextToBox(previewCtx, overlay.text ?? '', overlay.width, overlay.height, fontWeight, fontFamily).fontSize;
  }

  // The size control starts at the auto-fit maximum and only becomes a fixed size once the user moves it.
  function syncFontSizeUI(overlay = getSelectedOverlay()) {
    if (!overlay || overlay.type !== 'text') return;
    const autoSize = autoTextSize(overlay);
    const manual = Number.isFinite(overlay.fontSize) && overlay.fontSize > 0 ? overlay.fontSize : null;
    const size = manual ?? autoSize;
    const max = Math.max(MIN_FONT_SIZE, Math.round(Math.max(autoSize, size)));
    const value = clamp(Math.round(size), MIN_FONT_SIZE, max);
    dom.propFontSize.min = String(MIN_FONT_SIZE);
    dom.propFontSize.max = String(max);
    dom.propFontSizeValue.min = String(MIN_FONT_SIZE);
    dom.propFontSizeValue.max = String(max);
    if (Number(dom.propFontSize.value) !== value) dom.propFontSize.value = String(value);
    if (Number(dom.propFontSizeValue.value) !== value) dom.propFontSizeValue.value = String(value);
    dom.propFontSize.title = manual
      ? `Text size ${value} px · double-click to go back to auto`
      : `Text size ${value} px (auto: largest that fits the box)`;
  }

  function setTextSize(value) {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'text') return;
    const autoSize = autoTextSize(overlay);
    const max = Math.max(MIN_FONT_SIZE, Math.round(Math.max(autoSize, overlay.fontSize || 0)));
    overlay.fontSize = clamp(Math.round(value), MIN_FONT_SIZE, max);
    syncFontSizeUI(overlay);
    renderPreview();
  }

  function resetTextSize() {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'text') return;
    delete overlay.fontSize;
    syncFontSizeUI(overlay);
    renderPreview();
  }

  function updateInspector() {
    const overlay = getSelectedOverlay();
    if (state.overlayCrop && (!overlay || overlay.type !== 'image' || overlay.id !== state.overlayCrop.overlayId)) {
      closeOverlayCropPopup();
    }
    dom.inspectorEmpty.hidden = Boolean(overlay);
    dom.textInspector.hidden = !overlay || overlay.type !== 'text';
    dom.imageInspector.hidden = !overlay || overlay.type !== 'image';
    if (!overlay) return;

    if (overlay.type === 'text') {
      dom.propText.value = overlay.text;
      dom.propFontFamily.value = resolveFontFamilyKey(overlay.fontFamily);
      dom.propFontFamily.style.fontFamily = resolveFontFamily(overlay.fontFamily);
      dom.propFontWeight.value = String(resolveFontWeight(overlay.fontWeight));
      dom.propTextColor.value = overlay.textColor;
      dom.propBgColor.value = overlay.bgColor;
      dom.propBorderColor.value = normalizeHexColor(overlay.borderColor) || '#000000';
      dom.propBorderWidth.value = String(clamp(Math.round(overlay.borderWidth || 0), 0, MAX_BORDER_WIDTH));
      syncFontSizeUI(overlay);
      updateSelectionMeta();
      return;
    }

    const asset = overlay.asset;
    dom.imageThumb.replaceChildren();
    const thumb = document.createElement('img');
    thumb.src = asset.thumbnail;
    thumb.alt = '';
    dom.imageThumb.append(thumb);
    dom.imageName.textContent = overlay.name;
    dom.imageName.title = overlay.name;
    dom.imageMeta.textContent = `${assetTypeLabel(asset)} · ${asset.width} × ${asset.height}${assetIsAnimated(asset) ? ` · ${assetPlayFrameCount(asset)} frames` : ''}`;
    dom.imageBorderColor.value = normalizeHexColor(overlay.borderColor) || '#000000';
    dom.imageBorderWidth.value = String(clamp(Math.round(overlay.borderWidth || 0), 0, MAX_BORDER_WIDTH));
    syncFrameRangeField(dom.overlayFramesField, dom.overlayFrameStart, dom.overlayFrameEnd, dom.overlayFrameTotal, asset);
    updateSelectionMeta();
  }

  function syncSelectionUI() {
    updateInspector();
    updateSelectionBox();
    renderLayerList();
    updateFrameCropUI();
  }

  function refreshEditorUI() {
    updateStageMeta();
    updatePlayButton();
    renderLayerList();
    updateInspector();
    updateSelectionBox();
    updateCropUI();
    syncFrameRangeField(dom.baseFramesField, dom.baseFrameStart, dom.baseFrameEnd, dom.baseFrameTotal, state.base);
    updateFrameCropUI();
  }

  // ---------- Frame range ----------

  function syncFrameRangeField(field, startInput, endInput, total, asset) {
    if (!asset || asset.frames.length <= 1) {
      field.hidden = true;
      return;
    }
    const { start, end } = assetFrameRange(asset);
    const count = asset.frames.length;
    field.hidden = false;
    startInput.max = String(count);
    endInput.max = String(count);
    startInput.value = String(start + 1);
    endInput.value = String(end + 1);
    total.textContent = `of ${count}`;
  }

  function commitFrameRange(asset, input, edited) {
    if (!asset || asset.frames.length <= 1) return;
    const last = asset.frames.length - 1;
    const parsed = Math.round(Number(input.value));
    if (!Number.isFinite(parsed)) return;
    const current = assetFrameRange(asset);
    let start = current.start;
    let end = current.end;
    const value = clamp(parsed - 1, 0, last);
    if (edited === 'start') {
      start = value;
      if (start > end) end = start;
    } else {
      end = value;
      if (end < start) start = end;
    }
    if (start === 0 && end === last) delete asset.frameRange;
    else asset.frameRange = { start, end };
  }

  function applyFrameRangeChange() {
    rebuildAndSyncPlayback();
    refreshEditorUI();
    renderPreview();
  }

  // The frame bar trims the base GIF, or the GIF overlay that is currently selected.
  function frameCropAsset() {
    const overlay = getSelectedOverlay();
    if (overlay && overlay.type === 'image') return { asset: overlay.asset, label: overlay.name };
    return { asset: state.base, label: 'Base' };
  }

  function updateFrameCropUI() {
    const { asset, label } = frameCropAsset();
    state.frameTarget = state.base && asset && asset.frames.length > 1 ? asset : null;
    if (!state.frameTarget) {
      dom.frameCrop.hidden = true;
      return;
    }

    const count = state.frameTarget.frames.length;
    const { start, end } = assetFrameRange(state.frameTarget);
    dom.frameCrop.hidden = false;
    dom.frameCropLabel.textContent = label;
    dom.frameCropLabel.title = label;
    dom.frameCropTrack.style.setProperty('--frame-count', String(count));
    dom.frameCropTrack.classList.toggle('has-ticks', count <= 40);
    dom.frameCropSelection.style.left = `${(start / count) * 100}%`;
    dom.frameCropSelection.style.width = `${((end - start + 1) / count) * 100}%`;
    dom.frameCropStart.style.left = `${(start / count) * 100}%`;
    dom.frameCropEnd.style.left = `${((end + 1) / count) * 100}%`;
    dom.frameCropRange.textContent = `${start + 1}–${end + 1}`;
    dom.frameCropStart.setAttribute('aria-label', `First included frame, currently ${start + 1}`);
    dom.frameCropEnd.setAttribute('aria-label', `Last included frame, currently ${end + 1}`);
    updateFramePlayhead(activeTime());
  }

  function updateFramePlayhead(time) {
    if (dom.frameCrop.hidden || !state.frameTarget) return;
    const count = state.frameTarget.frames.length;
    const index = assetFrameIndexAt(state.frameTarget, time);
    const left = `${((index + 0.5) / count) * 100}%`;
    if (dom.frameCropPlayhead.style.left !== left) dom.frameCropPlayhead.style.left = left;
  }

  // Jumps playback to the given frame of the asset the bar is showing.
  function seekToAssetFrame(asset, index) {
    const range = assetFrameRange(asset);
    const target = clamp(index, range.start, range.end);
    if (state.timelineDuration <= 0) return;
    let offset = 0;
    for (let i = range.start; i < target; i += 1) offset += asset.frames[i].delay;
    if (offset >= state.timelineDuration) return;
    state.elapsed = offset;
    if (state.isPlaying) state.playOrigin = performance.now() - state.elapsed;
    renderPreview();
  }

  function seekFrameAtClientX(asset, clientX) {
    const rect = dom.frameCropTrack.getBoundingClientRect();
    const index = frameIndexAtClientX(asset, rect, clientX);
    const range = assetFrameRange(asset);
    seekToAssetFrame(asset, clamp(index, range.start, range.end));
  }

  function onFrameSeekPointerDown(event) {
    if (isBusy()) return;
    const asset = state.frameTarget;
    if (!asset) return;
    if (event.button !== undefined && event.button !== 0) return;
    blurTypingTarget();
    event.preventDefault();
    state.frameSeek = { asset };
    seekFrameAtClientX(asset, event.clientX);
    window.addEventListener('pointermove', onFrameSeekPointerMove);
    window.addEventListener('pointerup', endFrameSeekDrag);
    window.addEventListener('pointercancel', endFrameSeekDrag);
  }

  function onFrameSeekPointerMove(event) {
    if (!state.frameSeek) return;
    event.preventDefault();
    seekFrameAtClientX(state.frameSeek.asset, event.clientX);
  }

  function endFrameSeekDrag() {
    if (!state.frameSeek) return;
    state.frameSeek = null;
    window.removeEventListener('pointermove', onFrameSeekPointerMove);
    window.removeEventListener('pointerup', endFrameSeekDrag);
    window.removeEventListener('pointercancel', endFrameSeekDrag);
  }

  function setFrameRange(asset, start, end) {
    const last = asset.frames.length - 1;
    const nextStart = clamp(Math.round(start), 0, last);
    const nextEnd = clamp(Math.round(end), nextStart, last);
    const current = assetFrameRange(asset);
    if (nextStart === current.start && nextEnd === current.end) return false;
    if (nextStart === 0 && nextEnd === last) delete asset.frameRange;
    else asset.frameRange = { start: nextStart, end: nextEnd };
    applyFrameRangeChange();
    return true;
  }

  function frameIndexAtClientX(asset, trackRect, clientX) {
    const count = asset.frames.length;
    const ratio = clamp((clientX - trackRect.left) / Math.max(1, trackRect.width), 0, 0.999999);
    return clamp(Math.floor(ratio * count), 0, count - 1);
  }

  function onFrameDragMove(event) {
    const drag = state.frameDrag;
    if (!drag) return;
    event.preventDefault();
    const rect = dom.frameCropTrack.getBoundingClientRect();
    const index = frameIndexAtClientX(drag.asset, rect, event.clientX);
    const current = assetFrameRange(drag.asset);
    if (drag.side === 'start') setFrameRange(drag.asset, Math.min(index, current.end), current.end);
    else setFrameRange(drag.asset, current.start, Math.max(index, current.start));
  }

  function endFrameDrag() {
    if (!state.frameDrag) return;
    state.frameDrag = null;
    document.body.style.cursor = '';
    window.removeEventListener('pointermove', onFrameDragMove);
    window.removeEventListener('pointerup', endFrameDrag);
    window.removeEventListener('pointercancel', endFrameDrag);
  }

  function onFrameHandlePointerDown(event) {
    if (isBusy()) return;
    const asset = state.frameTarget;
    if (!asset) return;
    if (event.button !== undefined && event.button !== 0) return;
    blurTypingTarget();
    event.preventDefault();
    state.frameDrag = {
      asset,
      side: event.currentTarget.dataset.side
    };
    document.body.style.cursor = 'ew-resize';
    window.addEventListener('pointermove', onFrameDragMove);
    window.addEventListener('pointerup', endFrameDrag);
    window.addEventListener('pointercancel', endFrameDrag);
  }

  function onFrameHandleKeydown(event) {
    const asset = state.frameTarget;
    if (!asset) return;
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    const current = assetFrameRange(asset);
    if (event.currentTarget.dataset.side === 'start') {
      setFrameRange(asset, Math.min(current.start + step, current.end), current.end);
    } else {
      setFrameRange(asset, current.start, Math.max(current.end + step, current.start));
    }
  }

  function selectOverlay(id) {
    const overlay = id === null || id === undefined ? null : getOverlayById(id);
    const nextId = overlay ? overlay.id : null;
    if (state.selectedId === nextId) return;
    state.selectedId = nextId;
    syncSelectionUI();
  }

  // ---------- Overlay creation and removal ----------

  function createImageOverlay(asset) {
    const stageWidth = canvasWidth();
    const stageHeight = canvasHeight();
    const maxWidth = stageWidth * 0.45;
    const maxHeight = stageHeight * 0.45;
    let scale = Math.min(maxWidth / asset.width, maxHeight / asset.height, 2);
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;

    const width = clamp(Math.round(asset.width * scale), 1, stageWidth);
    const height = clamp(Math.round(asset.height * scale), 1, stageHeight);
    const imageCount = state.overlays.filter((overlay) => overlay.type === 'image').length;
    const offset = (imageCount % 5) * 16;

    return {
      id: state.nextOverlayId++,
      type: 'image',
      x: clamp(Math.round((stageWidth - width) / 2 + offset), 0, stageWidth - width),
      y: clamp(Math.round((stageHeight - height) / 2 + offset), 0, stageHeight - height),
      width,
      height,
      rotation: 0,
      name: asset.name,
      borderColor: '#000000',
      borderWidth: 0,
      asset
    };
  }

  function addTextBox() {
    if (!state.base || isBusy()) return;
    const stageWidth = canvasWidth();
    const stageHeight = canvasHeight();
    const width = Math.min(stageWidth, Math.max(Math.min(140, stageWidth), Math.round(stageWidth * 0.4)));
    const height = Math.min(stageHeight, Math.max(Math.min(70, stageHeight), Math.round(width * 0.3)));
    const textCount = state.overlays.filter((overlay) => overlay.type === 'text').length;
    const offset = (textCount % 5) * 20;

    const overlay = {
      id: state.nextOverlayId++,
      type: 'text',
      x: clamp(Math.round((stageWidth - width) / 2 + offset), 0, stageWidth - width),
      y: clamp(Math.round((stageHeight - height) / 2 + offset), 0, stageHeight - height),
      width,
      height,
      rotation: 0,
      text: 'Add text',
      bgColor: '#ffffff',
      textColor: '#000000',
      borderColor: '#000000',
      borderWidth: 0,
      fontFamily: DEFAULT_FONT_KEY,
      fontWeight: DEFAULT_FONT_WEIGHT
    };

    state.overlays.push(overlay);
    selectOverlay(overlay.id);
    renderPreview();

    requestAnimationFrame(() => {
      if (state.selectedId !== overlay.id) return;
      dom.propText.focus();
      dom.propText.select();
    });
  }

  function deleteOverlay(id) {
    if (isBusy()) return;
    cancelColorPicker();
    const index = state.overlays.findIndex((overlay) => String(overlay.id) === String(id));
    if (index < 0) return;

    const [removed] = state.overlays.splice(index, 1);
    if (state.selectedId !== null && String(state.selectedId) === String(removed.id)) {
      state.selectedId = null;
    }

    rebuildAndSyncPlayback();
    refreshEditorUI();
    renderPreview();
  }

  function deleteSelectedOverlay() {
    if (state.selectedId === null) return;
    deleteOverlay(state.selectedId);
  }

  // ---------- Overlay crop ----------

  function roundOverlayValue(value) {
    return Math.round(value * 100) / 100;
  }

  function overlayCropRect(overlay) {
    const asset = overlay.asset;
    const crop = overlay.crop;
    if (!crop) return { x: 0, y: 0, width: asset.width, height: asset.height };
    const x = clamp(Math.round(crop.x), 0, asset.width - 1);
    const y = clamp(Math.round(crop.y), 0, asset.height - 1);
    return {
      x,
      y,
      width: clamp(Math.round(crop.width), 1, asset.width - x),
      height: clamp(Math.round(crop.height), 1, asset.height - y)
    };
  }

  // Crops the overlay's own frames. The remaining pixels keep their size and place on the canvas,
  // so the overlay box shrinks down to the cropped area.
  function setOverlayCrop(overlay, crop) {
    const asset = overlay.asset;
    const previous = overlayCropRect(overlay);
    const next = {
      x: clamp(Math.round(crop.x), 0, asset.width - 1),
      y: clamp(Math.round(crop.y), 0, asset.height - 1)
    };
    next.width = clamp(Math.round(crop.width), 1, asset.width - next.x);
    next.height = clamp(Math.round(crop.height), 1, asset.height - next.y);

    const scaleX = overlay.width / previous.width;
    const scaleY = overlay.height / previous.height;
    const nextWidth = next.width * scaleX;
    const nextHeight = next.height * scaleY;
    const offsetX = (next.x - previous.x) * scaleX - overlay.width / 2 + nextWidth / 2;
    const offsetY = (next.y - previous.y) * scaleY - overlay.height / 2 + nextHeight / 2;
    const angle = ((overlay.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const centerX = overlay.x + overlay.width / 2 + offsetX * cos - offsetY * sin;
    const centerY = overlay.y + overlay.height / 2 + offsetX * sin + offsetY * cos;

    const full = next.x === 0 && next.y === 0 && next.width === asset.width && next.height === asset.height;
    if (full) delete overlay.crop;
    else overlay.crop = next;
    overlay.width = roundOverlayValue(nextWidth);
    overlay.height = roundOverlayValue(nextHeight);
    overlay.x = roundOverlayValue(centerX - overlay.width / 2);
    overlay.y = roundOverlayValue(centerY - overlay.height / 2);
  }

  function overlayCropTarget() {
    if (!state.overlayCrop) return null;
    const overlay = getOverlayById(state.overlayCrop.overlayId);
    if (!overlay || overlay.type !== 'image') return null;
    return overlay;
  }

  function opaqueFrameBounds(asset) {
    let minX = asset.width;
    let minY = asset.height;
    let maxX = -1;
    let maxY = -1;
    for (const frame of asset.frames) {
      const width = frame.canvas.width;
      const height = frame.canvas.height;
      const data = frame.canvas.getContext('2d').getImageData(0, 0, width, height).data;
      for (let y = 0; y < height; y += 1) {
        const rowOffset = y * width * 4;
        for (let x = 0; x < width; x += 1) {
          if (data[rowOffset + x * 4 + 3] === 0) continue;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      if (minX === 0 && minY === 0 && maxX === asset.width - 1 && maxY === asset.height - 1) break;
    }
    if (maxX < minX || maxY < minY) return null;
    return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
  }

  function updateOverlayCropFrameUI() {
    const session = state.overlayCrop;
    if (!session) return;
    const scale = state.overlayCropScale || 1;
    const { rect } = session;
    dom.overlayCropFrame.style.left = `${rect.x * scale}px`;
    dom.overlayCropFrame.style.top = `${rect.y * scale}px`;
    dom.overlayCropFrame.style.width = `${Math.max(1, rect.width * scale)}px`;
    dom.overlayCropFrame.style.height = `${Math.max(1, rect.height * scale)}px`;
    dom.overlayCropReadout.textContent = `Crop ${rect.x}, ${rect.y} · ${rect.width} × ${rect.height} px`;
  }

  function drawOverlayCropPreview(time) {
    const overlay = overlayCropTarget();
    if (!overlay) return;
    const asset = overlay.asset;
    const ctx = dom.overlayCropCanvas.getContext('2d');
    ctx.clearRect(0, 0, asset.width, asset.height);
    const frame = pickFrame(asset, time);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(frame.canvas, 0, 0, asset.width, asset.height);
  }

  function stopOverlayCropPreview() {
    if (state.overlayCropAnimId) {
      cancelAnimationFrame(state.overlayCropAnimId);
      state.overlayCropAnimId = 0;
    }
  }

  function startOverlayCropPreview() {
    stopOverlayCropPreview();
    const overlay = overlayCropTarget();
    if (!overlay) return;
    if (!assetIsAnimated(overlay.asset)) {
      drawOverlayCropPreview(0);
      return;
    }
    const step = () => {
      if (!state.overlayCrop) return;
      drawOverlayCropPreview(performance.now());
      state.overlayCropAnimId = requestAnimationFrame(step);
    };
    state.overlayCropAnimId = requestAnimationFrame(step);
  }

  function openOverlayCropPopup() {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'image' || isBusy()) return;
    const asset = overlay.asset;
    const scale = Math.max(0.05, Math.min(420 / asset.width, 360 / asset.height, 4));
    state.overlayCropScale = scale;
    state.overlayCrop = { overlayId: overlay.id, rect: overlayCropRect(overlay) };
    dom.overlayCropTitle.textContent = `Crop ${overlay.name}`;
    dom.overlayCropSize.textContent = `${asset.width} × ${asset.height} px`;
    dom.overlayCropCanvas.width = asset.width;
    dom.overlayCropCanvas.height = asset.height;
    dom.overlayCropCanvas.style.imageRendering = scale > 1.5 ? 'pixelated' : 'auto';
    dom.overlayCropStage.style.width = `${Math.max(1, Math.round(asset.width * scale))}px`;
    dom.overlayCropStage.style.height = `${Math.max(1, Math.round(asset.height * scale))}px`;
    updateOverlayCropFrameUI();
    dom.overlayCropModal.hidden = false;
    dom.overlayCropBtn.setAttribute('aria-expanded', 'true');
    startOverlayCropPreview();
    dom.overlayCropApplyBtn.focus({ preventScroll: true });
  }

  function closeOverlayCropPopup(restoreFocus) {
    if (!state.overlayCrop) return;
    if (state.overlayCropDrag) endOverlayCropDrag();
    stopOverlayCropPreview();
    state.overlayCrop = null;
    dom.overlayCropModal.hidden = true;
    dom.overlayCropBtn.setAttribute('aria-expanded', 'false');
    if (restoreFocus && !dom.imageInspector.hidden) dom.overlayCropBtn.focus({ preventScroll: true });
  }

  function applyOverlayCropPopup() {
    const session = state.overlayCrop;
    const overlay = overlayCropTarget();
    if (!session || !overlay) return;
    setOverlayCrop(overlay, session.rect);
    updateSelectionBox();
    updateSelectionMeta();
    renderPreview();
    closeOverlayCropPopup(true);
  }

  function resetOverlayCropPopup() {
    const session = state.overlayCrop;
    const overlay = overlayCropTarget();
    if (!session || !overlay) return;
    session.rect = { x: 0, y: 0, width: overlay.asset.width, height: overlay.asset.height };
    updateOverlayCropFrameUI();
  }

  function trimOverlayTransparency() {
    const session = state.overlayCrop;
    const overlay = overlayCropTarget();
    if (!session || !overlay) return;
    const bounds = opaqueFrameBounds(overlay.asset);
    if (!bounds) {
      showToast('This overlay is fully transparent, so there is nothing to trim.', 'info');
      return;
    }
    const current = session.rect;
    const left = Math.max(bounds.x, current.x);
    const top = Math.max(bounds.y, current.y);
    const right = Math.min(bounds.x + bounds.width, current.x + current.width);
    const bottom = Math.min(bounds.y + bounds.height, current.y + current.height);
    if (right <= left || bottom <= top) {
      showToast('This overlay is fully transparent, so there is nothing to trim.', 'info');
      return;
    }
    const next = { x: left, y: top, width: right - left, height: bottom - top };
    if (
      next.x === current.x &&
      next.y === current.y &&
      next.width === current.width &&
      next.height === current.height
    ) {
      showToast('This overlay has no transparent edges to trim.', 'info');
      return;
    }
    session.rect = next;
    updateOverlayCropFrameUI();
  }

  function beginOverlayCropDrag(event, dir) {
    const session = state.overlayCrop;
    if (!session) return;
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    state.overlayCropDrag = {
      dir,
      startClient: { x: event.clientX, y: event.clientY },
      original: { ...session.rect },
      scale: state.overlayCropScale || 1
    };
    document.body.style.cursor = dir === 'move' ? 'grabbing' : 'default';
    window.addEventListener('pointermove', onOverlayCropDragMove);
    window.addEventListener('pointerup', endOverlayCropDrag);
    window.addEventListener('pointercancel', endOverlayCropDrag);
  }

  function onOverlayCropDragMove(event) {
    const drag = state.overlayCropDrag;
    const session = state.overlayCrop;
    const overlay = overlayCropTarget();
    if (!drag || !session || !overlay) return;
    event.preventDefault();
    const asset = overlay.asset;
    const dx = (event.clientX - drag.startClient.x) / drag.scale;
    const dy = (event.clientY - drag.startClient.y) / drag.scale;
    const original = drag.original;
    let left = original.x;
    let top = original.y;
    let right = original.x + original.width;
    let bottom = original.y + original.height;

    if (drag.dir === 'move') {
      left = clamp(Math.round(original.x + dx), 0, Math.max(0, asset.width - original.width));
      top = clamp(Math.round(original.y + dy), 0, Math.max(0, asset.height - original.height));
      right = left + original.width;
      bottom = top + original.height;
    } else {
      if (drag.dir.includes('e')) right = clamp(Math.round(right + dx), left + 1, asset.width);
      if (drag.dir.includes('w')) left = clamp(Math.round(left + dx), 0, right - 1);
      if (drag.dir.includes('s')) bottom = clamp(Math.round(bottom + dy), top + 1, asset.height);
      if (drag.dir.includes('n')) top = clamp(Math.round(top + dy), 0, bottom - 1);
    }

    session.rect = { x: left, y: top, width: right - left, height: bottom - top };
    updateOverlayCropFrameUI();
  }

  function endOverlayCropDrag() {
    if (!state.overlayCropDrag) return;
    state.overlayCropDrag = null;
    document.body.style.cursor = '';
    window.removeEventListener('pointermove', onOverlayCropDragMove);
    window.removeEventListener('pointerup', endOverlayCropDrag);
    window.removeEventListener('pointercancel', endOverlayCropDrag);
  }

  // ---------- Opening files and adding overlays ----------

  function applyNewBase(asset) {
    cancelColorPicker();
    cancelAnimationFrame(state.rafId);
    state.rafId = 0;
    state.base = asset;
    state.overlays = [];
    state.selectedId = null;
    state.viewport = null;
    state.background = DEFAULT_BACKGROUND;
    state.timeline = [];
    state.timelineDuration = 0;
    state.elapsed = 0;
    state.isPlaying = false;
    if (dom.canvasBgColor) dom.canvasBgColor.value = DEFAULT_BACKGROUND;
    if (dom.projectName) dom.projectName.value = asset.name;

    syncCanvasSize();
    dom.emptyState.hidden = true;
    dom.editor.hidden = false;
    dom.topbarActions.hidden = false;
    document.title = `${asset.name} — QuickGIF`;

    rebuildAndSyncPlayback();
    refreshEditorUI();
    layoutStage();
    renderPreview();
  }

  function closeProject() {
    if (!state.base || isBusy()) return;
    if (state.drag) onDragEnd();
    endFrameDrag();
    endFrameSeekDrag();
    closeOverlayCropPopup();
    state.frameTarget = null;
    cancelColorPicker();
    closeRenderOverlay();

    cancelAnimationFrame(state.rafId);
    state.rafId = 0;
    state.base = null;
    state.overlays = [];
    state.selectedId = null;
    state.viewport = null;
    state.background = DEFAULT_BACKGROUND;
    if (dom.canvasBgColor) dom.canvasBgColor.value = DEFAULT_BACKGROUND;
    if (dom.projectName) dom.projectName.value = '';
    state.nextOverlayId = 1;
    state.timeline = [];
    state.timelineDuration = 0;
    state.elapsed = 0;
    state.isPlaying = false;
    state.playOrigin = 0;
    state.dragDepth = 0;

    dom.dropOverlay.hidden = true;
    dom.selection.hidden = true;
    dom.editor.hidden = true;
    dom.emptyState.hidden = false;
    dom.topbarActions.hidden = true;
    dom.layerList.replaceChildren();
    dom.layerCount.textContent = '0';
    dom.inspectorEmpty.hidden = false;
    dom.textInspector.hidden = true;
    dom.imageInspector.hidden = true;
    dom.stageMeta.textContent = '';
    dom.frameReadout.textContent = 'Still image';
    dom.playToggle.classList.remove('is-playing');
    dom.playToggle.disabled = true;
    dom.playToggle.setAttribute('aria-label', 'Still image');
    dom.playToggle.title = '';
    dom.stageCanvas.width = 1;
    dom.stageCanvas.height = 1;
    dom.stageCanvas.style.imageRendering = '';
    dom.canvasShell.style.width = '';
    dom.canvasShell.style.height = '';
    updateCropUI();
    dom.toastContainer.replaceChildren();
    document.title = 'QuickGIF';
    window.scrollTo(0, 0);
    dom.emptyState.focus({ preventScroll: true });
  }

  function confirmReplaceBase() {
    if (!state.base || state.overlays.length === 0) return true;
    return window.confirm('Open a new base image? This will remove the overlays on your current canvas.');
  }

  async function handleBaseFile(file) {
    if (!file || isBusy()) return false;
    if (!confirmReplaceBase()) return false;

    state.loading = true;
    setBusy(true, 'Opening file', 'Reading your file…');
    try {
      await nextFrame();
      const asset = await loadAsset(file, setBusyProgress);
      applyNewBase(asset);
      return true;
    } catch (error) {
      console.error(error);
      showToast(error && error.message ? error.message : 'Could not open that image.', 'error');
      return false;
    } finally {
      state.loading = false;
      setBusy(false);
    }
  }

  async function addOverlayFiles(files) {
    if (!state.base || isBusy()) return;
    const list = Array.from(files || []).filter(Boolean);
    if (list.length === 0) return;

    state.loading = true;
    setBusy(true, list.length > 1 ? `Adding ${list.length} overlays` : 'Adding overlay', 'Reading your file…');
    let added = 0;
    let lastAddedId = null;
    let lastError = null;

    try {
      await nextFrame();
      for (const file of list) {
        try {
          const asset = await loadAsset(file, setBusyProgress);
          const overlay = createImageOverlay(asset);
          state.overlays.push(overlay);
          lastAddedId = overlay.id;
          added += 1;
        } catch (error) {
          console.error(error);
          lastError = error && error.message ? error.message : 'Could not read that file.';
        }
      }

      if (added > 0) {
        state.selectedId = lastAddedId;
        rebuildAndSyncPlayback();
        refreshEditorUI();
        renderPreview();
      }
      if (lastError) showToast(lastError, 'error');
    } finally {
      state.loading = false;
      setBusy(false);
    }
  }

  async function handleIncomingFiles(fileList) {
    const files = Array.from(fileList || []).filter(Boolean);
    if (files.length === 0 || isBusy() || !dom.renderOverlay.hidden) return;

    if (!state.base) {
      const [first, ...rest] = files;
      const opened = await handleBaseFile(first);
      if (opened && rest.length > 0) await addOverlayFiles(rest);
      return;
    }

    await addOverlayFiles(files);
  }

  function makeClipboardFile(blob, index) {
    const mime = (blob.type || '').split(';')[0].toLowerCase();
    const isVideo = mime === 'video/mp4';
    const extension =
      mime === 'image/gif'
        ? 'gif'
        : mime === 'image/png'
          ? 'png'
          : mime === 'image/webp'
            ? 'webp'
            : isVideo
              ? 'mp4'
              : 'img';
    const name = isVideo ? 'Pasted clip' : 'Pasted image';
    const label = index === 0 ? name : `${name} ${index + 1}`;
    return new File([blob], `${label}.${extension}`, { type: blob.type || 'application/octet-stream' });
  }

  function extractUrlFromText(text) {
    const match = String(text || '').match(/https?:\/\/[^\s<>"']+/i);
    if (!match) return null;
    const cleaned = match[0].replace(/&amp;/gi, '&').replace(/[),.;!?]+$/g, '');
    try {
      const url = new URL(cleaned);
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
    } catch (error) {
      return null;
    }
    return null;
  }

  function extractUrlFromClipboard(data) {
    if (!data) return null;

    const uriList = data.getData('text/uri-list');
    if (uriList) {
      for (const line of uriList.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const url = extractUrlFromText(trimmed);
        if (url) return url;
      }
    }

    const plain = data.getData('text/plain');
    if (plain) {
      const url = extractUrlFromText(plain);
      if (url) return url;
    }

    const html = data.getData('text/html');
    if (html) {
      try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const link = doc.querySelector('a[href]');
        if (link) {
          const url = extractUrlFromText(link.getAttribute('href'));
          if (url) return url;
        }
        const image = doc.querySelector('img[src]');
        if (image) {
          const url = extractUrlFromText(image.getAttribute('src'));
          if (url) return url;
        }
      } catch (error) {
        return null;
      }
    }

    return null;
  }

  function filenameFromUrl(urlString) {
    try {
      const url = new URL(urlString);
      const last = url.pathname.split('/').filter(Boolean).pop();
      if (last) return decodeURIComponent(last);
    } catch (error) {
      // Use the fallback name below.
    }
    return 'media';
  }

  function extractGiphyId(segment) {
    let decoded;
    try {
      decoded = decodeURIComponent(segment);
    } catch (error) {
      decoded = segment;
    }
    const clean = decoded.replace(/\.(?:gif|mp4|webp|png)$/i, '');
    const tokens = clean.split('-').filter(Boolean);
    for (let index = tokens.length - 1; index >= 0; index -= 1) {
      if (/^[A-Za-z0-9]{6,32}$/.test(tokens[index])) return tokens[index];
    }
    return null;
  }

  function resolveGiphyMediaUrl(urlString) {
    let url;
    try {
      url = new URL(urlString);
    } catch (error) {
      return null;
    }
    const host = url.hostname.toLowerCase();
    if (host !== 'giphy.com' && host !== 'www.giphy.com') return null;
    const segments = url.pathname.split('/').filter(Boolean);
    if (segments.length < 2) return null;
    const kind = segments[0].toLowerCase();
    if (!['gifs', 'stickers', 'embed', 'clips'].includes(kind)) return null;
    const id = extractGiphyId(segments[1]);
    if (!id) return null;
    return `https://media.giphy.com/media/${id}/giphy.gif`;
  }

  function extractTenorId(url) {
    const segments = url.pathname.split('/').filter(Boolean);
    let candidate = null;
    const kindIndex = segments.findIndex((segment) => {
      const lower = segment.toLowerCase();
      return lower === 'view' || lower === 'embed';
    });
    if (kindIndex !== -1) candidate = segments[kindIndex + 1] || null;
    if (!candidate) {
      const last = segments[segments.length - 1] || '';
      if (/^\d{8,}$/.test(last)) candidate = last;
    }
    if (!candidate) return null;

    let decoded = candidate;
    try {
      decoded = decodeURIComponent(candidate);
    } catch (error) {
      // Keep the raw segment.
    }
    decoded = decoded.replace(/\.(?:gif|mp4|webp|png)$/i, '');
    const match = /(?:^|-)(\d{8,})$/.exec(decoded);
    return match ? match[1] : null;
  }

  function encodeTenorMediaHash(idString) {
    let value;
    try {
      value = BigInt(idString);
    } catch (error) {
      return null;
    }
    if (value < 0n || value > 0xffffffffffffffffn) return null;
    const bytes = new Uint8Array(8);
    for (let index = 7; index >= 0; index -= 1) {
      bytes[index] = Number(value & 0xffn);
      value >>= 8n;
    }
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function resolveTenorMediaUrl(urlString) {
    let url;
    try {
      url = new URL(urlString);
    } catch (error) {
      return null;
    }
    const host = url.hostname.toLowerCase();
    if (host !== 'tenor.com' && host !== 'www.tenor.com') return null;
    const id = extractTenorId(url);
    if (!id) return null;
    const hash = encodeTenorMediaHash(id);
    if (!hash) return null;
    return `https://media.tenor.com/${hash}AAAAC/tenor.gif`;
  }

  function resolveDiscordMediaUrl(urlString) {
    let url;
    try {
      url = new URL(urlString);
    } catch (error) {
      return null;
    }
    const host = url.hostname.toLowerCase();
    if (!/(^|\.)discordapp\.(net|com)$/.test(host)) return null;
    if (!/\.gif$/i.test(url.pathname)) return null;
    const params = new URLSearchParams(url.search);
    if ((params.get('format') || '').toLowerCase() === 'gif') return url.href;
    params.set('format', 'gif');
    url.search = params.toString();
    return url.href;
  }

  function extractMediaUrlFromHtml(html, pageUrl) {
    let doc;
    try {
      doc = new DOMParser().parseFromString(html, 'text/html');
    } catch (error) {
      return null;
    }

    const candidates = [];
    const metaSelectors = [
      'meta[property="og:image"]',
      'meta[property="og:image:secure_url"]',
      'meta[name="twitter:image"]',
      'meta[property="og:video:secure_url"]',
      'meta[property="og:video"]',
      'meta[name="twitter:player:stream"]',
      'link[rel="image_src"]'
    ];
    for (const selector of metaSelectors) {
      for (const element of doc.querySelectorAll(selector)) {
        const value = element.getAttribute('content') || element.getAttribute('href');
        if (value) candidates.push(value);
      }
    }
    for (const element of doc.querySelectorAll('img[src], video[src], source[src]')) {
      const value = element.getAttribute('src');
      if (value) candidates.push(value);
    }

    for (const candidate of candidates) {
      let url;
      try {
        url = new URL(candidate, pageUrl);
      } catch (error) {
        continue;
      }
      if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
      if (/\.(?:gif|png|webp|mp4)$/i.test(url.pathname)) return url.href;
    }
    return null;
  }

  async function fetchWithTimeout(urlString, options = {}, timeoutMs = PROXY_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(urlString, { ...options, signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function readResponseBlob(response, finalUrl) {
    if (!response.ok) {
      throw new Error(`Could not fetch that link (HTTP ${response.status}).`);
    }
    const blob = await response.blob();
    if (!blob || blob.size === 0) {
      throw new Error('That link did not return a file.');
    }
    return {
      blob,
      finalUrl: finalUrl || response.url,
      contentType: (blob.type || response.headers.get('content-type') || '').toLowerCase()
    };
  }

  async function fetchDirectBlob(urlString) {
    let response;
    try {
      response = await fetch(urlString, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    } catch (error) {
      console.warn('Could not fetch link directly', error);
      throw new Error('Could not fetch that link directly. The server may not allow cross-origin requests.');
    }
    return readResponseBlob(response, response.url || urlString);
  }

  async function fetchViaCorsProxy(urlString) {
    let lastError = null;
    for (const buildProxyUrl of CORS_PROXY_BUILDERS) {
      const proxyUrl = buildProxyUrl(urlString);
      try {
        const response = await fetchWithTimeout(proxyUrl, { credentials: 'omit', referrerPolicy: 'no-referrer' });
        return await readResponseBlob(response, urlString);
      } catch (error) {
        console.warn('CORS proxy failed', proxyUrl, error);
        lastError = error;
      }
    }
    throw new Error(
      `Could not fetch that link. The server may not allow cross-origin requests, and the CORS proxies failed${
        lastError && lastError.message ? ` (${lastError.message})` : ''
      }.`
    );
  }

  async function fetchBlobFromUrl(urlString) {
    try {
      return await fetchDirectBlob(urlString);
    } catch (error) {
      console.warn('Direct fetch failed, trying CORS proxies', error);
      return fetchViaCorsProxy(urlString);
    }
  }

  function isHtmlContentType(contentType) {
    return contentType.includes('text/html') || contentType.includes('application/xhtml+xml');
  }

  async function fetchImageFileFromUrl(urlString) {
    const knownMedia =
      resolveGiphyMediaUrl(urlString) || resolveTenorMediaUrl(urlString) || resolveDiscordMediaUrl(urlString);
    let result;
    if (knownMedia) {
      try {
        result = await fetchBlobFromUrl(knownMedia);
      } catch (error) {
        result = await fetchBlobFromUrl(urlString);
      }
    } else {
      result = await fetchBlobFromUrl(urlString);
    }

    if (isHtmlContentType(result.contentType)) {
      const html = await result.blob.text();
      const mediaUrl = extractMediaUrlFromHtml(html, result.finalUrl || urlString);
      if (!mediaUrl) throw new Error('That link is a page, but no GIF, PNG, WebP, or MP4 was found on it.');
      result = await fetchBlobFromUrl(mediaUrl);
      if (isHtmlContentType(result.contentType)) {
        throw new Error('That link did not lead to a GIF, PNG, WebP, or MP4.');
      }
    }

    const fileUrl = result.finalUrl || knownMedia || urlString;
    return new File([result.blob], filenameFromUrl(fileUrl), { type: result.blob.type || 'application/octet-stream' });
  }

  async function handlePastedLink(url) {
    if (isBusy()) return;

    state.loading = true;
    setBusy(true, 'Loading link', 'Fetching file…');
    let file = null;
    try {
      await nextFrame();
      file = await fetchImageFileFromUrl(url);
    } catch (error) {
      console.warn('Pasted link failed', error);
      showToast(error && error.message ? error.message : 'Could not load that link.', 'error');
    } finally {
      state.loading = false;
      setBusy(false);
    }

    if (file) await handleIncomingFiles([file]);
  }

  function findAnimatedDataUrlInHtml(html) {
    if (!html) return null;
    let doc;
    try {
      doc = new DOMParser().parseFromString(html, 'text/html');
    } catch (error) {
      return null;
    }
    for (const element of doc.querySelectorAll('img[src], video[src], source[src]')) {
      const src = (element.getAttribute('src') || '').trim();
      const match = /^data:(image\/gif|image\/webp|video\/mp4)(?:;[^,]*)?,/i.exec(src);
      if (match) return { dataUrl: src, type: match[1].toLowerCase() };
    }
    return null;
  }

  async function clipboardFileFromDataUrl(dataUrl, type) {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    const normalized = blob.type === type ? blob : new Blob([blob], { type });
    return makeClipboardFile(normalized, 0);
  }

  function isAnimatedClipboardBlob(blob) {
    const mime = (blob.type || '').split(';')[0].toLowerCase();
    return mime === 'image/gif' || mime === 'image/webp' || mime === 'video/mp4';
  }

  async function handlePasteEvent(event) {
    if (isTypingTarget(event.target) || !dom.renderOverlay.hidden) return;
    const clipboardData = event.clipboardData;
    const items = clipboardData && clipboardData.items ? Array.from(clipboardData.items) : [];
    const blobs = [];
    for (const item of items) {
      if (item.kind === 'file' && item.type && (item.type.startsWith('image/') || item.type === 'video/mp4')) {
        const blob = item.getAsFile();
        if (blob) blobs.push(blob);
      }
    }

    const animatedBlobs = blobs.filter(isAnimatedClipboardBlob);
    const chosenBlobs = animatedBlobs.length > 0 ? animatedBlobs : blobs;
    const html = clipboardData ? clipboardData.getData('text/html') : '';
    const animatedData = findAnimatedDataUrlInHtml(html);
    if (!animatedData && chosenBlobs.length === 0) {
      const url = extractUrlFromClipboard(clipboardData);
      if (!url) return;
      event.preventDefault();
      if (isBusy()) return;
      handlePastedLink(url);
      return;
    }

    event.preventDefault();
    if (isBusy()) return;

    if (animatedData) {
      try {
        const file = await clipboardFileFromDataUrl(animatedData.dataUrl, animatedData.type);
        await handleIncomingFiles([file]);
        return;
      } catch (error) {
        console.warn('Could not read GIF from pasted HTML', error);
      }
    }

    if (chosenBlobs.length > 0) {
      await handleIncomingFiles(chosenBlobs.map((blob, index) => makeClipboardFile(blob, index)));
    }
  }

  // ---------- Export ----------

  function hexToRgb(hex) {
    const match = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!match) return null;
    const value = parseInt(match[1], 16);
    return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
  }

  function collectKeyColors() {
    const colors = [];
    const seen = new Set();
    const addColor = (color) => {
      if (!color) return;
      const key = color.join(',');
      if (seen.has(key)) return;
      seen.add(key);
      colors.push(color);
    };
    addColor([255, 255, 255]);
    addColor([0, 0, 0]);
    addColor(hexToRgb(state.background));
    for (const overlay of state.overlays) {
      if (overlay.borderWidth > 0) addColor(hexToRgb(overlay.borderColor));
      if (overlay.type !== 'text') continue;
      addColor(hexToRgb(overlay.bgColor));
      addColor(hexToRgb(overlay.textColor));
    }
    return colors;
  }

  function reserveKeyColorIndexes(palette, keyColors, capacity) {
    const mapping = new Map();
    for (const color of keyColors) {
      let paletteIndex = palette.findIndex(
        (entry) => entry[0] === color[0] && entry[1] === color[1] && entry[2] === color[2]
      );

      if (paletteIndex === -1) {
        if (palette.length < capacity) {
          palette.push(color.slice());
          paletteIndex = palette.length - 1;
        } else {
          const used = new Set(mapping.values());
          let nearestIndex = -1;
          let nearestDistance = Infinity;
          for (let i = 0; i < palette.length; i += 1) {
            if (used.has(i)) continue;
            const dr = palette[i][0] - color[0];
            const dg = palette[i][1] - color[1];
            const db = palette[i][2] - color[2];
            const distance = dr * dr + dg * dg + db * db;
            if (distance < nearestDistance) {
              nearestDistance = distance;
              nearestIndex = i;
            }
          }
          if (nearestIndex === -1) continue;
          palette[nearestIndex] = color.slice();
          paletteIndex = nearestIndex;
        }
      }

      mapping.set((color[0] << 16) | (color[1] << 8) | color[2], paletteIndex);
    }
    return mapping;
  }

  function encodeFrameData(data, keyColors) {
    let hasTransparency = false;
    for (let index = 3; index < data.length; index += 4) {
      if (data[index] < 128) {
        hasTransparency = true;
        break;
      }
    }

    let palette = quantize(data, hasTransparency ? 255 : 256, { format: 'rgb565' });
    if (!palette || palette.length === 0) palette = [[0, 0, 0]];
    if (hasTransparency && palette.length > 255) palette = palette.slice(0, 255);

    // Keep exact overlay colors (especially the default white text box) instead of
    // letting the quantizer drift them toward nearby anti-aliased shades.
    const keyMap = reserveKeyColorIndexes(palette, keyColors, hasTransparency ? 255 : 256);
    const index = applyPalette(data, palette, 'rgb565');
    if (keyMap.size > 0) {
      for (let pixel = 0, offset = 0; pixel < index.length; pixel += 1, offset += 4) {
        if (data[offset + 3] < 128) continue;
        const key = (data[offset] << 16) | (data[offset + 1] << 8) | data[offset + 2];
        const keyIndex = keyMap.get(key);
        if (keyIndex !== undefined) index[pixel] = keyIndex;
      }
    }

    if (!hasTransparency) {
      return { palette, index, transparent: false, transparentIndex: 0 };
    }

    const transparentIndex = palette.length;
    palette.push([0, 0, 0]);
    for (let pixel = 0, offset = 3; pixel < index.length; pixel += 1, offset += 4) {
      if (data[offset] < 128) index[pixel] = transparentIndex;
    }
    return { palette, index, transparent: true, transparentIndex };
  }

  function canvasToBlob(canvas, type) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Could not create ${type} image data.`));
      }, type);
    });
  }

  function bytesToBase64(bytes) {
    let binary = '';
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + chunkSize));
    }
    return btoa(binary);
  }

  function browserSupportsClipboardType(type) {
    if (typeof ClipboardItem !== 'function') return false;
    if (typeof ClipboardItem.supports === 'function') return ClipboardItem.supports(type);
    return type === 'image/png' || type === 'text/html';
  }

  function closeRenderMenu() {
    if (dom.renderMenu.hidden) return;
    dom.renderMenu.hidden = true;
    dom.renderMenu.style.left = '';
    dom.renderMenu.style.top = '';
  }

  function openRenderMenu(clientX, clientY) {
    if (!state.renderBlob) return;
    dom.renderMenu.hidden = false;
    const rect = dom.renderMenu.getBoundingClientRect();
    const left = clamp(clientX, 8, Math.max(8, window.innerWidth - rect.width - 8));
    const top = clamp(clientY, 8, Math.max(8, window.innerHeight - rect.height - 8));
    dom.renderMenu.style.left = `${Math.round(left)}px`;
    dom.renderMenu.style.top = `${Math.round(top)}px`;
    dom.renderCopyBtn.focus({ preventScroll: true });
  }

  function onRenderContextMenu(event) {
    if (!state.renderBlob) return;
    event.preventDefault();
    openRenderMenu(event.clientX, event.clientY);
  }

  function renderedFilename() {
    const source = state.base && state.base.name ? state.base.name : 'quickgif';
    const stem = source.replace(/\.[^.]+$/, '').trim() || 'quickgif';
    return `${stem}.gif`;
  }

  function saveRenderedGif() {
    if (!state.renderBlob || !state.renderUrl) return;
    closeRenderMenu();
    const link = document.createElement('a');
    link.href = state.renderUrl;
    link.download = renderedFilename();
    document.body.append(link);
    link.click();
    link.remove();
  }

  function onRenderImageDragStart(event) {
    if (!state.renderBlob || !event.dataTransfer) return;
    closeRenderMenu();
    const name = renderedFilename();
    try {
      event.dataTransfer.effectAllowed = 'copy';
      event.dataTransfer.items.add(new File([state.renderBlob], name, { type: 'image/gif' }));
    } catch (error) {
      console.warn('Could not add GIF file to drag data', error);
    }
    try {
      event.dataTransfer.setData('DownloadURL', `image/gif:${name}:${state.renderUrl}`);
    } catch (error) {
      // DownloadURL is optional.
    }
  }

  async function copyRenderedGif() {
    if (!state.renderBlob) return;
    closeRenderMenu();
    if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function' || typeof ClipboardItem !== 'function') {
      showToast('This browser cannot copy images to the clipboard. Use Save GIF instead.', 'error');
      return;
    }

    if (browserSupportsClipboardType('image/gif')) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/gif': state.renderBlob })]);
        showToast('GIF copied to clipboard', 'success');
        return;
      } catch (error) {
        console.warn('Clipboard rejected image/gif', error);
      }
    }

    const usePng = Boolean(state.renderPngBlob) && browserSupportsClipboardType('image/png');
    const useHtml = Boolean(state.renderBytes)
      && state.renderBytes.length <= MAX_CLIPBOARD_HTML_BYTES
      && browserSupportsClipboardType('text/html');
    if (!usePng && !useHtml) {
      showToast('Could not copy this GIF. Use Save GIF instead.', 'error');
      return;
    }

    const parts = {};
    if (usePng) parts['image/png'] = state.renderPngBlob;
    if (useHtml) {
      parts['text/html'] = new Blob(
        [`<img src="data:image/gif;base64,${bytesToBase64(state.renderBytes)}" alt="">`],
        { type: 'text/html' }
      );
    }

    try {
      await navigator.clipboard.write([new ClipboardItem(parts)]);
      if (useHtml) {
        showToast('GIF copied — use Save GIF for apps that only accept bitmaps.', 'info');
      } else {
        showToast('Copied the first frame as PNG — use Save GIF for the full animation.', 'info');
      }
    } catch (error) {
      console.error('Copy GIF failed', error);
      showToast('Could not copy this GIF. Use Save GIF instead.', 'error');
    }
  }

  function closeRenderOverlay() {
    if (dom.renderOverlay.hidden) return;
    closeRenderMenu();
    dom.renderOverlay.hidden = true;
    dom.renderImage.removeAttribute('src');
    if (state.renderUrl) {
      URL.revokeObjectURL(state.renderUrl);
      state.renderUrl = '';
    }
    state.renderBlob = null;
    state.renderBytes = null;
    state.renderPngBlob = null;
  }

  function showRenderedGif(blob, bytes, pngBlob, info) {
    if (state.renderUrl) URL.revokeObjectURL(state.renderUrl);
    state.renderUrl = URL.createObjectURL(blob);
    state.renderBlob = blob;
    state.renderBytes = bytes;
    state.renderPngBlob = pngBlob;
    dom.renderImage.src = state.renderUrl;
    dom.renderImage.alt = `Rendered GIF (${info.width} × ${info.height})`;
    const animation = info.frames > 1 ? `${info.frames} frames · ${formatDuration(info.duration)}` : 'Still image';
    dom.renderMeta.textContent = `${info.width} × ${info.height} · ${animation}`;
    closeRenderMenu();
    dom.renderOverlay.hidden = false;
    dom.renderCloseBtn.focus({ preventScroll: true });
  }

  async function renderGifOutput() {
    if (!state.base || isBusy()) return;

    state.rendering = true;
    dom.renderBtn.disabled = true;
    const wasPlaying = state.isPlaying;
    pausePlayback();

    const timeline = state.timeline.map((entry) => ({ start: entry.start, duration: entry.duration }));
    const frameCount = timeline.length;
    const view = getOutputView();
    const width = view.width;
    const height = view.height;
    const duration = state.timelineDuration;
    const exportCanvas = createCanvas(width, height);
    const exportCtx = exportCanvas.getContext('2d', { willReadFrequently: true });
    const encoder = GIFEncoder();
    const keyColors = collectKeyColors();

    setBusy(true, 'Rendering GIF', frameCount > 1 ? `Rendering frame 1 of ${frameCount}…` : 'Rendering your image…');
    await nextFrame();

    try {
      for (let index = 0; index < frameCount; index += 1) {
        const entry = timeline[index];
        const time = entry.duration > 0 ? entry.start : 0;
        exportCtx.clearRect(0, 0, width, height);
        drawScene(exportCtx, time, view);

        const data = exportCtx.getImageData(0, 0, width, height).data;
        const encoded = encodeFrameData(data, keyColors);
        const delay = entry.duration > 0 ? Math.max(20, Math.round(entry.duration / 10) * 10) : 0;

        encoder.writeFrame(encoded.index, width, height, {
          palette: encoded.palette,
          delay,
          repeat: 0,
          transparent: encoded.transparent,
          transparentIndex: encoded.transparentIndex
        });

        const percent = Math.round(((index + 1) / frameCount) * 100);
        setBusyProgress(frameCount > 1 ? `Rendering frame ${index + 1} of ${frameCount}…` : 'Finishing up…', percent);
        if (index < frameCount - 1) await nextFrame();
      }

      encoder.finish();
      const gifBytes = encoder.bytes();
      const gifBlob = new Blob([gifBytes], { type: 'image/gif' });
      const first = timeline[0];
      exportCtx.clearRect(0, 0, width, height);
      drawScene(exportCtx, first && first.duration > 0 ? first.start : 0, view);
      const pngBlob = await canvasToBlob(exportCanvas, 'image/png');
      setBusyProgress('Preparing preview…', 100);
      showRenderedGif(gifBlob, gifBytes, pngBlob, { width, height, frames: frameCount, duration });
    } catch (error) {
      console.error('Render GIF failed', error);
      showToast(error && error.message ? error.message : 'Could not render this GIF.', 'error');
    } finally {
      state.rendering = false;
      dom.renderBtn.disabled = false;
      setBusy(false);
      if (wasPlaying && state.timelineDuration > 0) startPlayback();
    }
  }

  // ---------- Event binding ----------

  dom.emptyOpenBtn.addEventListener('click', () => dom.baseFileInput.click());
  dom.openBtn.addEventListener('click', () => dom.baseFileInput.click());
  dom.addTextBtn.addEventListener('click', addTextBox);
  dom.addOverlayBtn.addEventListener('click', () => dom.overlayFileInput.click());
  dom.renderBtn.addEventListener('click', renderGifOutput);
  dom.renderCloseBtn.addEventListener('click', () => {
    closeRenderOverlay();
    if (!dom.editor.hidden) dom.renderBtn.focus({ preventScroll: true });
  });
  dom.renderImage.addEventListener('contextmenu', onRenderContextMenu);
  dom.renderImage.addEventListener('dragstart', onRenderImageDragStart);
  dom.renderImage.addEventListener('keydown', (event) => {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    event.preventDefault();
    const rect = dom.renderImage.getBoundingClientRect();
    openRenderMenu(rect.left + rect.width / 2, rect.top + rect.height / 2);
  });
  dom.renderCopyBtn.addEventListener('click', copyRenderedGif);
  dom.renderSaveBtn.addEventListener('click', saveRenderedGif);
  window.addEventListener('pointerdown', (event) => {
    if (!dom.renderMenu.hidden && !dom.renderMenu.contains(event.target)) closeRenderMenu();
  }, true);
  window.addEventListener('scroll', closeRenderMenu, true);
  dom.closeBtn.addEventListener('click', closeProject);
  dom.playToggle.addEventListener('click', togglePlayback);

  dom.baseFileInput.addEventListener('change', async () => {
    const file = dom.baseFileInput.files && dom.baseFileInput.files[0];
    dom.baseFileInput.value = '';
    if (file) await handleBaseFile(file);
  });

  dom.overlayFileInput.addEventListener('change', async () => {
    const files = dom.overlayFileInput.files ? Array.from(dom.overlayFileInput.files) : [];
    dom.overlayFileInput.value = '';
    if (files.length > 0) await addOverlayFiles(files);
  });

  dom.layerList.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const item = event.target.closest('.layer-item');
    if (!item) return;
    const id = item.dataset.layerId;

    if (event.target.closest('.layer-delete')) {
      event.stopPropagation();
      deleteOverlay(id);
      return;
    }

    if (event.target.closest('.layer-main')) {
      if (id === 'base') selectOverlay(null);
      else selectOverlay(id);
    }
  });

  dom.stageCanvas.addEventListener('pointerdown', onCanvasPointerDown);
  dom.stageCanvas.addEventListener('pointermove', onCanvasPointerMove);
  dom.stageCanvas.addEventListener('pointerleave', () => {
    if (!state.drag && !state.picker) dom.stageCanvas.style.cursor = defaultStageCursor();
  });
  dom.stageCanvas.addEventListener('dblclick', onCanvasDoubleClick);

  for (const handle of dom.handles) {
    handle.addEventListener('pointerdown', onHandlePointerDown);
  }

  dom.rotateHandle.addEventListener('pointerdown', onRotatePointerDown);
  dom.rotateHandle.addEventListener('dblclick', onRotateDoubleClick);

  for (const dot of dom.extendDots) {
    dot.addEventListener('pointerdown', onExtendPointerDown);
  }

  dom.propText.addEventListener('input', () => {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'text') return;
    overlay.text = dom.propText.value;
    renderPreview();
    renderLayerList();
    syncFontSizeUI(overlay);
  });

  dom.propFontFamily.addEventListener('change', () => {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'text') return;
    overlay.fontFamily = resolveFontFamilyKey(dom.propFontFamily.value);
    dom.propFontFamily.style.fontFamily = resolveFontFamily(overlay.fontFamily);
    renderPreview();
    syncFontSizeUI(overlay);
  });

  dom.propFontWeight.addEventListener('change', () => {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'text') return;
    overlay.fontWeight = resolveFontWeight(dom.propFontWeight.value);
    renderPreview();
    syncFontSizeUI(overlay);
  });

  dom.propFontSize.addEventListener('input', () => {
    setTextSize(Number(dom.propFontSize.value));
  });

  dom.propFontSize.addEventListener('dblclick', resetTextSize);

  dom.propFontSizeValue.addEventListener('input', () => {
    if (dom.propFontSizeValue.value === '') return;
    setTextSize(Number(dom.propFontSizeValue.value));
  });

  dom.propFontSizeValue.addEventListener('change', () => {
    syncFontSizeUI();
  });

  dom.propFontSizeValue.addEventListener('dblclick', resetTextSize);

  dom.propTextColor.addEventListener('input', () => {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'text') return;
    overlay.textColor = dom.propTextColor.value;
    renderPreview();
  });

  dom.propBgColor.addEventListener('input', () => {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'text') return;
    overlay.bgColor = dom.propBgColor.value;
    renderPreview();
  });

  function borderWidthFromInput(input) {
    const raw = Number(input.value);
    return clamp(Math.round(Number.isFinite(raw) ? raw : 0), 0, MAX_BORDER_WIDTH);
  }

  function bindBorderControls(type, colorInput, widthInput) {
    colorInput.addEventListener('input', () => {
      const overlay = getSelectedOverlay();
      if (!overlay || overlay.type !== type) return;
      overlay.borderColor = colorInput.value;
      renderPreview();
    });
    widthInput.addEventListener('input', () => {
      const overlay = getSelectedOverlay();
      if (!overlay || overlay.type !== type) return;
      overlay.borderWidth = borderWidthFromInput(widthInput);
      renderPreview();
    });
    widthInput.addEventListener('change', () => {
      const overlay = getSelectedOverlay();
      if (!overlay || overlay.type !== type) return;
      overlay.borderWidth = borderWidthFromInput(widthInput);
      widthInput.value = String(overlay.borderWidth);
      renderPreview();
    });
  }

  bindBorderControls('text', dom.propBorderColor, dom.propBorderWidth);
  bindBorderControls('image', dom.imageBorderColor, dom.imageBorderWidth);

  dom.canvasBgColor.addEventListener('input', () => {
    const color = normalizeHexColor(dom.canvasBgColor.value);
    if (!color) return;
    state.background = color;
    updateCropFrame();
    renderPreview();
  });

  dom.cropResetBtn.addEventListener('click', resetViewport);

  for (const button of dom.cropPresets) {
    button.addEventListener('click', () => applyAspectPreset(Number(button.dataset.aspect)));
  }

  dom.baseFrameStart.addEventListener('change', () => {
    if (!state.base) return;
    commitFrameRange(state.base, dom.baseFrameStart, 'start');
    applyFrameRangeChange();
  });

  for (const handle of [dom.frameCropStart, dom.frameCropEnd]) {
    handle.addEventListener('pointerdown', onFrameHandlePointerDown);
    handle.addEventListener('keydown', onFrameHandleKeydown);
  }

  dom.frameCropSelection.addEventListener('pointerdown', onFrameSeekPointerDown);

  dom.baseFrameEnd.addEventListener('change', () => {
    if (!state.base) return;
    commitFrameRange(state.base, dom.baseFrameEnd, 'end');
    applyFrameRangeChange();
  });

  dom.overlayFrameStart.addEventListener('change', () => {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'image') return;
    commitFrameRange(overlay.asset, dom.overlayFrameStart, 'start');
    applyFrameRangeChange();
  });

  dom.overlayFrameEnd.addEventListener('change', () => {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'image') return;
    commitFrameRange(overlay.asset, dom.overlayFrameEnd, 'end');
    applyFrameRangeChange();
  });

  dom.projectName.addEventListener('input', () => {
    if (!state.base) return;
    const trimmed = dom.projectName.value.trim();
    state.base.name = trimmed || 'Untitled';
    document.title = `${state.base.name} — QuickGIF`;
    renderLayerList();
  });

  dom.projectName.addEventListener('blur', () => {
    if (!state.base) return;
    if (dom.projectName.value.trim() === '') dom.projectName.value = state.base.name;
  });

  function normalizeHexColor(value) {
    const match = /^#([0-9a-f]{6})$/i.exec(String(value || '').trim());
    return match ? `#${match[1].toLowerCase()}` : null;
  }

  function rgbToHex(red, green, blue) {
    return `#${[red, green, blue]
      .map((value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0'))
      .join('')}`;
  }

  function updatePickerUI() {
    const active = state.picker ? state.picker.property : null;
    const buttons = [
      [dom.pickTextColorBtn, 'textColor'],
      [dom.pickBgColorBtn, 'bgColor'],
      [dom.pickBorderColorBtn, 'borderColor'],
      [dom.pickImageBorderColorBtn, 'borderColor'],
      [dom.pickCanvasBgBtn, 'canvasBackground']
    ];
    for (const [button, property] of buttons) {
      button.classList.toggle('is-active', active === property);
      button.setAttribute('aria-pressed', String(active === property));
    }
    dom.canvasShell.classList.toggle('is-picking', Boolean(state.picker));
    dom.stageCanvas.style.cursor = state.picker ? 'crosshair' : defaultStageCursor();
  }

  function cancelColorPicker() {
    if (!state.picker) return;
    state.picker = null;
    updatePickerUI();
  }

  function startColorPicker(property) {
    if (isBusy()) return;
    if (property === 'canvasBackground') {
      if (!state.base) return;
    } else if (property === 'borderColor') {
      if (!getSelectedOverlay()) return;
    } else {
      const overlay = getSelectedOverlay();
      if (!overlay || overlay.type !== 'text') return;
    }

    if (state.picker && state.picker.property === property) {
      cancelColorPicker();
      return;
    }

    const overlay = getSelectedOverlay();
    state.picker = { property, overlayId: overlay ? overlay.id : null };
    blurTypingTarget();
    updatePickerUI();
    showToast('Click the canvas to pick a color.', 'info');
  }

  function sampleColorFromScene(clientX, clientY) {
    if (!state.base) return null;
    const rect = dom.stageCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;

    const maxX = Math.max(0, dom.stageCanvas.width - 1);
    const maxY = Math.max(0, dom.stageCanvas.height - 1);
    const x = clamp(Math.floor(((clientX - rect.left) / rect.width) * dom.stageCanvas.width), 0, maxX);
    const y = clamp(Math.floor(((clientY - rect.top) / rect.height) * dom.stageCanvas.height), 0, maxY);
    const data = previewCtx.getImageData(x, y, 1, 1).data;
    return rgbToHex(data[0], data[1], data[2]);
  }

  function applyPickedSceneColor(hex) {
    const picker = state.picker;
    if (!picker || !hex) return;

    if (picker.property === 'canvasBackground') {
      state.background = hex;
      dom.canvasBgColor.value = hex;
      updateCropFrame();
      renderPreview();
      return;
    }

    const overlay = getOverlayById(picker.overlayId);
    if (!overlay) return;

    if (picker.property === 'borderColor') {
      overlay.borderColor = hex;
      if (overlay.type === 'text') dom.propBorderColor.value = hex;
      else dom.imageBorderColor.value = hex;
      renderPreview();
      return;
    }

    if (overlay.type !== 'text') return;
    overlay[picker.property] = hex;
    if (picker.property === 'textColor') dom.propTextColor.value = hex;
    else dom.propBgColor.value = hex;
    renderPreview();
  }

  function onScenePickerPointerDown(event) {
    if (!state.picker) return;
    event.preventDefault();
    event.stopPropagation();
    const color = sampleColorFromScene(event.clientX, event.clientY);
    if (!color) return;
    applyPickedSceneColor(color);
    cancelColorPicker();
  }

  dom.pickTextColorBtn.addEventListener('click', () => startColorPicker('textColor'));
  dom.pickBgColorBtn.addEventListener('click', () => startColorPicker('bgColor'));
  dom.pickBorderColorBtn.addEventListener('click', () => startColorPicker('borderColor'));
  dom.pickImageBorderColorBtn.addEventListener('click', () => startColorPicker('borderColor'));
  dom.pickCanvasBgBtn.addEventListener('click', () => startColorPicker('canvasBackground'));
  dom.canvasShell.addEventListener('pointerdown', onScenePickerPointerDown, true);
  window.addEventListener('pointerdown', (event) => {
    if (!state.picker) return;
    const target = event.target;
    if (target instanceof Node && dom.canvasShell.contains(target)) return;
    if (target instanceof Element && target.closest('.pick-btn')) return;
    cancelColorPicker();
  }, true);

  dom.removeTextBtn.addEventListener('click', deleteSelectedOverlay);
  dom.removeImageBtn.addEventListener('click', deleteSelectedOverlay);

  dom.overlayCropBtn.addEventListener('click', openOverlayCropPopup);
  dom.overlayCropCancelBtn.addEventListener('click', () => closeOverlayCropPopup(true));
  dom.overlayCropApplyBtn.addEventListener('click', applyOverlayCropPopup);
  dom.overlayCropResetBtn.addEventListener('click', resetOverlayCropPopup);
  dom.overlayTrimBtn.addEventListener('click', trimOverlayTransparency);

  dom.overlayCropFrame.addEventListener('pointerdown', (event) => beginOverlayCropDrag(event, 'move'));
  for (const handle of dom.overlayCropHandles) {
    handle.addEventListener('pointerdown', (event) => beginOverlayCropDrag(event, handle.dataset.dir));
  }

  window.addEventListener('paste', handlePasteEvent);

  window.addEventListener('keydown', (event) => {
    if (!dom.renderOverlay.hidden) {
      if (!dom.renderMenu.hidden) {
        if (event.key === 'Escape') {
          event.preventDefault();
          closeRenderMenu();
          dom.renderImage.focus({ preventScroll: true });
        }
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRenderOverlay();
        if (!dom.editor.hidden) dom.renderBtn.focus({ preventScroll: true });
      }
      return;
    }
    if (!dom.overlayCropModal.hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeOverlayCropPopup(true);
      }
      return;
    }
    if (!state.base || isTypingTarget(event.target) || isBusy()) return;

    const selected = getSelectedOverlay();

    if (state.picker) {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancelColorPicker();
      }
      return;
    }

    if (event.key === 'Escape') {
      if (state.selectedId !== null) {
        event.preventDefault();
        selectOverlay(null);
      }
      return;
    }

    if ((event.key === 'Delete' || event.key === 'Backspace') && selected) {
      event.preventDefault();
      deleteSelectedOverlay();
      return;
    }

    if (selected && event.key.startsWith('Arrow')) {
      const step = event.shiftKey ? 10 : 1;
      let dx = 0;
      let dy = 0;
      if (event.key === 'ArrowLeft') dx = -step;
      else if (event.key === 'ArrowRight') dx = step;
      else if (event.key === 'ArrowUp') dy = -step;
      else if (event.key === 'ArrowDown') dy = step;
      else return;

      event.preventDefault();
      const bounds = overlayBounds();
      selected.x = clamp(selected.x + dx, bounds.minX, Math.max(bounds.minX, bounds.maxX - selected.width));
      selected.y = clamp(selected.y + dy, bounds.minY, Math.max(bounds.minY, bounds.maxY - selected.height));
      updateSelectionBox();
      updateSelectionMeta();
      renderPreview();
    }
  });

  function hasFileDrag(event) {
    if (!event.dataTransfer || !event.dataTransfer.types) return false;
    return Array.from(event.dataTransfer.types).includes('Files');
  }

  function updateDropOverlayContent() {
    dom.dropTitle.textContent = state.base ? 'Drop to add overlay' : 'Drop to open';
  }

  function resetDragState() {
    state.dragDepth = 0;
    dom.dropOverlay.hidden = true;
  }

  window.addEventListener('dragenter', (event) => {
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    if (isBusy()) return;
    state.dragDepth += 1;
    updateDropOverlayContent();
    dom.dropOverlay.hidden = false;
  });

  window.addEventListener('dragover', (event) => {
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = isBusy() ? 'none' : 'copy';
  });

  window.addEventListener('dragleave', () => {
    if (state.dragDepth === 0) return;
    state.dragDepth = Math.max(0, state.dragDepth - 1);
    if (state.dragDepth === 0) dom.dropOverlay.hidden = true;
  });

  window.addEventListener('drop', async (event) => {
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    resetDragState();
    if (isBusy()) return;
    const files = event.dataTransfer && event.dataTransfer.files ? Array.from(event.dataTransfer.files) : [];
    if (files.length > 0) await handleIncomingFiles(files);
  });

  window.addEventListener('blur', resetDragState);

  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(() => {
      if (state.base) layoutStage();
    });
    observer.observe(dom.canvasViewport);
  }

  window.addEventListener('resize', () => {
    if (state.base) layoutStage();
  });

  dom.emptyState.focus({ preventScroll: true });
})();
