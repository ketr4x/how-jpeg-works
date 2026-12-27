import {
  encodeBlockRLE,
  ZIGZAG_COORDS,
  ZIGZAG_FLAT,
  type RleResult,
} from '../engine/jpeg';

export interface ZigZagLabHandle {
  setQuantized: (quantized: Int16Array, quality?: number, label?: string) => void;
  play: () => void;
  pause: () => void;
  setStep: (step: number) => void;
}

export function mountZigZagLab(
  container: HTMLElement,
  initialQuantized: Int16Array,
  initialLabel: string
): ZigZagLabHandle {
  let quantized = new Int16Array(initialQuantized);
  let rle: RleResult = encodeBlockRLE(quantized);
  let blockLabel = initialLabel;
  let currentQuality: number | null = 28;
  let step = 63; // Show full zig-zag & EOB collapse initially; pressing Play animates 0 -> 63
  let playing = false;
  let timerId: number | null = null;
  let fastMode = false;

  // Lookup table from 8x8 flat index (r*8+c) -> zig-zag scan step
  const flatToZig = new Uint8Array(64);
  for (let z = 0; z < 64; z++) {
    flatToZig[ZIGZAG_FLAT[z]] = z;
  }

  container.innerHTML = `
    <div class="bench" data-testid="zigzag-bench">
      <div class="bench-head">
        <div class="bench-fig">
          <span class="fig-tag">FIG 04</span>
          <span>Zig-Zag Diagonal Scanner &amp; Run-Length Collapse</span>
        </div>
        <div class="control-row" style="gap:6px;">
          <button type="button" class="lab-btn is-primary" data-role="play-btn">▶ Play Scan</button>
          <button type="button" class="lab-btn" data-role="step-btn">Step +1</button>
          <button type="button" class="lab-btn" data-role="speed-btn">1× Speed</button>
          <button type="button" class="lab-btn" data-role="reset-btn">Reset</button>
        </div>
      </div>

      <div class="bench-body">
        <div class="zigzag-layout">
          <div class="tray">
            <div class="tray-label">
              <strong>8×8 Diagonal Path</strong>
              <span data-role="scan-pos">Index 63 · (7, 7)</span>
            </div>
            <div class="zigzag-canvas-wrap">
              <canvas class="zigzag-canvas" width="640" height="640" role="img" aria-label="8 by 8 zig-zag scan grid" data-role="zz-canvas"></canvas>
            </div>
          </div>

          <div class="zigzag-right">
            <div class="token-stream-box">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                <span class="mono" style="font-size:10.5px; letter-spacing:0.07em; text-transform:uppercase; color:var(--ink-on-dark-muted);">
                  Emitted RLE Token Stream
                </span>
                <span class="mono" style="font-size:11px; color:var(--accent-amber);" data-role="eob-summary"></span>
              </div>
              <div class="token-ribbon" data-role="token-ribbon" aria-live="polite"></div>
            </div>

            <div class="compare-bars">
              <div class="cmp-row">
                <span>Naive 64 Grid</span>
                <div class="cmp-track"><div class="cmp-fill is-naive" style="width:100%"></div></div>
                <span style="text-align:right; color:var(--ink-muted);">64 tokens</span>
              </div>
              <div class="cmp-row">
                <span style="font-weight:600; color:var(--ink-primary);">Zig-Zag + RLE</span>
                <div class="cmp-track"><div class="cmp-fill is-rle" data-role="rle-bar" style="width:20%"></div></div>
                <span style="text-align:right; font-weight:600; color:var(--accent-vermilion);" data-role="rle-count">...</span>
              </div>
              <div style="display:flex; justify-content:space-between; font-family:var(--font-mono); font-size:11px; color:var(--ink-muted); padding-top:4px; border-top:1px solid var(--border-hairline);">
                <span data-role="saved-summary">Tokens collapsed: ...</span>
                <span data-role="bits-summary">Block payload: ... bits</span>
              </div>
            </div>

            <div class="slider-card" style="padding:10px 14px;">
              <div class="slider-header">
                <label for="zz-scrubber">Scan Step Scrubber</label>
                <span class="slider-value" data-role="step-label">64 / 64 scanned</span>
              </div>
              <input
                id="zz-scrubber"
                type="range"
                class="lab-slider"
                min="0"
                max="63"
                step="1"
                value="${step}"
                data-role="scrubber"
              />
            </div>
          </div>
        </div>
      </div>

      <div class="bench-footer">
        <span class="hero-hint">Click any cell or press Play Scan: low frequencies sit top-left and zeros cluster bottom-right, forming one trailing tail.</span>
        <span class="bench-subtitle" data-role="zz-src">${blockLabel}</span>
      </div>
    </div>
  `;

  const canvas = container.querySelector<HTMLCanvasElement>('[data-role="zz-canvas"]')!;
  const ctx = canvas.getContext('2d')!;
  const playBtn = container.querySelector<HTMLButtonElement>('[data-role="play-btn"]')!;
  const stepBtn = container.querySelector<HTMLButtonElement>('[data-role="step-btn"]')!;
  const speedBtn = container.querySelector<HTMLButtonElement>('[data-role="speed-btn"]')!;
  const resetBtn = container.querySelector<HTMLButtonElement>('[data-role="reset-btn"]')!;
  const scrubber = container.querySelector<HTMLInputElement>('[data-role="scrubber"]')!;
  const stepLabel = container.querySelector<HTMLElement>('[data-role="step-label"]')!;
  const scanPos = container.querySelector<HTMLElement>('[data-role="scan-pos"]')!;
  const tokenRibbon = container.querySelector<HTMLElement>('[data-role="token-ribbon"]')!;
  const eobSummary = container.querySelector<HTMLElement>('[data-role="eob-summary"]')!;
  const rleBar = container.querySelector<HTMLElement>('[data-role="rle-bar"]')!;
  const rleCount = container.querySelector<HTMLElement>('[data-role="rle-count"]')!;
  const savedSummary = container.querySelector<HTMLElement>('[data-role="saved-summary"]')!;
  const bitsSummary = container.querySelector<HTMLElement>('[data-role="bits-summary"]')!;
  const zzSrc = container.querySelector<HTMLElement>('[data-role="zz-src"]')!;

  function cellCenter(r: number, c: number, pad: number, cell: number): [number, number] {
    return [pad + c * cell + cell * 0.5, pad + r * cell + cell * 0.5];
  }

  function drawCanvas(): void {
    const W = canvas.width;
    const pad = 16;
    const cell = (W - pad * 2) / 8;

    ctx.clearRect(0, 0, W, W);
    ctx.fillStyle = '#121418';
    ctx.fillRect(0, 0, W, W);

    const lastNonZeroZig = 63 - rle.trailingZeros;

    // 1. Draw 64 cells
    for (let z = 0; z < 64; z++) {
      const [r, c] = ZIGZAG_COORDS[z];
      const val = quantized[r * 8 + c];
      const x = pad + c * cell;
      const y = pad + r * cell;
      const visited = z <= step;
      const inEobTail = rle.trailingZeros > 0 && z > lastNonZeroZig;

      // Cell background
      if (z === step) {
        ctx.fillStyle = 'rgba(232, 176, 48, 0.28)';
      } else if (visited && val !== 0) {
        ctx.fillStyle = val > 0 ? 'rgba(224, 70, 43, 0.28)' : 'rgba(43, 158, 179, 0.28)';
      } else if (visited && inEobTail) {
        ctx.fillStyle = 'rgba(224, 70, 43, 0.06)';
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
      }

      ctx.fillRect(x + 3, y + 3, cell - 6, cell - 6);

      ctx.strokeStyle =
        z === step
          ? '#E8B030'
          : visited && val !== 0
          ? val > 0
            ? 'rgba(224, 70, 43, 0.65)'
            : 'rgba(43, 158, 179, 0.65)'
          : '#252A34';
      ctx.lineWidth = z === step ? 3 : 1.5;
      ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
    }

    // 2. Full faint dashed zig-zag guide path
    ctx.save();
    ctx.beginPath();
    for (let z = 0; z < 64; z++) {
      const [r, c] = ZIGZAG_COORDS[z];
      const [cx, cy] = cellCenter(r, c, pad, cell);
      if (z === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]);
    ctx.stroke();
    ctx.restore();

    // 3. Active glowing zig-zag snake path up to `step`
    const snakeEnd = Math.min(step, rle.trailingZeros > 0 ? lastNonZeroZig + 1 : 63);
    if (snakeEnd > 0) {
      ctx.save();
      ctx.beginPath();
      for (let z = 0; z <= snakeEnd; z++) {
        const [r, c] = ZIGZAG_COORDS[z];
        const [cx, cy] = cellCenter(r, c, pad, cell);
        if (z === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.strokeStyle = '#E0462B';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Trailing EOB tail path (subtle dashed vermilion if scanned past EOB)
    if (rle.trailingZeros > 0 && step > lastNonZeroZig + 1) {
      ctx.save();
      ctx.beginPath();
      for (let z = lastNonZeroZig + 1; z <= step; z++) {
        const [r, c] = ZIGZAG_COORDS[z];
        const [cx, cy] = cellCenter(r, c, pad, cell);
        if (z === lastNonZeroZig + 1) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.strokeStyle = 'rgba(224, 70, 43, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Cell numeric labels on top of path
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let z = 0; z < 64; z++) {
      const [r, c] = ZIGZAG_COORDS[z];
      const val = quantized[ZIGZAG_FLAT[z]];
      const [cx, cy] = cellCenter(r, c, pad, cell);
      const visited = z <= step;

      const text = String(val);
      const isLong = text.length >= 4;
      ctx.font =
        val !== 0
          ? `600 ${isLong ? 15 : 20}px "IBM Plex Mono", monospace`
          : '400 17px "IBM Plex Mono", monospace';

      // Pill backdrop behind nonzero numbers so snake line never obscures digits
      if (val !== 0 || z === step) {
        const pillW = Math.min(cell - 10, Math.max(40, ctx.measureText(text).width + 14));
        ctx.fillStyle = z === step ? '#E8B030' : '#15181F';
        ctx.beginPath();
        ctx.roundRect(cx - pillW / 2, cy - 14, pillW, 28, 6);
        ctx.fill();
      }

      ctx.fillStyle =
        z === step
          ? '#121418'
          : val !== 0
          ? '#FFFFFF'
          : visited
          ? 'rgba(154, 160, 171, 0.42)'
          : 'rgba(154, 160, 171, 0.24)';
      ctx.fillText(text, cx, cy + 1);
    }

    // 5. EOB stamp badge when scan reaches trailing zero region
    if (rle.trailingZeros > 0 && step > lastNonZeroZig) {
      const [er, ec] = ZIGZAG_COORDS[lastNonZeroZig + 1];
      const [ex, ey] = cellCenter(er, ec, pad, cell);
      const bx = Math.min(W - 86, Math.max(12, ex - 36));
      const by = Math.min(W - 36, Math.max(12, ey - 16));
      ctx.fillStyle = '#E0462B';
      ctx.beginPath();
      ctx.roundRect(bx, by, 72, 28, 5);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 15px "IBM Plex Mono", monospace';
      ctx.fillText('EOB', bx + 36, by + 15);
    }
  }

  function renderTokens(): void {
    const lastNonZeroZig = 63 - rle.trailingZeros;
    const html: string[] = [];

    for (const tok of rle.tokens) {
      if (tok.zigIndex > step) break;

      const isCurrent =
        tok.kind === 'eob'
          ? step >= tok.zigIndex
          : tok.zigIndex === step;

      if (tok.kind === 'dc') {
        html.push(
          `<span class="tok is-dc${isCurrent ? ' is-current' : ''}">DC ${tok.value > 0 ? '+' : ''}${tok.value}</span>`
        );
      } else if (tok.kind === 'ac') {
        const runPart =
          tok.zeroRun > 0
            ? `<span style="opacity:0.72">${tok.zeroRun}×0,</span> `
            : '';
        html.push(
          `<span class="tok is-ac${isCurrent ? ' is-current' : ''}">${runPart}${tok.value >= 0 ? '+' : ''}${tok.value}</span>`
        );
      } else if (tok.kind === 'zrl') {
        html.push(
          `<span class="tok is-zero${isCurrent ? ' is-current' : ''}">ZRL · 16×0</span>`
        );
      } else if (tok.kind === 'eob') {
        html.push(
          `<span class="tok is-eob${isCurrent ? ' is-current' : ''}">EOB · ${tok.zeroRun} zeros skipped</span>`
        );
      }
    }

    // If currently scanning an intermediate run of zeros before next nonzero AC
    if (step <= lastNonZeroZig && rle.zigzagValues[step] === 0) {
      let run = 0;
      for (let z = step; z >= 1 && rle.zigzagValues[z] === 0; z--) {
        run++;
      }
      const pendingZeros = run % 16;
      if (pendingZeros > 0) {
        html.push(
          `<span class="tok is-zero is-current">counting ${pendingZeros} zero${pendingZeros > 1 ? 's' : ''}…</span>`
        );
      }
    }

    tokenRibbon.innerHTML = html.join('');

    const [r, c] = ZIGZAG_COORDS[step];
    scanPos.textContent = `Step ${step + 1}/64 · (u=${c}, v=${r})`;
    stepLabel.textContent = `${step + 1} / 64 scanned`;
    scrubber.value = String(step);

    const pctWidth = Math.max(6, (rle.rleTokenCount / rle.naiveCount) * 100);
    rleBar.style.width = `${pctWidth.toFixed(1)}%`;
    rleCount.textContent = `${rle.rleTokenCount} tokens`;

    const savedPct = Math.round((1 - rle.rleTokenCount / rle.naiveCount) * 100);
    savedSummary.textContent = `Tokens collapsed: ${savedPct}% fewer`;
    bitsSummary.textContent = `Est. payload: ~${rle.estimatedBits} bits (${(rle.estimatedBits / 8).toFixed(1)} B)`;
    eobSummary.textContent =
      rle.trailingZeros > 0
        ? `Tail: ${rle.trailingZeros} zeros → 1 EOB`
        : 'Dense block (no trailing zeros)';
    zzSrc.textContent = currentQuality !== null ? `${blockLabel} · Q${currentQuality}` : blockLabel;
  }

  function render(): void {
    drawCanvas();
    renderTokens();
  }

  function stopTimer(): void {
    playing = false;
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    playBtn.textContent = '▶ Play Scan';
  }

  function startPlayback(): void {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    if (step >= 63) step = 0;
    playing = true;
    playBtn.textContent = '❚❚ Pause';
    render();

    const intervalMs = fastMode ? 45 : 115;
    timerId = window.setInterval(() => {
      if (!container.isConnected) {
        stopTimer();
        return;
      }
      if (step < 63) {
        step++;
        render();
      } else {
        stopTimer();
      }
    }, intervalMs);
  }

  canvas.style.cursor = 'pointer';
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;
    const pad = 16;
    const cell = (canvas.width - pad * 2) / 8;
    const col = Math.floor((cx - pad) / cell);
    const row = Math.floor((cy - pad) / cell);
    if (col >= 0 && col < 8 && row >= 0 && row < 8) {
      stopTimer();
      step = flatToZig[row * 8 + col];
      render();
    }
  });

  playBtn.addEventListener('click', () => {
    if (playing) stopTimer();
    else startPlayback();
  });

  stepBtn.addEventListener('click', () => {
    stopTimer();
    step = step >= 63 ? 0 : step + 1;
    render();
  });

  speedBtn.addEventListener('click', () => {
    fastMode = !fastMode;
    speedBtn.textContent = fastMode ? '2.5× Speed' : '1× Speed';
    if (playing) {
      stopTimer();
      startPlayback();
    }
  });

  resetBtn.addEventListener('click', () => {
    stopTimer();
    step = 0;
    render();
  });

  scrubber.addEventListener('input', () => {
    stopTimer();
    step = Number(scrubber.value);
    render();
  });

  function setQuantized(newQuant: Int16Array, q?: number, label?: string): void {
    quantized = new Int16Array(newQuant);
    rle = encodeBlockRLE(quantized);
    if (typeof q === 'number') currentQuality = q;
    if (label) blockLabel = label;
    render();
  }

  function setStep(s: number): void {
    stopTimer();
    step = Math.max(0, Math.min(63, Math.round(s)));
    render();
  }

  render();

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (container.isConnected) drawCanvas();
    });
  }

  return {
    setQuantized,
    play: startPlayback,
    pause: stopTimer,
    setStep,
  };
}
