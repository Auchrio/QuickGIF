(() => {
  'use strict';

  const GifLib = window.GifLib;
  if (!GifLib || typeof GifLib.parseGIF !== 'function' || typeof GifLib.GIFEncoder !== 'function') {
    console.error('QuickGIF could not load its GIF library.');
    return;
  }

  const { parseGIF, decompressFrames, GIFEncoder, quantize, applyPalette } = GifLib;

  const FONT_FAMILY = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
  const FONT_WEIGHT = 700;
  const MIN_FONT_SIZE = 8;
  const MAX_FONT_SIZE = 300;
  const MIN_TEXT_WIDTH = 48;
  const MIN_TEXT_HEIGHT = 32;
  const MIN_IMAGE_SIZE = 24;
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
    exportBtn: document.getElementById('exportBtn'),
    closeBtn: document.getElementById('closeBtn'),
    baseFileInput: document.getElementById('baseFileInput'),
    overlayFileInput: document.getElementById('overlayFileInput'),
    canvasViewport: document.getElementById('canvasViewport'),
    canvasShell: document.getElementById('canvasShell'),
    stageCanvas: document.getElementById('stageCanvas'),
    selection: document.getElementById('selection'),
    handles: Array.from(document.querySelectorAll('.handle')),
    playToggle: document.getElementById('playToggle'),
    frameReadout: document.getElementById('frameReadout'),
    stageMeta: document.getElementById('stageMeta'),
    layerCount: document.getElementById('layerCount'),
    layerList: document.getElementById('layerList'),
    inspectorEmpty: document.getElementById('inspectorEmpty'),
    textInspector: document.getElementById('textInspector'),
    imageInspector: document.getElementById('imageInspector'),
    propText: document.getElementById('propText'),
    propTextColor: document.getElementById('propTextColor'),
    propBgColor: document.getElementById('propBgColor'),
    fontSizeRange: document.getElementById('fontSizeRange'),
    fontSizeNumber: document.getElementById('fontSizeNumber'),
    textSelectionMeta: document.getElementById('textSelectionMeta'),
    imageSelectionMeta: document.getElementById('imageSelectionMeta'),
    imageThumb: document.getElementById('imageThumb'),
    imageName: document.getElementById('imageName'),
    imageMeta: document.getElementById('imageMeta'),
    removeTextBtn: document.getElementById('removeTextBtn'),
    removeImageBtn: document.getElementById('removeImageBtn'),
    dropOverlay: document.getElementById('dropOverlay'),
    dropTitle: document.getElementById('dropTitle'),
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
    nextOverlayId: 1,
    timeline: [],
    timelineDuration: 0,
    elapsed: 0,
    isPlaying: false,
    playOrigin: 0,
    rafId: 0,
    loading: false,
    exporting: false,
    drag: null,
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

  function isTypingTarget(target) {
    if (!(target instanceof Element)) return false;
    const tag = target.tagName;
    return tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT' || target.isContentEditable;
  }

  function isBusy() {
    return state.loading || state.exporting;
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

  async function decodePngAsset(bytes, name) {
    const blob = new Blob([bytes], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    try {
      const image = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('This PNG could not be read. It may be corrupted or unsupported.'));
        img.src = url;
      });
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      if (!width || !height) throw new Error('This PNG has invalid dimensions.');
      const canvas = createCanvas(width, height);
      canvas.getContext('2d').drawImage(image, 0, 0);
      return finalizeAsset({ name, type: 'png', width, height, frames: [{ canvas, delay: 0 }] });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function loadAsset(file) {
    if (!file) throw new Error('No image was provided.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImageType(bytes);
    if (!type) throw new Error('Unsupported file. Please choose a GIF or PNG image.');
    const name = file.name && file.name.trim() ? file.name.trim() : type === 'gif' ? 'image.gif' : 'image.png';
    if (type === 'gif') return decodeGifAsset(bytes, name);
    return decodePngAsset(bytes, name);
  }

  // ---------- Rendering ----------

  function pickFrame(asset, time) {
    const frames = asset.frames;
    if (frames.length <= 1) return frames[0];
    const total = asset.totalDuration;
    let local = time % total;
    if (local < 0) local += total;
    for (let index = frames.length - 1; index >= 0; index -= 1) {
      if (local >= frames[index].start) return frames[index];
    }
    return frames[0];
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

  function drawTextBox(ctx, overlay) {
    const { x, y, width, height } = overlay;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();

    ctx.fillStyle = overlay.bgColor;
    ctx.fillRect(x, y, width, height);

    const text = overlay.text ?? '';
    if (text.length > 0) {
      let fontSize = clamp(overlay.fontSize, MIN_FONT_SIZE, MAX_FONT_SIZE);
      let lines = [];
      let lineHeight = fontSize * 1.22;

      // Shrink the text only when the chosen size cannot fit inside the box.
      while (true) {
        ctx.font = `${FONT_WEIGHT} ${fontSize}px ${FONT_FAMILY}`;
        const pad = Math.min(
          Math.max(4, Math.round(fontSize * 0.4)),
          Math.floor(width / 2),
          Math.floor(height / 2)
        );
        const innerWidth = Math.max(1, width - pad * 2);
        lines = wrapText(ctx, text, innerWidth);
        lineHeight = fontSize * 1.22;
        if (lines.length * lineHeight <= height || fontSize <= MIN_FONT_SIZE) break;
        fontSize -= 1;
      }

      ctx.fillStyle = overlay.textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const centerX = x + width / 2;
      const firstLineY = y + height / 2 - ((lines.length - 1) * lineHeight) / 2;

      for (let index = 0; index < lines.length; index += 1) {
        ctx.fillText(lines[index], centerX, firstLineY + index * lineHeight);
      }
    }

    ctx.restore();
  }

  function drawScene(ctx, time) {
    const base = state.base;
    if (!base) return;

    const baseFrame = pickFrame(base, time);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(baseFrame.canvas, 0, 0, base.width, base.height);

    for (const overlay of state.overlays) {
      if (overlay.type === 'text') {
        drawTextBox(ctx, overlay);
      } else {
        const frame = pickFrame(overlay.asset, time);
        ctx.drawImage(frame.canvas, overlay.x, overlay.y, overlay.width, overlay.height);
      }
    }
  }

  function activeTime() {
    if (state.timelineDuration <= 0) return 0;
    const time = state.elapsed % state.timelineDuration;
    return time < 0 ? time + state.timelineDuration : time;
  }

  function renderPreview() {
    if (!state.base) return;
    const time = activeTime();
    previewCtx.clearRect(0, 0, state.base.width, state.base.height);
    drawScene(previewCtx, time);
    updateFrameReadout(time);
  }

  // ---------- Timeline and playback ----------

  function assetTimeline(asset) {
    return asset.frames.map((frame, index) => ({ start: frame.start, duration: frame.delay, index }));
  }

  function rebuildTimeline() {
    if (!state.base) {
      state.timeline = [];
      state.timelineDuration = 0;
      return;
    }

    if (state.base.frames.length > 1) {
      state.timeline = assetTimeline(state.base);
    } else {
      let source = null;
      for (const overlay of state.overlays) {
        if (
          overlay.type === 'image' &&
          overlay.asset.frames.length > 1 &&
          (!source || overlay.asset.totalDuration > source.totalDuration)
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
    const base = state.base;
    const animation = base.isAnimated ? `${base.frames.length} frames · ${formatDuration(base.totalDuration)}` : 'Still image';
    dom.stageMeta.textContent = `${base.width} × ${base.height} · ${animation}`;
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
    const scale = Math.min(availableWidth / state.base.width, availableHeight / state.base.height);
    dom.canvasShell.style.width = `${Math.max(1, state.base.width * scale)}px`;
    dom.canvasShell.style.height = `${Math.max(1, state.base.height * scale)}px`;
    // Zoomed-in small GIFs look best with crisp pixels instead of browser blur.
    dom.stageCanvas.style.imageRendering = scale > 1.5 ? 'pixelated' : 'auto';
    updateSelectionBox();
  }

  function updateSelectionBox() {
    const overlay = getSelectedOverlay();
    if (!overlay || !state.base) {
      dom.selection.hidden = true;
      return;
    }
    const rect = dom.canvasShell.getBoundingClientRect();
    const scaleX = rect.width / state.base.width;
    const scaleY = rect.height / state.base.height;
    dom.selection.hidden = false;
    dom.selection.style.left = `${overlay.x * scaleX}px`;
    dom.selection.style.top = `${overlay.y * scaleY}px`;
    dom.selection.style.width = `${overlay.width * scaleX}px`;
    dom.selection.style.height = `${overlay.height * scaleY}px`;
  }

  function clientToStage(clientX, clientY) {
    const rect = dom.canvasShell.getBoundingClientRect();
    const scaleX = state.base ? rect.width / state.base.width : 1;
    const scaleY = state.base ? rect.height / state.base.height : 1;
    return {
      x: scaleX ? (clientX - rect.left) / scaleX : 0,
      y: scaleY ? (clientY - rect.top) / scaleY : 0
    };
  }

  function hitTest(point) {
    for (let index = state.overlays.length - 1; index >= 0; index -= 1) {
      const overlay = state.overlays[index];
      if (
        point.x >= overlay.x &&
        point.x <= overlay.x + overlay.width &&
        point.y >= overlay.y &&
        point.y <= overlay.y + overlay.height
      ) {
        return overlay;
      }
    }
    return null;
  }

  function resizeOverlay(overlay, original, direction, dx, dy, base) {
    const minWidth = Math.min(overlay.type === 'text' ? MIN_TEXT_WIDTH : MIN_IMAGE_SIZE, base.width);
    const minHeight = Math.min(overlay.type === 'text' ? MIN_TEXT_HEIGHT : MIN_IMAGE_SIZE, base.height);

    let left = original.x;
    let top = original.y;
    let right = original.x + original.width;
    let bottom = original.y + original.height;

    if (direction.includes('e')) right = clamp(original.x + original.width + dx, left + minWidth, base.width);
    if (direction.includes('s')) bottom = clamp(original.y + original.height + dy, top + minHeight, base.height);
    if (direction.includes('w')) left = clamp(original.x + dx, 0, right - minWidth);
    if (direction.includes('n')) top = clamp(original.y + dy, 0, bottom - minHeight);

    const width = clamp(Math.round(right - left), minWidth, base.width);
    const height = clamp(Math.round(bottom - top), minHeight, base.height);
    overlay.width = width;
    overlay.height = height;
    overlay.x = clamp(Math.round(left), 0, base.width - width);
    overlay.y = clamp(Math.round(top), 0, base.height - height);
  }

  function onDragMove(event) {
    const drag = state.drag;
    if (!drag) return;
    event.preventDefault();

    const point = clientToStage(event.clientX, event.clientY);
    const dx = point.x - drag.start.x;
    const dy = point.y - drag.start.y;
    const overlay = drag.overlay;
    const base = state.base;
    if (!overlay || !base) return;

    if (drag.mode === 'move') {
      overlay.x = clamp(Math.round(drag.original.x + dx), 0, Math.max(0, base.width - overlay.width));
      overlay.y = clamp(Math.round(drag.original.y + dy), 0, Math.max(0, base.height - overlay.height));
    } else {
      resizeOverlay(overlay, drag.original, drag.direction, dx, dy, base);
    }

    updateSelectionBox();
    updateSelectionMeta();
    renderPreview();
  }

  function onDragEnd() {
    if (!state.drag) return;
    state.drag = null;
    document.body.style.cursor = '';
    dom.stageCanvas.style.cursor = 'default';
    window.removeEventListener('pointermove', onDragMove);
    window.removeEventListener('pointerup', onDragEnd);
    window.removeEventListener('pointercancel', onDragEnd);
  }

  function beginDrag(event, mode, overlay, direction) {
    const point = clientToStage(event.clientX, event.clientY);
    state.drag = {
      mode,
      direction,
      overlay,
      start: point,
      original: { x: overlay.x, y: overlay.y, width: overlay.width, height: overlay.height }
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

    const point = clientToStage(event.clientX, event.clientY);
    const hit = hitTest(point);
    if (!hit) {
      if (state.selectedId !== null) selectOverlay(null);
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

    event.preventDefault();
    event.stopPropagation();
    beginDrag(event, 'resize', overlay, event.currentTarget.dataset.dir);
  }

  function onCanvasPointerMove(event) {
    if (state.drag || !state.base) return;
    const point = clientToStage(event.clientX, event.clientY);
    dom.stageCanvas.style.cursor = hitTest(point) ? 'grab' : 'default';
  }

  function onCanvasDoubleClick(event) {
    if (!state.base || isBusy()) return;
    const point = clientToStage(event.clientX, event.clientY);
    const hit = hitTest(point);
    if (!hit || hit.type !== 'text') return;
    selectOverlay(hit.id);
    dom.propText.focus();
    dom.propText.select();
  }

  // ---------- Sidebar UI ----------

  function assetOverlaySubtitle(asset) {
    if (asset.isAnimated) return `${asset.frames.length} frames`;
    return asset.type === 'gif' ? 'GIF' : 'PNG';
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

  function updateSelectionMeta() {
    const overlay = getSelectedOverlay();
    if (!overlay) return;
    const text = `Position ${Math.round(overlay.x)}, ${Math.round(overlay.y)}  ·  Size ${Math.round(overlay.width)} × ${Math.round(overlay.height)} px`;
    if (overlay.type === 'text') dom.textSelectionMeta.textContent = text;
    else dom.imageSelectionMeta.textContent = text;
  }

  function updateInspector() {
    const overlay = getSelectedOverlay();
    dom.inspectorEmpty.hidden = Boolean(overlay);
    dom.textInspector.hidden = !overlay || overlay.type !== 'text';
    dom.imageInspector.hidden = !overlay || overlay.type !== 'image';
    if (!overlay) return;

    if (overlay.type === 'text') {
      dom.propText.value = overlay.text;
      dom.propTextColor.value = overlay.textColor;
      dom.propBgColor.value = overlay.bgColor;
      dom.fontSizeRange.value = String(clamp(overlay.fontSize, MIN_FONT_SIZE, MAX_FONT_SIZE));
      dom.fontSizeNumber.value = String(overlay.fontSize);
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
    dom.imageMeta.textContent = `${asset.type === 'gif' ? 'GIF' : 'PNG'} · ${asset.width} × ${asset.height}${asset.isAnimated ? ` · ${asset.frames.length} frames` : ''}`;
    updateSelectionMeta();
  }

  function syncSelectionUI() {
    updateInspector();
    updateSelectionBox();
    renderLayerList();
  }

  function refreshEditorUI() {
    updateStageMeta();
    updatePlayButton();
    renderLayerList();
    updateInspector();
    updateSelectionBox();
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
    const base = state.base;
    const maxWidth = base.width * 0.45;
    const maxHeight = base.height * 0.45;
    let scale = Math.min(maxWidth / asset.width, maxHeight / asset.height, 2);
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;

    const width = clamp(Math.round(asset.width * scale), 1, base.width);
    const height = clamp(Math.round(asset.height * scale), 1, base.height);
    const imageCount = state.overlays.filter((overlay) => overlay.type === 'image').length;
    const offset = (imageCount % 5) * 16;

    return {
      id: state.nextOverlayId++,
      type: 'image',
      x: clamp(Math.round((base.width - width) / 2 + offset), 0, base.width - width),
      y: clamp(Math.round((base.height - height) / 2 + offset), 0, base.height - height),
      width,
      height,
      name: asset.name,
      asset
    };
  }

  function addTextBox() {
    if (!state.base || isBusy()) return;
    const base = state.base;
    const fontSize = clamp(Math.round(base.width * 0.045), 14, 64);
    const width = Math.min(base.width, Math.max(Math.min(140, base.width), Math.round(base.width * 0.4)));
    const height = Math.min(base.height, Math.max(Math.round(fontSize * 2.5), Math.min(70, base.height)));
    const textCount = state.overlays.filter((overlay) => overlay.type === 'text').length;
    const offset = (textCount % 5) * 20;

    const overlay = {
      id: state.nextOverlayId++,
      type: 'text',
      x: clamp(Math.round((base.width - width) / 2 + offset), 0, base.width - width),
      y: clamp(Math.round((base.height - height) / 2 + offset), 0, base.height - height),
      width,
      height,
      text: 'Add text',
      bgColor: '#ffffff',
      textColor: '#111827',
      fontSize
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

  // ---------- Opening files and adding overlays ----------

  function applyNewBase(asset) {
    cancelAnimationFrame(state.rafId);
    state.rafId = 0;
    state.base = asset;
    state.overlays = [];
    state.selectedId = null;
    state.timeline = [];
    state.timelineDuration = 0;
    state.elapsed = 0;
    state.isPlaying = false;

    dom.stageCanvas.width = asset.width;
    dom.stageCanvas.height = asset.height;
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

    cancelAnimationFrame(state.rafId);
    state.rafId = 0;
    state.base = null;
    state.overlays = [];
    state.selectedId = null;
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
    setBusy(true, 'Opening image', 'Reading your GIF or PNG…');
    try {
      await nextFrame();
      const asset = await loadAsset(file);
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
    setBusy(true, list.length > 1 ? `Adding ${list.length} overlays` : 'Adding overlay', 'Reading your GIF or PNG…');
    let added = 0;
    let lastAddedId = null;
    let lastError = null;

    try {
      await nextFrame();
      for (const file of list) {
        try {
          const asset = await loadAsset(file);
          const overlay = createImageOverlay(asset);
          state.overlays.push(overlay);
          lastAddedId = overlay.id;
          added += 1;
        } catch (error) {
          console.error(error);
          lastError = error && error.message ? error.message : 'Could not read that image.';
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
    if (files.length === 0 || isBusy()) return;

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
    const extension = mime === 'image/gif' ? 'gif' : mime === 'image/png' ? 'png' : 'img';
    const label = index === 0 ? 'Pasted image' : `Pasted image ${index + 1}`;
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
    return 'image';
  }

  async function fetchImageFileFromUrl(urlString) {
    let response;
    try {
      response = await fetch(urlString, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    } catch (error) {
      console.warn('Could not fetch pasted link', error);
      throw new Error('Could not fetch that link. The server may not allow cross-origin requests.');
    }

    if (!response.ok) {
      throw new Error(`Could not fetch that link (HTTP ${response.status}).`);
    }

    const blob = await response.blob();
    if (!blob || blob.size === 0) {
      throw new Error('That link did not return an image.');
    }

    return new File([blob], filenameFromUrl(urlString), { type: blob.type || 'application/octet-stream' });
  }

  async function handlePastedLink(url) {
    if (isBusy()) return;

    state.loading = true;
    setBusy(true, 'Loading link', 'Fetching image…');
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

  function handlePasteEvent(event) {
    if (isTypingTarget(event.target)) return;
    const clipboardData = event.clipboardData;
    const items = clipboardData && clipboardData.items ? Array.from(clipboardData.items) : [];
    const blobs = [];
    for (const item of items) {
      if (item.kind === 'file' && item.type && item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) blobs.push(blob);
      }
    }

    if (blobs.length > 0) {
      event.preventDefault();
      if (isBusy()) return;
      const files = blobs.map((blob, index) => makeClipboardFile(blob, index));
      handleIncomingFiles(files);
      return;
    }

    const url = extractUrlFromClipboard(clipboardData);
    if (!url) return;
    event.preventDefault();
    if (isBusy()) return;
    handlePastedLink(url);
  }

  // ---------- Export ----------

  function hexToRgb(hex) {
    const match = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!match) return null;
    const value = parseInt(match[1], 16);
    return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
  }

  function collectKeyColors() {
    const colors = [[255, 255, 255], [0, 0, 0]];
    const seen = new Set(colors.map((color) => color.join(',')));
    for (const overlay of state.overlays) {
      if (overlay.type !== 'text') continue;
      for (const hex of [overlay.bgColor, overlay.textColor]) {
        const color = hexToRgb(hex);
        if (!color) continue;
        const key = color.join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        colors.push(color);
      }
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

  function buildExportFilename(name) {
    const stem = String(name || '')
      .replace(/\.[^.]+$/, '')
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
      .trim();
    return `${stem || 'quickgif'}-edited.gif`;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function exportGif() {
    if (!state.base || isBusy()) return;

    state.exporting = true;
    dom.exportBtn.disabled = true;
    const wasPlaying = state.isPlaying;
    pausePlayback();

    const timeline = state.timeline.map((entry) => ({ start: entry.start, duration: entry.duration }));
    const frameCount = timeline.length;
    const { width, height } = state.base;
    const exportCanvas = createCanvas(width, height);
    const exportCtx = exportCanvas.getContext('2d', { willReadFrequently: true });
    const encoder = GIFEncoder();
    const keyColors = collectKeyColors();

    setBusy(true, 'Exporting GIF', frameCount > 1 ? `Rendering frame 1 of ${frameCount}…` : 'Rendering your image…');
    await nextFrame();

    try {
      for (let index = 0; index < frameCount; index += 1) {
        const entry = timeline[index];
        const time = entry.duration > 0 ? entry.start : 0;
        exportCtx.clearRect(0, 0, width, height);
        drawScene(exportCtx, time);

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
      const blob = new Blob([encoder.bytes()], { type: 'image/gif' });
      const filename = buildExportFilename(state.base.name);
      downloadBlob(blob, filename);
      showToast(`Exported ${filename}`, 'success');
    } catch (error) {
      console.error('GIF export failed', error);
      showToast('Could not export this GIF. Try a smaller image or fewer frames.', 'error');
    } finally {
      state.exporting = false;
      dom.exportBtn.disabled = false;
      setBusy(false);
      if (wasPlaying && state.timelineDuration > 0) startPlayback();
    }
  }

  // ---------- Event binding ----------

  dom.emptyOpenBtn.addEventListener('click', () => dom.baseFileInput.click());
  dom.openBtn.addEventListener('click', () => dom.baseFileInput.click());
  dom.addTextBtn.addEventListener('click', addTextBox);
  dom.addOverlayBtn.addEventListener('click', () => dom.overlayFileInput.click());
  dom.exportBtn.addEventListener('click', exportGif);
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
    if (!state.drag) dom.stageCanvas.style.cursor = 'default';
  });
  dom.stageCanvas.addEventListener('dblclick', onCanvasDoubleClick);

  for (const handle of dom.handles) {
    handle.addEventListener('pointerdown', onHandlePointerDown);
  }

  dom.propText.addEventListener('input', () => {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'text') return;
    overlay.text = dom.propText.value;
    renderPreview();
    renderLayerList();
  });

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

  function applyTextSize(value) {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'text' || !Number.isFinite(value)) return;
    overlay.fontSize = clamp(Math.round(value), MIN_FONT_SIZE, MAX_FONT_SIZE);
    renderPreview();
  }

  dom.fontSizeRange.addEventListener('input', () => {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'text') return;
    applyTextSize(Number(dom.fontSizeRange.value));
    dom.fontSizeNumber.value = String(overlay.fontSize);
  });

  dom.fontSizeNumber.addEventListener('input', () => {
    const overlay = getSelectedOverlay();
    if (!overlay || overlay.type !== 'text') return;
    if (dom.fontSizeNumber.value === '') return;
    const value = Number(dom.fontSizeNumber.value);
    if (!Number.isFinite(value)) return;
    applyTextSize(value);
    dom.fontSizeRange.value = String(overlay.fontSize);
  });

  dom.fontSizeNumber.addEventListener('blur', () => {
    const overlay = getSelectedOverlay();
    if (overlay && overlay.type === 'text') dom.fontSizeNumber.value = String(overlay.fontSize);
  });

  dom.removeTextBtn.addEventListener('click', deleteSelectedOverlay);
  dom.removeImageBtn.addEventListener('click', deleteSelectedOverlay);

  window.addEventListener('paste', handlePasteEvent);

  window.addEventListener('keydown', (event) => {
    if (!state.base || isTypingTarget(event.target) || isBusy()) return;
    const selected = getSelectedOverlay();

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
      selected.x = clamp(selected.x + dx, 0, Math.max(0, state.base.width - selected.width));
      selected.y = clamp(selected.y + dy, 0, Math.max(0, state.base.height - selected.height));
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
