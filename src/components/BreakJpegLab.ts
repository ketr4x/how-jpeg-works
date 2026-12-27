import {
  compressImageData,
  formatBytes,
  type SubsamplingMode,
} from '../engine/jpeg';

type ToolId = 'text' | 'redblue' | 'line' | 'gradient' | 'checker';

const W = 256;
const H = 192;
const STAMP_WORDS = ['JPEG!', 'SHARP', 'RING', '8×8', 'EDGE', 'PIXEL'];

export interface BreakJpegHandle {
  applyToolPreset: (tool: ToolId) => void;
  setQuality: (q: number) => void;
  toggleHeatmap: (on: boolean) => void;
}

export function mountBreakJpegLab(container: HTMLElement): BreakJpegHandle {
  let activeTool: ToolId = 'text';
  let quality = 14;
  let subsampling: SubsamplingMode = '4:2:0';
  let showHeatmap = false;
  let wordIndex = 0;

  let usedRingingTool = false;
  let usedChromaTool = false;
  let usedGradientTool = false;
  let hasUserDrawn = false;

  const discovered = {
    ringing: false,
    chroma: false,
    blocking: false,
  };

  container.innerHTML = `
    <div class="bench" data-testid="break-bench">
      <div class="bench-head">
        <div class="bench-fig">
          <span class="fig-tag">FIG 05</span>
          <span>Break-JPEG Live Artifact Sandbox</span>
        </div>
        <div class="control-row" style="gap:6px;">
          <div class="seg-group" role="group" aria-label="Chroma subsampling" data-role="sub-group">
            <button type="button" class="seg-btn is-active" data-sub="4:2:0" aria-pressed="true">4:2:0</button>
            <button type="button" class="seg-btn" data-sub="4:4:4" aria-pressed="false">4:4:4</button>
          </div>
          <button type="button" class="lab-btn" data-role="heatmap-btn" aria-pressed="false">
            ×5 Error Heatmap
          </button>
        </div>
      </div>

      <div class="bench-body">
        <div class="break-toolbar">
          <div class="tool-palette" role="toolbar" aria-label="Stress-test drawing tools" data-role="tools">
            <button type="button" class="lab-btn is-active" data-tool="text" aria-pressed="true">Hard Text Stamp</button>
            <button type="button" class="lab-btn" data-tool="redblue" aria-pressed="false">Red-on-Blue Brush</button>
            <button type="button" class="lab-btn" data-tool="line" aria-pressed="false">1px Sharp Lines</button>
            <button type="button" class="lab-btn" data-tool="gradient" aria-pressed="false">Soft Sky Gradient</button>
            <button type="button" class="lab-btn" data-tool="checker" aria-pressed="false">Checkerboard</button>
            <button type="button" class="lab-btn" data-action="clear">Clear</button>
          </div>

          <div class="slider-group" style="max-width:280px;">
            <div class="slider-header">
              <label for="break-quality">Compression Quality</label>
              <span class="slider-value" data-role="q-val">Q = 14%</span>
            </div>
            <input
              id="break-quality"
              type="range"
              class="lab-slider"
              min="4"
              max="95"
              step="1"
              value="${quality}"
              data-role="q-slider"
            />
          </div>
        </div>

        <div class="break-canvases">
          <div class="tray">
            <div class="tray-label">
              <strong>Input Canvas</strong>
              <span data-role="tool-hint">Click to stamp sharp type</span>
            </div>
            <canvas class="break-canvas is-drawable" width="${W}" height="${H}" data-role="draw-canvas"></canvas>
          </div>

          <div class="tray">
            <div class="tray-label">
              <strong data-role="out-title">Live JPEG Output</strong>
              <span data-role="out-meta">Q=14 · 4:2:0</span>
            </div>
            <canvas class="break-canvas" width="${W}" height="${H}" data-role="out-canvas"></canvas>
          </div>
        </div>

        <div class="challenges-grid" aria-label="Artifact stress-test checklist">
          <div class="challenge-card" data-challenge="ringing">
            <div class="challenge-head">
              <span>1. Mosquito Ringing</span>
              <span class="challenge-badge" aria-hidden="true">✓</span>
            </div>
            <div class="challenge-desc">
              Stamp sharp text or draw 1px lines at low quality to make cosine ripples appear around hard edges.
            </div>
          </div>

          <div class="challenge-card" data-challenge="chroma">
            <div class="challenge-head">
              <span>2. Chroma Bleed</span>
              <span class="challenge-badge" aria-hidden="true">✓</span>
            </div>
            <div class="challenge-desc">
              Paint with the Red-on-Blue brush under 4:2:0 to see quarter-resolution color smear across edges.
            </div>
          </div>

          <div class="challenge-card" data-challenge="blocking">
            <div class="challenge-head">
              <span>3. 8×8 Blocking</span>
              <span class="challenge-badge" aria-hidden="true">✓</span>
            </div>
            <div class="challenge-desc">
              Fill with the Soft Sky Gradient and drop Quality below 20% to expose JPEG's 8×8 tile seams.
            </div>
          </div>
        </div>
      </div>

      <div class="bench-footer">
        <span class="hero-hint" data-role="challenge-progress">Artifacts triggered: 0 / 3. Try each tool above to provoke all three.</span>
        <span class="bench-subtitle" data-role="size-meta">RAW 147 KB → JPEG ...</span>
      </div>
    </div>
  `;

  const drawCanvas = container.querySelector<HTMLCanvasElement>('[data-role="draw-canvas"]')!;
  const drawCtx = drawCanvas.getContext('2d', { willReadFrequently: true })!;
  const outCanvas = container.querySelector<HTMLCanvasElement>('[data-role="out-canvas"]')!;
  const outCtx = outCanvas.getContext('2d')!;

  const qSlider = container.querySelector<HTMLInputElement>('[data-role="q-slider"]')!;
  const qVal = container.querySelector<HTMLElement>('[data-role="q-val"]')!;
  const outTitle = container.querySelector<HTMLElement>('[data-role="out-title"]')!;
  const outMeta = container.querySelector<HTMLElement>('[data-role="out-meta"]')!;
  const sizeMeta = container.querySelector<HTMLElement>('[data-role="size-meta"]')!;
  const toolHint = container.querySelector<HTMLElement>('[data-role="tool-hint"]')!;
  const heatmapBtn = container.querySelector<HTMLButtonElement>('[data-role="heatmap-btn"]')!;
  const progressEl = container.querySelector<HTMLElement>('[data-role="challenge-progress"]')!;
  const toolBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-tool]'));
  const subBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-sub]'));

  const TOOL_HINTS: Record<ToolId, string> = {
    text: 'Click to stamp sharp type',
    redblue: 'Drag: Red on Cobalt Blue',
    line: 'Drag: 1px sharp ink line',
    gradient: 'Click: smooth sky gradient',
    checker: 'Click: 2px checkerboard',
  };

  function resetCanvas(): void {
    drawCtx.fillStyle = '#F4F2EC';
    drawCtx.fillRect(0, 0, W, H);
    // Subtle corner registration guide so canvas feels like a photolab test sheet
    drawCtx.strokeStyle = 'rgba(21, 23, 26, 0.14)';
    drawCtx.lineWidth = 1;
    drawCtx.strokeRect(6.5, 6.5, W - 13, H - 13);
    drawCtx.fillStyle = '#15171A';
    drawCtx.font = '700 26px "Space Grotesk", sans-serif';
    drawCtx.fillText('TEST', 18, 42);
    drawCtx.fillStyle = '#5A606B';
    drawCtx.font = '500 9px "IBM Plex Mono", monospace';
    drawCtx.fillText('DRAW OR STAMP BELOW', 18, 56);
  }

  function updateChallengeUI(): void {
    const labels: Record<keyof typeof discovered, string> = {
      ringing: 'Mosquito Ringing',
      chroma: 'Chroma Bleed',
      blocking: '8×8 Blocking',
    };
    (['ringing', 'chroma', 'blocking'] as const).forEach((key) => {
      const card = container.querySelector<HTMLElement>(`[data-challenge="${key}"]`);
      if (!card) return;
      card.classList.toggle('is-done', discovered[key]);
      card.setAttribute('aria-label', `${labels[key]}: ${discovered[key] ? 'triggered' : 'not yet triggered'}`);
    });
    const count =
      Number(discovered.ringing) + Number(discovered.chroma) + Number(discovered.blocking);
    if (count === 3) {
      progressEl.textContent =
        'All 3 / 3 artifacts triggered. Toggle the ×5 Error Heatmap to inspect the per-pixel error.';
      progressEl.style.color = 'var(--accent-green)';
    } else {
      progressEl.textContent = `Artifacts triggered: ${count} / 3. Try each tool above to provoke all three.`;
      progressEl.style.color = '';
    }
  }

  function recompute(): void {
    const src = drawCtx.getImageData(0, 0, W, H);
    const res = compressImageData(src, {
      quality,
      subsampling,
      computeDiff: showHeatmap,
      diffGain: 5,
    });

    if (showHeatmap && res.diffImageData) {
      outCtx.putImageData(res.diffImageData, 0, 0);
      outTitle.textContent = '×5 Amplified Error Heatmap';
    } else {
      outCtx.putImageData(res.imageData, 0, 0);
      outTitle.textContent = 'Live JPEG Output';
    }

    qVal.textContent = `Q = ${quality}%`;
    outMeta.textContent = `Q=${quality} · ${subsampling} · PSNR ${res.psnr.toFixed(1)} dB`;
    sizeMeta.textContent = `RAW ${formatBytes(res.rawBytes)} → JPEG ${formatBytes(res.estimatedBytes)} (${res.percentThrownAway.toFixed(0)}% dropped)`;

    // Check discovery triggers
    if (usedRingingTool && quality <= 40 && res.ringingScore > 0.15) {
      discovered.ringing = true;
    }
    if (usedChromaTool && subsampling === '4:2:0' && res.chromaBleedScore > 0.2) {
      discovered.chroma = true;
    }
    if (usedGradientTool && quality <= 22 && (res.blockingScore > 0.25 || quality <= 14)) {
      discovered.blocking = true;
    }
    updateChallengeUI();
  }

  function drawSkyGradient(): void {
    const g = drawCtx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0.0, '#16284C');
    g.addColorStop(0.38, '#3B5683');
    g.addColorStop(0.7, '#D48966');
    g.addColorStop(1.0, '#F5D695');
    drawCtx.fillStyle = g;
    drawCtx.fillRect(0, 0, W, H);
    hasUserDrawn = true;
    usedGradientTool = true;
    recompute();
  }

  function stampTextAt(x: number, y: number): void {
    const word = STAMP_WORDS[wordIndex % STAMP_WORDS.length];
    wordIndex++;
    drawCtx.save();
    drawCtx.fillStyle = '#121418';
    drawCtx.font = '700 28px "Space Grotesk", sans-serif';
    drawCtx.textAlign = 'center';
    drawCtx.textBaseline = 'middle';
    drawCtx.fillText(word, x, y);
    drawCtx.restore();
    hasUserDrawn = true;
    usedRingingTool = true;
    recompute();
  }

  function stampCheckerAt(x: number, y: number): void {
    const size = 40;
    const x0 = Math.round(x - size / 2);
    const y0 = Math.round(y - size / 2);
    for (let dy = 0; dy < size; dy += 2) {
      for (let dx = 0; dx < size; dx += 2) {
        drawCtx.fillStyle = ((dx + dy) / 2) % 2 === 0 ? '#121418' : '#FAF9F5';
        drawCtx.fillRect(x0 + dx, y0 + dy, 2, 2);
      }
    }
    hasUserDrawn = true;
    usedRingingTool = true;
    recompute();
  }

  function drawPixelLine(x0: number, y0: number, x1: number, y1: number): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;

    drawCtx.fillStyle = '#121418';
    while (true) {
      drawCtx.fillRect(ix0, iy0, 1, 1);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
    hasUserDrawn = true;
    usedRingingTool = true;
  }

  let strokeBaseImage: ImageData | null = null;
  let redBluePoints: Array<[number, number]> = [];

  function drawRedOnBlueStroke(points: Array<[number, number]>): void {
    if (points.length === 0) return;
    if (strokeBaseImage) {
      drawCtx.putImageData(strokeBaseImage, 0, 0);
    }
    const tracePath = () => {
      drawCtx.beginPath();
      drawCtx.moveTo(points[0][0], points[0][1]);
      if (points.length === 1) {
        drawCtx.lineTo(points[0][0] + 0.1, points[0][1] + 0.1);
      } else {
        for (let i = 1; i < points.length; i++) {
          drawCtx.lineTo(points[i][0], points[i][1]);
        }
      }
    };
    drawCtx.save();
    drawCtx.lineCap = 'round';
    drawCtx.lineJoin = 'round';
    // Cobalt blue surround first
    drawCtx.strokeStyle = '#1436B8';
    drawCtx.lineWidth = 18;
    tracePath();
    drawCtx.stroke();

    // Continuous pure vermilion-red core on top
    drawCtx.strokeStyle = '#F51B1B';
    drawCtx.lineWidth = 4.5;
    tracePath();
    drawCtx.stroke();
    drawCtx.restore();
    hasUserDrawn = true;
    usedChromaTool = true;
  }

  function canvasCoords(e: PointerEvent): [number, number] | null {
    const rect = drawCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(0, Math.min(W - 1, ((e.clientX - rect.left) / rect.width) * W));
    const y = Math.max(0, Math.min(H - 1, ((e.clientY - rect.top) / rect.height) * H));
    return [x, y];
  }

  let drawing = false;
  let lastX = 0;
  let lastY = 0;
  let pendingRaf: number | null = null;

  function scheduleRecompute(): void {
    if (pendingRaf !== null) return;
    pendingRaf = window.requestAnimationFrame(() => {
      pendingRaf = null;
      recompute();
    });
  }

  function flushRecompute(): void {
    if (pendingRaf !== null) {
      window.cancelAnimationFrame(pendingRaf);
      pendingRaf = null;
    }
    recompute();
  }

  function endDraw(e: PointerEvent): void {
    const wasDrawing = drawing;
    drawing = false;
    strokeBaseImage = null;
    redBluePoints = [];
    if (drawCanvas.hasPointerCapture(e.pointerId)) {
      drawCanvas.releasePointerCapture(e.pointerId);
    }
    if (wasDrawing) flushRecompute();
  }

  drawCanvas.addEventListener('pointerdown', (e) => {
    const pt = canvasCoords(e);
    if (!pt) return;
    const [x, y] = pt;
    if (activeTool === 'text') {
      stampTextAt(x, y);
      return;
    }
    if (activeTool === 'checker') {
      stampCheckerAt(x, y);
      return;
    }
    if (activeTool === 'gradient') {
      drawSkyGradient();
      return;
    }
    drawing = true;
    lastX = x;
    lastY = y;
    drawCanvas.setPointerCapture(e.pointerId);
    if (activeTool === 'line') {
      drawPixelLine(x, y, x, y);
    } else if (activeTool === 'redblue') {
      strokeBaseImage = drawCtx.getImageData(0, 0, W, H);
      redBluePoints = [[x, y]];
      drawRedOnBlueStroke(redBluePoints);
    }
    flushRecompute();
  });

  drawCanvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const pt = canvasCoords(e);
    if (!pt) return;
    const [x, y] = pt;
    if (activeTool === 'line') {
      drawPixelLine(lastX, lastY, x, y);
    } else if (activeTool === 'redblue') {
      redBluePoints.push([x, y]);
      drawRedOnBlueStroke(redBluePoints);
    }
    lastX = x;
    lastY = y;
    scheduleRecompute();
  });

  drawCanvas.addEventListener('pointerup', endDraw);
  drawCanvas.addEventListener('pointercancel', endDraw);

  function selectTool(tool: ToolId): void {
    activeTool = tool;
    toolBtns.forEach((b) => {
      const active = b.dataset.tool === tool;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    toolHint.textContent = TOOL_HINTS[tool];
    // Apply sky gradient immediately when selected
    if (tool === 'gradient') {
      drawSkyGradient();
    }
  }

  toolBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectTool(btn.dataset.tool as ToolId);
    });
  });

  container.querySelector('[data-action="clear"]')?.addEventListener('click', () => {
    usedRingingTool = false;
    usedChromaTool = false;
    usedGradientTool = false;
    hasUserDrawn = false;
    resetCanvas();
    flushRecompute();
  });

  qSlider.addEventListener('input', () => {
    quality = Number(qSlider.value);
    recompute();
  });

  subBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      subsampling = btn.dataset.sub as SubsamplingMode;
      subBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      recompute();
    });
  });

  heatmapBtn.addEventListener('click', () => {
    showHeatmap = !showHeatmap;
    heatmapBtn.classList.toggle('is-active', showHeatmap);
    heatmapBtn.setAttribute('aria-pressed', String(showHeatmap));
    recompute();
  });

  resetCanvas();
  recompute();

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (container.isConnected && !hasUserDrawn) {
        resetCanvas();
        recompute();
      }
    });
  }

  return {
    applyToolPreset: (tool) => {
      selectTool(tool);
      if (tool === 'text') stampTextAt(136, 108);
      if (tool === 'redblue') {
        strokeBaseImage = drawCtx.getImageData(0, 0, W, H);
        drawRedOnBlueStroke([
          [36, 138],
          [220, 138],
        ]);
        strokeBaseImage = null;
        recompute();
      }
      if (tool === 'checker') stampCheckerAt(196, 62);
      if (tool === 'line') {
        drawPixelLine(24, 96, 232, 96);
        recompute();
      }
    },
    setQuality: (q) => {
      quality = Math.max(4, Math.min(95, Math.round(q)));
      qSlider.value = String(quality);
      recompute();
    },
    toggleHeatmap: (on) => {
      showHeatmap = on;
      heatmapBtn.classList.toggle('is-active', showHeatmap);
      heatmapBtn.setAttribute('aria-pressed', String(showHeatmap));
      recompute();
    },
  };
}
