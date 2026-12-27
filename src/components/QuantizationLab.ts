import {
  clampByte,
  forwardDCT8x8,
  inverseDCT8x8,
  scaleQuantMatrix,
  STD_LUMA_Q,
  type QuantPreset,
} from '../engine/jpeg';

export interface QuantizationLabHandle {
  setBlock: (block: Float32Array, label?: string) => void;
  setQuality: (q: number) => void;
  getQuantized: () => Int16Array;
}

const PRESET_NOTES: Record<QuantPreset, string> = {
  standard:
    'Annex K Luminance Q: small divisors top-left preserve smooth shading, while large divisors bottom-right push fine noise to zero.',
  uniform:
    'Uniform Q uses the same average divisor everywhere, spending bits on subtle high-frequency jitter while coarsening smooth slopes.',
  highpass:
    'Inverted Q crushes DC and low frequencies while sparing high-frequency jitter, wrecking brightness and tone right away.',
};

export function mountQuantizationLab(
  container: HTMLElement,
  initialBlock: Float32Array,
  initialLabel: string,
  onQuantizedChange?: (quantized: Int16Array, quality: number, blockLabel: string) => void
): QuantizationLabHandle {
  let block = new Float32Array(initialBlock);
  let blockLabel = initialLabel;
  let quality = 28;
  let preset: QuantPreset = 'standard';
  let selectedIdx = 1; // (u=1, v=0) is typically nonzero and instructive

  const dctCoeffs = new Float32Array(64);
  const quantized = new Int16Array(64);
  const dequant = new Float32Array(64);
  let qMat: Uint8Array = scaleQuantMatrix(STD_LUMA_Q, quality, preset);

  container.innerHTML = `
    <div class="bench" data-testid="quant-bench">
      <div class="bench-head">
        <div class="bench-fig">
          <span class="fig-tag">FIG 03</span>
          <span>Synchronized Quantization Matrix Inspector</span>
        </div>
        <div class="seg-group" role="group" aria-label="Quantization matrix preset" data-role="q-presets">
          <button type="button" class="seg-btn is-active" data-preset="standard" aria-pressed="true">Standard JPEG</button>
          <button type="button" class="seg-btn" data-preset="uniform" aria-pressed="false">Uniform (Naive)</button>
          <button type="button" class="seg-btn" data-preset="highpass" aria-pressed="false">Inverted (High Freqs)</button>
        </div>
      </div>

      <div class="bench-body">
        <div class="control-row">
          <div class="slider-group">
            <div class="slider-header">
              <label for="quant-quality-slider">Quantization Quality</label>
              <span class="slider-value" data-role="q-val">Q = 28%</span>
            </div>
            <input
              id="quant-quality-slider"
              type="range"
              class="lab-slider"
              min="5"
              max="100"
              step="1"
              value="${quality}"
              data-role="q-slider"
            />
          </div>

          <div class="metric-strip" style="flex:0 1 310px;">
            <div class="metric-cell">
              <span class="metric-label">Zeroed Out</span>
              <span class="metric-val is-accent" data-role="zeros-stat">...</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Surviving</span>
              <span class="metric-val" data-role="kept-stat">...</span>
            </div>
          </div>
        </div>

        <div class="quant-grids">
          <div class="tray">
            <div class="tray-label">
              <strong>1. Raw DCT</strong>
              <span>Before division</span>
            </div>
            <div class="matrix-grid" data-role="grid-dct" aria-label="Raw DCT coefficients"></div>
          </div>

          <div class="tray">
            <div class="tray-label">
              <strong>2. Divisor Table (Q)</strong>
              <span data-role="q-table-tag">Annex K · Q28</span>
            </div>
            <div class="matrix-grid" data-role="grid-q" aria-label="Quantization step table"></div>
          </div>

          <div class="tray">
            <div class="tray-label">
              <strong>3. Quantized Output</strong>
              <span data-role="q-zero-tag">Zeros vanished</span>
            </div>
            <div class="matrix-grid" data-role="grid-out" aria-label="Quantized DCT output"></div>
          </div>
        </div>

        <div class="quant-equation-bar">
          <div class="eq-formula" data-role="eq-formula"></div>
          <div class="quant-patches">
            <div class="quant-patch-mini">
              <canvas width="64" height="64" data-role="orig-mini"></canvas>
              <span>Original</span>
            </div>
            <span class="mono" style="color:var(--ink-muted); font-size:14px;">→</span>
            <div class="quant-patch-mini">
              <canvas width="64" height="64" data-role="recon-mini"></canvas>
              <span>After Q</span>
            </div>
          </div>
        </div>
      </div>

      <div class="bench-footer">
        <span class="hero-hint" data-role="preset-note">${PRESET_NOTES.standard}</span>
        <span class="bench-subtitle" data-role="block-src">${blockLabel}</span>
      </div>
    </div>
  `;

  const gridDct = container.querySelector<HTMLElement>('[data-role="grid-dct"]')!;
  const gridQ = container.querySelector<HTMLElement>('[data-role="grid-q"]')!;
  const gridOut = container.querySelector<HTMLElement>('[data-role="grid-out"]')!;

  const qSlider = container.querySelector<HTMLInputElement>('[data-role="q-slider"]')!;
  const qVal = container.querySelector<HTMLElement>('[data-role="q-val"]')!;
  const zerosStat = container.querySelector<HTMLElement>('[data-role="zeros-stat"]')!;
  const keptStat = container.querySelector<HTMLElement>('[data-role="kept-stat"]')!;
  const qTableTag = container.querySelector<HTMLElement>('[data-role="q-table-tag"]')!;
  const qZeroTag = container.querySelector<HTMLElement>('[data-role="q-zero-tag"]')!;
  const eqFormula = container.querySelector<HTMLElement>('[data-role="eq-formula"]')!;
  const presetNote = container.querySelector<HTMLElement>('[data-role="preset-note"]')!;
  const blockSrcEl = container.querySelector<HTMLElement>('[data-role="block-src"]')!;
  const origMini = container.querySelector<HTMLCanvasElement>('[data-role="orig-mini"]')!;
  const reconMini = container.querySelector<HTMLCanvasElement>('[data-role="recon-mini"]')!;
  const origMiniCtx = origMini.getContext('2d')!;
  const reconMiniCtx = reconMini.getContext('2d')!;
  const presetBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-preset]'));

  const dctCells: HTMLElement[] = [];
  const qCells: HTMLElement[] = [];
  const outCells: HTMLElement[] = [];

  function buildGridCells(parent: HTMLElement, store: HTMLElement[]): void {
    for (let i = 0; i < 64; i++) {
      const r = Math.floor(i / 8);
      const c = i % 8;
      const cell = document.createElement('div');
      cell.className = 'm-cell';
      cell.dataset.idx = String(i);
      cell.tabIndex = i === selectedIdx ? 0 : -1;
      cell.addEventListener('pointerenter', () => selectCell(i));
      cell.addEventListener('click', () => selectCell(i));
      cell.addEventListener('focus', () => selectCell(i));
      cell.addEventListener('keydown', (e) => {
        let nextIdx: number | null = null;
        if (e.key === 'ArrowRight') nextIdx = r * 8 + ((c + 1) % 8);
        else if (e.key === 'ArrowLeft') nextIdx = r * 8 + ((c + 7) % 8);
        else if (e.key === 'ArrowDown') nextIdx = ((r + 1) % 8) * 8 + c;
        else if (e.key === 'ArrowUp') nextIdx = ((r + 7) % 8) * 8 + c;
        if (nextIdx !== null) {
          e.preventDefault();
          selectCell(nextIdx);
          store[nextIdx].focus();
        }
      });
      parent.appendChild(cell);
      store.push(cell);
    }
  }

  buildGridCells(gridDct, dctCells);
  buildGridCells(gridQ, qCells);
  buildGridCells(gridOut, outCells);

  function drawMiniPatch(ctx: CanvasRenderingContext2D, arr: Float32Array): void {
    const s = ctx.canvas.width / 8;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const g = clampByte(arr[y * 8 + x]);
        ctx.fillStyle = `rgb(${g},${g},${g})`;
        ctx.fillRect(x * s, y * s, s, s);
      }
    }
  }

  function selectCell(idx: number): void {
    selectedIdx = idx;
    for (let i = 0; i < 64; i++) {
      const active = i === selectedIdx;
      const tab = active ? 0 : -1;
      dctCells[i].classList.toggle('is-active', active);
      dctCells[i].tabIndex = tab;
      qCells[i].classList.toggle('is-active', active);
      qCells[i].tabIndex = tab;
      outCells[i].classList.toggle('is-active', active);
      outCells[i].tabIndex = tab;
    }

    const v = Math.floor(selectedIdx / 8);
    const u = selectedIdx % 8;
    const raw = Math.abs(dctCoeffs[selectedIdx]) < 0.05 ? 0 : dctCoeffs[selectedIdx];
    const qStep = qMat[selectedIdx];
    const qOut = quantized[selectedIdx];
    const rec = dequant[selectedIdx];
    const rawErr = rec - dctCoeffs[selectedIdx];
    const err = Math.abs(rawErr) < 0.05 ? 0 : rawErr;

    eqFormula.innerHTML = `
      <div>
        <span style="color:var(--ink-muted)">Cell (u=${u}, v=${v}):</span>
        round(<strong>${raw.toFixed(1)}</strong> ÷ <strong>${qStep}</strong>) =
        <span class="eq-highlight">${qOut}</span>
      </div>
      <div style="font-size:12px; color:var(--ink-muted); margin-top:2px;">
        Reconstruct: ${qOut} × ${qStep} = <strong style="color:var(--ink-primary)">${rec.toFixed(0)}</strong>
        &nbsp;·&nbsp; Rounding error: <strong style="color:${Math.abs(err) > qStep * 0.4 ? 'var(--accent-vermilion)' : 'var(--ink-primary)'}">${err > 0 ? '+' : ''}${err.toFixed(1)}</strong>
        ${qOut === 0 && Math.abs(raw) > 0.5 ? '&nbsp;·&nbsp; <span style="color:var(--accent-vermilion)">Rounded to zero</span>' : ''}
      </div>
    `;
  }

  function recompute(): void {
    const shifted = new Float32Array(64);
    for (let i = 0; i < 64; i++) shifted[i] = block[i] - 128;
    forwardDCT8x8(shifted, dctCoeffs);
    qMat = scaleQuantMatrix(STD_LUMA_Q, quality, preset);

    let zeros = 0;
    let maxDct = 1;
    for (let i = 0; i < 64; i++) {
      const a = Math.abs(dctCoeffs[i]);
      if (a > maxDct) maxDct = a;
    }

    for (let i = 0; i < 64; i++) {
      const raw = dctCoeffs[i];
      const qStep = qMat[i];
      const qValInt = Math.round(raw / qStep);
      quantized[i] = qValInt;
      dequant[i] = qValInt * qStep;
      if (qValInt === 0) zeros++;

      // 1. Raw DCT cell
      const rInt = Math.round(raw) || 0;
      const rStr = String(rInt);
      dctCells[i].textContent = rStr;
      dctCells[i].style.fontSize = rStr.length >= 4 ? '9px' : '';
      const norm = Math.min(1, Math.abs(raw) / Math.max(40, maxDct * 0.45));
      if (Math.abs(rInt) === 0) {
        dctCells[i].style.background = 'rgba(255,255,255,0.02)';
        dctCells[i].style.color = 'rgba(154,160,171,0.35)';
      } else if (raw > 0) {
        dctCells[i].style.background = `rgba(224, 70, 43, ${(0.08 + norm * 0.38).toFixed(2)})`;
        dctCells[i].style.color = '#F5F3EE';
      } else {
        dctCells[i].style.background = `rgba(43, 158, 179, ${(0.08 + norm * 0.38).toFixed(2)})`;
        dctCells[i].style.color = '#F5F3EE';
      }

      // 2. Q table cell (heatmap: low step = crisp dark teal/neutral, huge step = warm amber/vermilion)
      qCells[i].textContent = String(qStep);
      const qNorm = Math.min(1, (qStep - 1) / 220);
      qCells[i].style.background = `rgba(232, 176, 48, ${(0.05 + qNorm * 0.42).toFixed(2)})`;
      qCells[i].style.color = qNorm > 0.45 ? '#FFF7E0' : '#C8CDD6';

      // 3. Quantized Output cell
      const qStr = String(qValInt || 0);
      outCells[i].textContent = qStr;
      outCells[i].style.fontSize = qStr.length >= 4 ? '9px' : '';
      outCells[i].classList.toggle('is-zero', qValInt === 0);
      outCells[i].classList.toggle('is-nonzero', qValInt !== 0);
      outCells[i].classList.toggle('is-neg', qValInt < 0);
    }

    const reconShifted = inverseDCT8x8(dequant);
    const reconPixels = new Float32Array(64);
    for (let i = 0; i < 64; i++) reconPixels[i] = reconShifted[i] + 128;

    drawMiniPatch(origMiniCtx, block);
    drawMiniPatch(reconMiniCtx, reconPixels);

    const zeroPct = Math.round((zeros / 64) * 100);
    qVal.textContent = `Q = ${quality}%`;
    zerosStat.textContent = `${zeros}/64 (${zeroPct}%)`;
    keptStat.textContent = `${64 - zeros} coeffs`;
    qTableTag.textContent = `${preset === 'standard' ? 'Annex K' : preset === 'uniform' ? 'Uniform' : 'Inverted'} · Q${quality}`;
    qZeroTag.textContent = `${zeros} zeros (${zeroPct}%)`;
    presetNote.textContent = PRESET_NOTES[preset];
    blockSrcEl.textContent = blockLabel;

    presetBtns.forEach((b) => {
      const active = b.dataset.preset === preset;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });

    selectCell(selectedIdx);
    onQuantizedChange?.(new Int16Array(quantized), quality, blockLabel);
  }

  qSlider.addEventListener('input', () => {
    quality = Number(qSlider.value);
    recompute();
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      preset = btn.dataset.preset as QuantPreset;
      recompute();
    });
  });

  function setBlock(newBlock: Float32Array, label?: string): void {
    block = new Float32Array(newBlock);
    if (label) blockLabel = label;
    recompute();
  }

  function setQuality(q: number): void {
    quality = Math.max(5, Math.min(100, Math.round(q)));
    qSlider.value = String(quality);
    recompute();
  }

  recompute();

  return {
    setBlock,
    setQuality,
    getQuantized: () => new Int16Array(quantized),
  };
}
