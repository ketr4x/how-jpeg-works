import {
  compressImageData,
  formatBytes,
  type CompressResult,
} from '../engine/jpeg';
import {
  getSceneImageData,
  SCENES,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  type SceneId,
} from '../scenes/procedural';

export interface HeroCompressorHandle {
  setScene: (id: SceneId) => void;
  refreshScene: () => void;
  setQuality: (q: number) => void;
}

export function mountHeroCompressor(
  container: HTMLElement,
  initialScene: SceneId,
  onSceneChange?: (id: SceneId) => void
): HeroCompressorHandle {
  let sceneId: SceneId = initialScene;
  let quality = 20;
  let splitRatio = 0.44;
  let loupeX = 222;
  let loupeY = 86;
  let showLoupeGrid = true;
  let draggingSplit = false;
  let draggingLoupe = false;

  let srcData = getSceneImageData(sceneId);
  let compressed: CompressResult = compressImageData(srcData, { quality });

  // Offscreen buffers for fast compositing
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = SCENE_WIDTH;
  srcCanvas.height = SCENE_HEIGHT;
  const srcCtx = srcCanvas.getContext('2d')!;
  srcCtx.putImageData(srcData, 0, 0);

  const cmpCanvas = document.createElement('canvas');
  cmpCanvas.width = SCENE_WIDTH;
  cmpCanvas.height = SCENE_HEIGHT;
  const cmpCtx = cmpCanvas.getContext('2d')!;
  cmpCtx.putImageData(compressed.imageData, 0, 0);

  container.innerHTML = `
    <div class="bench" data-testid="hero-bench">
      <div class="bench-head">
        <div class="bench-fig">
          <span class="fig-tag">FIG 00</span>
          <span>Live Optical Compressor &amp; 8×8 Loupe</span>
        </div>
        <div class="seg-group" role="tablist" aria-label="Test specimen scene" data-role="scene-tabs">
          ${SCENES.map(
            (s) =>
              `<button type="button" class="seg-btn${s.id === sceneId ? ' is-active' : ''}" data-scene="${s.id}" role="tab" aria-selected="${s.id === sceneId}">${s.shortName}</button>`
          ).join('')}
        </div>
      </div>

      <div class="bench-body">
        <div class="hero-stage" data-role="stage">
          <canvas class="hero-canvas" width="${SCENE_WIDTH}" height="${SCENE_HEIGHT}" data-role="main-canvas"></canvas>
          <span class="stage-badge is-left">RAW · 192 KB</span>
          <span class="stage-badge is-right" data-role="right-badge">JPEG Q=20 · 6.2 KB</span>
          <div class="split-line" data-role="split-line"></div>
          <div class="split-handle" data-role="split-handle" role="slider" tabindex="0" aria-label="Before and after split divider" aria-valuemin="6" aria-valuemax="94" aria-valuenow="44" title="Drag or use arrow keys to compare Original vs JPEG">⇄</div>
          <div class="hero-loupe" data-role="loupe">
            <canvas width="144" height="144" data-role="loupe-canvas"></canvas>
            <span class="loupe-caption" data-role="loupe-cap">6× LOUPE · 8×8</span>
          </div>
        </div>

        <div class="hero-controls-bar">
          <div class="control-row">
            <div class="slider-group">
              <div class="slider-header">
                <label for="hero-quality-slider">JPEG Quality Factor</label>
                <span class="slider-value" data-role="quality-val">Q = 20%</span>
              </div>
              <input
                id="hero-quality-slider"
                type="range"
                class="lab-slider"
                min="4"
                max="100"
                step="1"
                value="${quality}"
                data-role="quality-slider"
              />
            </div>

            <div class="seg-group" aria-label="Quick quality presets" data-role="q-presets">
              <button type="button" class="seg-btn" data-q="92">Q 92</button>
              <button type="button" class="seg-btn" data-q="50">Q 50</button>
              <button type="button" class="seg-btn is-active" data-q="20">Q 20</button>
              <button type="button" class="seg-btn" data-q="6">Q 6</button>
            </div>

            <button type="button" class="lab-btn is-active" data-role="grid-toggle" aria-pressed="true">
              8×8 Grid
            </button>
          </div>

          <div class="metric-strip">
            <div class="metric-cell">
              <span class="metric-label">Raw Uncompressed</span>
              <span class="metric-val" data-role="m-raw">192 KB</span>
              <span class="metric-sub">320×200 · 24-bit RGB</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">JPEG Estimate</span>
              <span class="metric-val is-accent" data-role="m-jpeg">...</span>
              <span class="metric-sub" data-role="m-ratio">...</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Data Thrown Away</span>
              <span class="metric-val" data-role="m-saved">...</span>
              <span class="metric-sub">of original bytes</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Zeroed DCT Coeffs</span>
              <span class="metric-val" data-role="m-zeros">...</span>
              <span class="metric-sub" data-role="m-psnr">...</span>
            </div>
          </div>
        </div>
      </div>

      <div class="bench-footer">
        <span class="hero-hint">Move pointer over the frame to inspect 8×8 blocks through the 6× loupe. Drag ⇄ to slide the split.</span>
        <span class="bench-subtitle" data-role="scene-code">SPEC-01 · 4:2:0 CHROMA</span>
      </div>
    </div>
  `;

  const stage = container.querySelector<HTMLElement>('[data-role="stage"]')!;
  const mainCanvas = container.querySelector<HTMLCanvasElement>('[data-role="main-canvas"]')!;
  const mainCtx = mainCanvas.getContext('2d')!;
  const splitLine = container.querySelector<HTMLElement>('[data-role="split-line"]')!;
  const splitHandle = container.querySelector<HTMLElement>('[data-role="split-handle"]')!;
  const rightBadge = container.querySelector<HTMLElement>('[data-role="right-badge"]')!;
  const loupeEl = container.querySelector<HTMLElement>('[data-role="loupe"]')!;
  const loupeCanvas = container.querySelector<HTMLCanvasElement>('[data-role="loupe-canvas"]')!;
  const loupeCtx = loupeCanvas.getContext('2d')!;
  const loupeCap = container.querySelector<HTMLElement>('[data-role="loupe-cap"]')!;

  const qSlider = container.querySelector<HTMLInputElement>('[data-role="quality-slider"]')!;
  const qVal = container.querySelector<HTMLElement>('[data-role="quality-val"]')!;
  const gridBtn = container.querySelector<HTMLButtonElement>('[data-role="grid-toggle"]')!;
  const sceneTabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-scene]'));
  const qPresets = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-q]'));
  const sceneCodeEl = container.querySelector<HTMLElement>('[data-role="scene-code"]')!;

  const mRaw = container.querySelector<HTMLElement>('[data-role="m-raw"]')!;
  const mJpeg = container.querySelector<HTMLElement>('[data-role="m-jpeg"]')!;
  const mRatio = container.querySelector<HTMLElement>('[data-role="m-ratio"]')!;
  const mSaved = container.querySelector<HTMLElement>('[data-role="m-saved"]')!;
  const mZeros = container.querySelector<HTMLElement>('[data-role="m-zeros"]')!;
  const mPsnr = container.querySelector<HTMLElement>('[data-role="m-psnr"]')!;

  function renderMainAndLoupe(): void {
    const splitPx = Math.round(splitRatio * SCENE_WIDTH);

    // Draw split frame
    mainCtx.clearRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    if (splitPx > 0) {
      mainCtx.drawImage(srcCanvas, 0, 0, splitPx, SCENE_HEIGHT, 0, 0, splitPx, SCENE_HEIGHT);
    }
    if (splitPx < SCENE_WIDTH) {
      mainCtx.drawImage(
        cmpCanvas,
        splitPx,
        0,
        SCENE_WIDTH - splitPx,
        SCENE_HEIGHT,
        splitPx,
        0,
        SCENE_WIDTH - splitPx,
        SCENE_HEIGHT
      );
    }

    // Position split bar & handle
    const pct = `${(splitRatio * 100).toFixed(2)}%`;
    splitLine.style.left = pct;
    splitHandle.style.left = pct;
    splitHandle.setAttribute('aria-valuenow', String(Math.round(splitRatio * 100)));

    // Position loupe inside stage bounds dynamically so it never clips on desktop or mobile
    const stageW = stage.clientWidth;
    const stageH = stage.clientHeight;
    const loupeR = (loupeEl.offsetWidth || 138) / 2 + 4;
    const minXPct = stageW > 0 ? Math.min(45, (loupeR / stageW) * 100) : 12;
    const minYPct = stageH > 0 ? Math.min(45, (loupeR / stageH) * 100) : 18;
    const lxPct = Math.max(minXPct, Math.min(100 - minXPct, (loupeX / SCENE_WIDTH) * 100));
    const lyPct = Math.max(minYPct, Math.min(100 - minYPct, (loupeY / SCENE_HEIGHT) * 100));
    loupeEl.style.left = `${lxPct}%`;
    loupeEl.style.top = `${lyPct}%`;

    // Render 6x magnified 24x24 window into 144x144 loupe canvas
    const winSize = 24;
    const scale = loupeCanvas.width / winSize; // 6px per source pixel
    const half = winSize / 2;
    const x0 = Math.max(0, Math.min(SCENE_WIDTH - winSize, Math.round(loupeX - half)));
    const y0 = Math.max(0, Math.min(SCENE_HEIGHT - winSize, Math.round(loupeY - half)));

    loupeCtx.imageSmoothingEnabled = false;
    loupeCtx.clearRect(0, 0, loupeCanvas.width, loupeCanvas.height);

    // Draw original left of splitPx, compressed right of splitPx inside the loupe
    const localSplit = Math.max(0, Math.min(winSize, splitPx - x0));
    if (localSplit > 0) {
      loupeCtx.drawImage(
        srcCanvas,
        x0,
        y0,
        localSplit,
        winSize,
        0,
        0,
        localSplit * scale,
        loupeCanvas.height
      );
    }
    if (localSplit < winSize) {
      loupeCtx.drawImage(
        cmpCanvas,
        x0 + localSplit,
        y0,
        winSize - localSplit,
        winSize,
        localSplit * scale,
        0,
        (winSize - localSplit) * scale,
        loupeCanvas.height
      );
    }

    // Draw crisp 8x8 JPEG block boundary lines inside the loupe
    if (showLoupeGrid) {
      loupeCtx.strokeStyle = 'rgba(224, 70, 43, 0.72)';
      loupeCtx.lineWidth = 1;
      for (let gx = Math.ceil(x0 / 8) * 8; gx < x0 + winSize; gx += 8) {
        const px = (gx - x0) * scale + 0.5;
        loupeCtx.beginPath();
        loupeCtx.moveTo(px, 0);
        loupeCtx.lineTo(px, loupeCanvas.height);
        loupeCtx.stroke();
      }
      for (let gy = Math.ceil(y0 / 8) * 8; gy < y0 + winSize; gy += 8) {
        const py = (gy - y0) * scale + 0.5;
        loupeCtx.beginPath();
        loupeCtx.moveTo(0, py);
        loupeCtx.lineTo(loupeCanvas.width, py);
        loupeCtx.stroke();
      }
    }

    // If split crosses loupe, draw thin vermilion hairline
    if (localSplit > 0 && localSplit < winSize) {
      loupeCtx.strokeStyle = '#E0462B';
      loupeCtx.lineWidth = 2;
      loupeCtx.beginPath();
      loupeCtx.moveTo(localSplit * scale, 0);
      loupeCtx.lineTo(localSplit * scale, loupeCanvas.height);
      loupeCtx.stroke();
    }

    const bx = Math.max(0, Math.min(SCENE_WIDTH / 8 - 1, Math.floor(loupeX / 8)));
    const by = Math.max(0, Math.min(SCENE_HEIGHT / 8 - 1, Math.floor(loupeY / 8)));
    loupeCap.textContent = `6× · BLK (${bx},${by})`;
  }

  function recompute(): void {
    compressed = compressImageData(srcData, { quality, subsampling: '4:2:0' });
    cmpCtx.putImageData(compressed.imageData, 0, 0);

    const estStr = formatBytes(compressed.estimatedBytes);
    qVal.textContent = `Q = ${quality}%`;
    rightBadge.textContent = `JPEG Q=${quality} · ${estStr}`;
    mRaw.textContent = formatBytes(compressed.rawBytes);
    mJpeg.textContent = estStr;
    mRatio.textContent = `${compressed.compressionRatio.toFixed(1)}× smaller`;
    mSaved.textContent = `${compressed.percentThrownAway.toFixed(1)}%`;
    mZeros.textContent = `${compressed.zeroCoeffPercent.toFixed(1)}%`;
    mPsnr.textContent = `PSNR ${compressed.psnr.toFixed(1)} dB`;

    qPresets.forEach((btn) => {
      const active = Number(btn.dataset.q) === quality;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const meta = SCENES.find((s) => s.id === sceneId) ?? SCENES[0];
    sceneCodeEl.textContent = `${meta.frameCode} · 4:2:0 CHROMA`;

    renderMainAndLoupe();
  }

  function setScene(id: SceneId): void {
    if (sceneId === id) return;
    sceneId = id;
    srcData = getSceneImageData(sceneId);
    srcCtx.putImageData(srcData, 0, 0);

    // Move loupe to a visually interesting focal point for each scene
    const meta = SCENES.find((s) => s.id === sceneId) ?? SCENES[0];
    loupeX = Math.max(Math.round(SCENE_WIDTH * splitRatio) + 28, meta.defaultBlockX + 4);
    loupeY = meta.defaultBlockY + 4;
    if (loupeX > SCENE_WIDTH - 24) loupeX = SCENE_WIDTH - 48;

    sceneTabs.forEach((btn) => {
      const active = btn.dataset.scene === sceneId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    recompute();
  }

  function refreshScene(): void {
    srcData = getSceneImageData(sceneId);
    srcCtx.putImageData(srcData, 0, 0);
    recompute();
  }

  function setQuality(q: number): void {
    quality = Math.max(4, Math.min(100, Math.round(q)));
    qSlider.value = String(quality);
    recompute();
  }

  // Event wiring
  qSlider.addEventListener('input', () => {
    setQuality(Number(qSlider.value));
  });

  qPresets.forEach((btn) => {
    btn.addEventListener('click', () => {
      setQuality(Number(btn.dataset.q));
    });
  });

  sceneTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.scene as SceneId;
      setScene(id);
      onSceneChange?.(id);
    });
  });

  gridBtn.addEventListener('click', () => {
    showLoupeGrid = !showLoupeGrid;
    gridBtn.classList.toggle('is-active', showLoupeGrid);
    gridBtn.setAttribute('aria-pressed', String(showLoupeGrid));
    renderMainAndLoupe();
  });

  function updateFromPointer(e: PointerEvent): void {
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    if (draggingSplit) {
      splitRatio = Math.max(0.06, Math.min(0.94, nx));
    } else {
      loupeX = nx * SCENE_WIDTH;
      loupeY = ny * SCENE_HEIGHT;
    }
    renderMainAndLoupe();
  }

  function endSplitDrag(e: PointerEvent): void {
    draggingSplit = false;
    if (splitHandle.hasPointerCapture(e.pointerId)) {
      splitHandle.releasePointerCapture(e.pointerId);
    }
  }

  function endLoupeDrag(e: PointerEvent): void {
    draggingLoupe = false;
    if (stage.hasPointerCapture(e.pointerId)) {
      stage.releasePointerCapture(e.pointerId);
    }
  }

  splitHandle.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    draggingSplit = true;
    splitHandle.setPointerCapture(e.pointerId);
  });

  splitHandle.addEventListener('pointermove', (e) => {
    if (!draggingSplit) return;
    updateFromPointer(e);
  });

  splitHandle.addEventListener('pointerup', endSplitDrag);
  splitHandle.addEventListener('pointercancel', endSplitDrag);

  splitHandle.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 0.1 : 0.03;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      splitRatio = Math.max(0.06, splitRatio - step);
      renderMainAndLoupe();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      splitRatio = Math.min(0.94, splitRatio + step);
      renderMainAndLoupe();
    }
  });

  stage.addEventListener('pointerdown', (e) => {
    if (e.target === splitHandle) return;
    draggingLoupe = true;
    stage.setPointerCapture(e.pointerId);
    updateFromPointer(e);
  });

  stage.addEventListener('pointermove', (e) => {
    if (draggingSplit) return;
    if (draggingLoupe || e.pointerType === 'mouse') {
      updateFromPointer(e);
    }
  });

  stage.addEventListener('pointerup', endLoupeDrag);
  stage.addEventListener('pointercancel', endLoupeDrag);

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => renderMainAndLoupe());
    ro.observe(stage);
  }

  recompute();

  return { setScene, refreshScene, setQuality };
}
