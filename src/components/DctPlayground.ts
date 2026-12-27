import {
  clampByte,
  extractLumaBlock,
  forwardDCT8x8,
  getBasisPattern,
  inverseDCT8x8,
  ZIGZAG_FLAT,
} from '../engine/jpeg';
import {
  getSceneImageData,
  getSceneMeta,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  type SceneId,
} from '../scenes/procedural';

export interface DctPlaygroundHandle {
  setScene: (id: SceneId) => void;
  refreshScene: () => void;
  getBlock: () => Float32Array;
  getLabel: () => string;
  setKeepK: (k: number) => void;
}

const SHADES = [248, 196, 128, 64, 14];

export function mountDctPlayground(
  container: HTMLElement,
  initialScene: SceneId,
  onBlockChange?: (block: Float32Array, label: string) => void
): DctPlaygroundHandle {
  let sceneId: SceneId = initialScene;
  let srcData = getSceneImageData(sceneId);
  const initMeta = getSceneMeta(sceneId);
  let blockX = initMeta.defaultBlockX;
  let blockY = initMeta.defaultBlockY;
  let blockLabel = `${initMeta.shortName} · Block (${blockX / 8}, ${blockY / 8})`;

  // Current 8x8 luma pixels [0..255]
  let pixels = extractLumaBlock(srcData, blockX, blockY);
  let activeMask = new Uint8Array(64);
  let keepK = 10;
  let customMask = false;
  let orderMode: 'zigzag' | 'energy' = 'zigzag';
  let paintShade = SHADES[0];
  let customBlock = false;
  let inspectedIdx = 1; // (row 0, col 1) horizontal gradient wave

  // Precompute all 64 basis patterns
  const basisPatterns: Float32Array[] = [];
  for (let v = 0; v < 8; v++) {
    for (let u = 0; u < 8; u++) {
      basisPatterns.push(getBasisPattern(v, u));
    }
  }

  let dctCoeffs: Float32Array = new Float32Array(64);
  const reconPixels = new Float32Array(64);

  // Offscreen scene canvas for fast picker redraw
  const sceneCanvas = document.createElement('canvas');
  sceneCanvas.width = SCENE_WIDTH;
  sceneCanvas.height = SCENE_HEIGHT;
  const sceneCtx = sceneCanvas.getContext('2d')!;
  sceneCtx.putImageData(srcData, 0, 0);

  container.innerHTML = `
    <div class="bench" data-testid="dct-bench">
      <div class="bench-head">
        <div class="bench-fig">
          <span class="fig-tag">FIG 02</span>
          <span>64-Tile 2D Discrete Cosine Transform Builder</span>
        </div>
        <div class="seg-group" role="group" aria-label="Frequency ordering mode" data-role="order-mode">
          <button type="button" class="seg-btn is-active" data-order="zigzag" aria-pressed="true">Low→High (Zig-Zag)</button>
          <button type="button" class="seg-btn" data-order="energy" aria-pressed="false">Strongest First</button>
        </div>
      </div>

      <div class="bench-body">
        <div class="dct-layout">
          <div class="dct-sidebar">
            <div class="tray">
              <div class="tray-label">
                <strong>1. Pick 8×8 Block</strong>
                <span data-role="blk-coord">(${blockX / 8}, ${blockY / 8})</span>
              </div>
              <div class="block-picker-wrap" data-role="picker-wrap">
                <canvas class="block-picker-canvas" width="${SCENE_WIDTH}" height="${SCENE_HEIGHT}" data-role="picker-canvas"></canvas>
              </div>
            </div>

            <div class="tray">
              <div class="tray-label">
                <strong>2. Paint or Inspect</strong>
                <span data-role="fidelity-badge">98% match</span>
              </div>
              <div class="painter-tray-body">
                <div class="painter-grid-row">
                  <div class="patch-box">
                    <div class="patch-caption"><span>Input (Paint)</span><span>8×8</span></div>
                    <canvas class="patch-canvas is-paintable" width="128" height="128" data-role="input-patch"></canvas>
                  </div>
                  <div class="patch-box">
                    <div class="patch-caption"><span>Rebuilt</span><span data-role="k-mini">10/64</span></div>
                    <canvas class="patch-canvas" width="128" height="128" data-role="recon-patch"></canvas>
                  </div>
                </div>

                <div class="shade-palette" role="group" aria-label="Paint luminance shade">
                  <span class="mono" style="font-size:10px; color:var(--ink-on-dark-muted); margin-right:2px;">INK:</span>
                  ${SHADES.map(
                    (s, i) =>
                      `<button type="button" class="shade-swatch${i === 0 ? ' is-active' : ''}" data-shade="${s}" style="background:rgb(${s},${s},${s})" title="Paint brightness ${s}" aria-label="Paint brightness ${s}" aria-pressed="${i === 0}"></button>`
                  ).join('')}
                </div>

                <div class="preset-chips" aria-label="Synthetic 8x8 block presets">
                  <button type="button" class="chip-btn" data-preset="edge">Sharp Edge</button>
                  <button type="button" class="chip-btn" data-preset="diag">Diagonal</button>
                  <button type="button" class="chip-btn" data-preset="grad">Gradient</button>
                  <button type="button" class="chip-btn" data-preset="check">Checker</button>
                  <button type="button" class="chip-btn" data-preset="circle">Dot</button>
                </div>
              </div>
            </div>
          </div>

          <div class="dct-main">
            <div class="tray">
              <div class="tray-label">
                <strong>3. All 64 Cosine Patterns (Click or Drag to Toggle)</strong>
                <span data-role="active-count">10 / 64 active</span>
              </div>
              <div class="dct-basis-grid" data-role="basis-grid" role="grid" aria-label="64 DCT basis patterns"></div>
            </div>

            <div class="control-row">
              <div class="slider-group">
                <div class="slider-header">
                  <label for="dct-keep-k">Keep Top K Frequencies</label>
                  <span class="slider-value" data-role="k-val">10 / 64 waves</span>
                </div>
                <input
                  id="dct-keep-k"
                  type="range"
                  class="lab-slider"
                  min="1"
                  max="64"
                  step="1"
                  value="${keepK}"
                  data-role="k-slider"
                />
              </div>

              <div class="control-row" style="gap:6px;">
                <button type="button" class="lab-btn" data-action="dc-only">DC Only (1)</button>
                <button type="button" class="lab-btn" data-action="top-8">Top 8</button>
                <button type="button" class="lab-btn" data-action="all-64">All 64</button>
              </div>
            </div>

            <div class="dct-inspector" data-role="inspector">
              <div class="dct-inspector-wave">
                <canvas width="48" height="48" data-role="inspect-canvas"></canvas>
                <div>
                  <div style="font-weight:600; color:var(--ink-primary);" data-role="inspect-title">Wave (u=1, v=0) · Low Horizontal Frequency</div>
                  <div style="color:var(--ink-muted); font-size:11px;" data-role="inspect-formula">cos(π(2x+1)·1/16) · cos(0)</div>
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-weight:600; color:var(--accent-vermilion);" data-role="inspect-weight">Weight: 0.0</div>
                <div style="color:var(--ink-muted); font-size:11px;" data-role="inspect-status">ACTIVE · Contributing to patch</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="bench-footer">
        <span class="hero-hint">Paint directly on the 8×8 Input patch, or click and drag across tiles to toggle individual frequencies.</span>
        <span class="bench-subtitle">ORTHONORMAL 2D DCT-II · LEVEL SHIFT −128</span>
      </div>
    </div>
  `;

  const pickerCanvas = container.querySelector<HTMLCanvasElement>('[data-role="picker-canvas"]')!;
  const pickerCtx = pickerCanvas.getContext('2d')!;
  const inputCanvas = container.querySelector<HTMLCanvasElement>('[data-role="input-patch"]')!;
  const inputCtx = inputCanvas.getContext('2d')!;
  const reconCanvas = container.querySelector<HTMLCanvasElement>('[data-role="recon-patch"]')!;
  const reconCtx = reconCanvas.getContext('2d')!;
  const inspectCanvas = container.querySelector<HTMLCanvasElement>('[data-role="inspect-canvas"]')!;
  const inspectCtx = inspectCanvas.getContext('2d')!;

  const basisGrid = container.querySelector<HTMLElement>('[data-role="basis-grid"]')!;
  const kSlider = container.querySelector<HTMLInputElement>('[data-role="k-slider"]')!;
  const kVal = container.querySelector<HTMLElement>('[data-role="k-val"]')!;
  const kMini = container.querySelector<HTMLElement>('[data-role="k-mini"]')!;
  const activeCountEl = container.querySelector<HTMLElement>('[data-role="active-count"]')!;
  const fidelityBadge = container.querySelector<HTMLElement>('[data-role="fidelity-badge"]')!;
  const blkCoord = container.querySelector<HTMLElement>('[data-role="blk-coord"]')!;

  const inspectTitle = container.querySelector<HTMLElement>('[data-role="inspect-title"]')!;
  const inspectFormula = container.querySelector<HTMLElement>('[data-role="inspect-formula"]')!;
  const inspectWeight = container.querySelector<HTMLElement>('[data-role="inspect-weight"]')!;
  const inspectStatus = container.querySelector<HTMLElement>('[data-role="inspect-status"]')!;
  const orderBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-order]'));
  const shadeBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-shade]'));

  // Build 64 basis tile DOM nodes once
  const tileEls: HTMLElement[] = [];
  const barFills: HTMLElement[] = [];

  function drawPatternToCanvas(ctx: CanvasRenderingContext2D, pat: Float32Array): void {
    const w = ctx.canvas.width;
    const cell = w / 8;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const g = Math.round(((pat[y * 8 + x] + 1) * 0.5) * 235 + 10);
        ctx.fillStyle = `rgb(${g},${g},${g})`;
        ctx.fillRect(x * cell, y * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
  }

  for (let i = 0; i < 64; i++) {
    const v = Math.floor(i / 8);
    const u = i % 8;
    const tile = document.createElement('div');
    tile.className = 'basis-tile';
    tile.dataset.idx = String(i);
    tile.setAttribute('role', 'gridcell');
    tile.setAttribute('tabindex', i === inspectedIdx ? '0' : '-1');
    tile.setAttribute('aria-label', `Basis wave u=${u}, v=${v}`);
    tile.setAttribute('title', `Basis (u=${u}, v=${v})`);

    tile.addEventListener('focus', () => {
      inspectedIdx = i;
      updateInspector();
    });
    tile.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activeMask[i] = activeMask[i] === 1 ? 0 : 1;
        customMask = true;
        inspectedIdx = i;
        renderReconstruction();
        return;
      }
      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') nextIdx = v * 8 + ((u + 1) % 8);
      else if (e.key === 'ArrowLeft') nextIdx = v * 8 + ((u + 7) % 8);
      else if (e.key === 'ArrowDown') nextIdx = ((v + 1) % 8) * 8 + u;
      else if (e.key === 'ArrowUp') nextIdx = ((v + 7) % 8) * 8 + u;
      if (nextIdx !== null) {
        e.preventDefault();
        inspectedIdx = nextIdx;
        updateInspector();
        tileEls[nextIdx].focus();
      }
    });

    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    drawPatternToCanvas(c.getContext('2d')!, basisPatterns[i]);

    const barTrack = document.createElement('div');
    barTrack.className = 'basis-bar-track';
    const barFill = document.createElement('div');
    barFill.className = 'basis-bar-fill is-pos';
    barTrack.appendChild(barFill);

    tile.appendChild(c);
    tile.appendChild(barTrack);
    basisGrid.appendChild(tile);

    tileEls.push(tile);
    barFills.push(barFill);
  }

  function applyKeepKMask(): void {
    activeMask.fill(0);
    if (orderMode === 'zigzag') {
      for (let z = 0; z < keepK; z++) {
        activeMask[ZIGZAG_FLAT[z]] = 1;
      }
    } else {
      // Rank all 64 indices by |dctCoeffs[i]| descending (DC always prioritized if tied)
      const indices = Array.from({ length: 64 }, (_, i) => i);
      indices.sort((a, b) => Math.abs(dctCoeffs[b]) - Math.abs(dctCoeffs[a]));
      for (let k = 0; k < keepK; k++) {
        activeMask[indices[k]] = 1;
      }
    }
  }

  function drawPatch(ctx: CanvasRenderingContext2D, arr: Float32Array, drawGrid: boolean): void {
    const w = ctx.canvas.width;
    const cell = w / 8;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const v = clampByte(arr[y * 8 + x]);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x * cell, y * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
    if (drawGrid) {
      ctx.strokeStyle = 'rgba(224, 70, 43, 0.22)';
      ctx.lineWidth = 1;
      for (let k = 1; k < 8; k++) {
        const p = Math.round(k * cell) + 0.5;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, w);
        ctx.moveTo(0, p);
        ctx.lineTo(w, p);
        ctx.stroke();
      }
    }
  }

  function renderPicker(): void {
    pickerCtx.drawImage(sceneCanvas, 0, 0);
    // Dim subtle vignette around selected 8x8 block
    pickerCtx.strokeStyle = '#FFFFFF';
    pickerCtx.lineWidth = 2.5;
    pickerCtx.strokeRect(blockX - 1, blockY - 1, 10, 10);
    pickerCtx.strokeStyle = '#E0462B';
    pickerCtx.lineWidth = 1.5;
    pickerCtx.strokeRect(blockX - 0.5, blockY - 0.5, 9, 9);
    blkCoord.textContent = `(${blockX / 8}, ${blockY / 8})`;
  }

  function updateInspector(): void {
    const v = Math.floor(inspectedIdx / 8);
    const u = inspectedIdx % 8;
    drawPatternToCanvas(inspectCtx, basisPatterns[inspectedIdx]);

    const freqDesc =
      u === 0 && v === 0
        ? 'DC · Average Brightness'
        : u + v <= 3
        ? 'Low Frequency · Broad Shading'
        : u + v <= 7
        ? 'Mid Frequency · Edges & Contours'
        : 'High Frequency · Fine Texture';

    inspectTitle.textContent = `Wave (u=${u}, v=${v}) · ${freqDesc}`;
    inspectFormula.textContent = `cos(π(2x+1)·${u}/16) × cos(π(2y+1)·${v}/16)`;

    const rawW = dctCoeffs[inspectedIdx];
    const w = Math.abs(rawW) < 0.05 ? 0 : rawW;
    const sign = w > 0 ? '+' : '';
    inspectWeight.textContent = `Weight: ${sign}${w.toFixed(1)}`;
    inspectWeight.style.color =
      w === 0
        ? 'var(--ink-muted)'
        : w > 0
        ? 'var(--accent-vermilion)'
        : 'var(--accent-cb)';
    inspectStatus.textContent = activeMask[inspectedIdx]
      ? 'ACTIVE · Included in reconstruction'
      : 'DISABLED · Dropped from sum';

    tileEls.forEach((el, idx) => {
      const selected = idx === inspectedIdx;
      el.classList.toggle('is-selected', selected);
      el.setAttribute('tabindex', selected ? '0' : '-1');
    });
  }

  function recomputeFromPixels(resetMask: boolean): void {
    const shifted = new Float32Array(64);
    for (let i = 0; i < 64; i++) shifted[i] = pixels[i] - 128;
    dctCoeffs = forwardDCT8x8(shifted);

    if (resetMask || (orderMode === 'energy' && !customMask)) {
      applyKeepKMask();
    }
    renderReconstruction();
    onBlockChange?.(new Float32Array(pixels), blockLabel);
  }

  function renderReconstruction(): void {
    const filtered = new Float32Array(64);
    let activeCount = 0;
    let maxMag = 1;
    for (let i = 0; i < 64; i++) {
      // Scale bar relative to strongest AC (or DC/3) so bars are expressive across all tiles
      const mag = i === 0 ? Math.abs(dctCoeffs[i]) * 0.35 : Math.abs(dctCoeffs[i]);
      if (mag > maxMag) maxMag = mag;
    }

    for (let i = 0; i < 64; i++) {
      const on = activeMask[i] === 1;
      if (on) {
        filtered[i] = dctCoeffs[i];
        activeCount++;
      }
      tileEls[i].classList.toggle('is-off', !on);
      tileEls[i].setAttribute('aria-pressed', String(on));

      const c = dctCoeffs[i];
      const mag = i === 0 ? Math.abs(c) * 0.35 : Math.abs(c);
      const pct = Math.abs(c) < 0.05 ? 0 : Math.min(100, Math.max(3, (mag / maxMag) * 100));
      barFills[i].style.width = `${pct.toFixed(1)}%`;
      barFills[i].className = `basis-bar-fill ${c >= 0 ? 'is-pos' : 'is-neg'}`;
    }

    const idct = inverseDCT8x8(filtered);
    let sse = 0;
    for (let i = 0; i < 64; i++) {
      const val = clampByte(idct[i] + 128);
      reconPixels[i] = val;
      const d = pixels[i] - val;
      sse += d * d;
    }
    const rmse = Math.sqrt(sse / 64);
    const matchPct = Math.max(0, Math.min(100, (1 - rmse / 128) * 100));

    drawPatch(inputCtx, pixels, true);
    drawPatch(reconCtx, reconPixels, false);

    if (customMask) {
      keepK = Math.max(1, activeCount);
      kSlider.value = String(keepK);
    }

    kVal.textContent = `${activeCount} / 64 waves`;
    kMini.textContent = `${activeCount}/64`;
    activeCountEl.textContent = `${activeCount} / 64 active`;
    fidelityBadge.textContent = `${matchPct.toFixed(0)}% match`;

    updateInspector();
  }

  // Interactions

  // 1. Block picker click/drag on scene
  let pickingBlock = false;
  function pickAtEvent(e: PointerEvent): void {
    const rect = pickerCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(0.999, (e.clientY - rect.top) / rect.height));
    blockX = Math.max(0, Math.min(SCENE_WIDTH - 8, Math.floor((nx * SCENE_WIDTH) / 8) * 8));
    blockY = Math.max(0, Math.min(SCENE_HEIGHT - 8, Math.floor((ny * SCENE_HEIGHT) / 8) * 8));
    const meta = getSceneMeta(sceneId);
    blockLabel = `${meta.shortName} · Block (${blockX / 8}, ${blockY / 8})`;
    customBlock = false;
    pixels = extractLumaBlock(srcData, blockX, blockY);
    renderPicker();
    recomputeFromPixels(false);
  }

  function endPickerDrag(e: PointerEvent): void {
    pickingBlock = false;
    if (pickerCanvas.hasPointerCapture(e.pointerId)) {
      pickerCanvas.releasePointerCapture(e.pointerId);
    }
  }

  pickerCanvas.addEventListener('pointerdown', (e) => {
    pickingBlock = true;
    pickerCanvas.setPointerCapture(e.pointerId);
    pickAtEvent(e);
  });
  pickerCanvas.addEventListener('pointermove', (e) => {
    if (pickingBlock) pickAtEvent(e);
  });
  pickerCanvas.addEventListener('pointerup', endPickerDrag);
  pickerCanvas.addEventListener('pointercancel', endPickerDrag);

  // 2. Paint directly on 8x8 input patch
  let paintingPatch = false;
  function paintAtEvent(e: PointerEvent): void {
    const rect = inputCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = Math.max(0, Math.min(7, Math.floor(((e.clientX - rect.left) / rect.width) * 8)));
    const py = Math.max(0, Math.min(7, Math.floor(((e.clientY - rect.top) / rect.height) * 8)));
    pixels[py * 8 + px] = paintShade;
    customBlock = true;
    blockLabel = 'Custom Painted 8×8 Patch';
    recomputeFromPixels(false);
  }

  function endPaintDrag(e: PointerEvent): void {
    paintingPatch = false;
    if (inputCanvas.hasPointerCapture(e.pointerId)) {
      inputCanvas.releasePointerCapture(e.pointerId);
    }
  }

  inputCanvas.addEventListener('pointerdown', (e) => {
    paintingPatch = true;
    inputCanvas.setPointerCapture(e.pointerId);
    paintAtEvent(e);
  });
  inputCanvas.addEventListener('pointermove', (e) => {
    if (paintingPatch) paintAtEvent(e);
  });
  inputCanvas.addEventListener('pointerup', endPaintDrag);
  inputCanvas.addEventListener('pointercancel', endPaintDrag);

  shadeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      paintShade = Number(btn.dataset.shade);
      shadeBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    });
  });

  // 3. Synthetic presets
  container.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.preset;
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          let val = 128;
          if (p === 'edge') val = x < 4 ? 28 : 236;
          else if (p === 'diag') val = x + y < 7 ? 24 : 240;
          else if (p === 'grad') val = Math.round(((x + y) / 14) * 230 + 14);
          else if (p === 'check') val = (x + y) % 2 === 0 ? 240 : 20;
          else if (p === 'circle') {
            const d = Math.hypot(x - 3.5, y - 3.5);
            val = d < 2.6 ? 244 : 26;
          }
          pixels[y * 8 + x] = val;
        }
      }
      customBlock = true;
      blockLabel = `Preset: ${btn.textContent}`;
      recomputeFromPixels(false);
    });
  });

  // 4. Click/drag on the 64 DCT basis tiles
  let dragToggleTarget: number | null = null;

  function tileIdxFromPoint(clientX: number, clientY: number): number | null {
    const el = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('.basis-tile');
    if (!el || !basisGrid.contains(el)) return null;
    return Number(el.dataset.idx);
  }

  function endBasisDrag(e: PointerEvent): void {
    dragToggleTarget = null;
    if (basisGrid.hasPointerCapture(e.pointerId)) {
      basisGrid.releasePointerCapture(e.pointerId);
    }
  }

  basisGrid.addEventListener('pointerdown', (e) => {
    const idx = tileIdxFromPoint(e.clientX, e.clientY);
    if (idx === null) return;
    basisGrid.setPointerCapture(e.pointerId);
    dragToggleTarget = activeMask[idx] === 1 ? 0 : 1;
    activeMask[idx] = dragToggleTarget;
    customMask = true;
    inspectedIdx = idx;
    renderReconstruction();
  });

  basisGrid.addEventListener('pointermove', (e) => {
    const idx = tileIdxFromPoint(e.clientX, e.clientY);
    if (idx === null) return;
    if (dragToggleTarget !== null) {
      if (activeMask[idx] !== dragToggleTarget) {
        activeMask[idx] = dragToggleTarget;
        customMask = true;
        inspectedIdx = idx;
        renderReconstruction();
      }
    } else if (inspectedIdx !== idx) {
      inspectedIdx = idx;
      updateInspector();
    }
  });

  basisGrid.addEventListener('pointerup', endBasisDrag);
  basisGrid.addEventListener('pointercancel', endBasisDrag);

  // 5. Keep Top K slider & buttons
  function setKeepK(k: number): void {
    keepK = Math.max(1, Math.min(64, Math.round(k)));
    customMask = false;
    kSlider.value = String(keepK);
    applyKeepKMask();
    renderReconstruction();
  }

  kSlider.addEventListener('input', () => {
    setKeepK(Number(kSlider.value));
  });

  orderBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      orderMode = btn.dataset.order as 'zigzag' | 'energy';
      customMask = false;
      orderBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      applyKeepKMask();
      renderReconstruction();
    });
  });

  container.querySelector('[data-action="dc-only"]')?.addEventListener('click', () => setKeepK(1));
  container.querySelector('[data-action="top-8"]')?.addEventListener('click', () => setKeepK(8));
  container.querySelector('[data-action="all-64"]')?.addEventListener('click', () => setKeepK(64));

  function setScene(id: SceneId): void {
    sceneId = id;
    srcData = getSceneImageData(sceneId);
    sceneCtx.putImageData(srcData, 0, 0);
    const meta = getSceneMeta(sceneId);
    blockX = meta.defaultBlockX;
    blockY = meta.defaultBlockY;
    blockLabel = `${meta.shortName} · Block (${blockX / 8}, ${blockY / 8})`;
    customBlock = false;
    pixels = extractLumaBlock(srcData, blockX, blockY);
    customMask = false;
    renderPicker();
    recomputeFromPixels(true);
  }

  function refreshScene(): void {
    srcData = getSceneImageData(sceneId);
    sceneCtx.putImageData(srcData, 0, 0);
    renderPicker();
    if (!customBlock) {
      pixels = extractLumaBlock(srcData, blockX, blockY);
      recomputeFromPixels(false);
    }
  }

  renderPicker();
  recomputeFromPixels(true);

  return {
    setScene,
    refreshScene,
    getBlock: () => new Float32Array(pixels),
    getLabel: () => blockLabel,
    setKeepK,
  };
}
