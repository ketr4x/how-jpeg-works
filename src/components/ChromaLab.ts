import {
  applySubsampling,
  blurPlane,
  renderChannelPlate,
  rgbToYCbCrPlanes,
  yCbCrPlanesToImageData,
  type SubsamplingMode,
} from '../engine/jpeg';
import {
  getSceneImageData,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  type SceneId,
} from '../scenes/procedural';

export interface ChromaLabHandle {
  setScene: (id: SceneId) => void;
}

const SUBSAMPLING_STATS: Record<
  SubsamplingMode,
  { totalPct: number; yShare: number; cbShare: number; crShare: number; label: string }
> = {
  '4:4:4': {
    totalPct: 100,
    yShare: 33.3,
    cbShare: 33.3,
    crShare: 33.4,
    label: 'Full resolution chroma · 0% saved',
  },
  '4:2:2': {
    totalPct: 66.7,
    yShare: 33.3,
    cbShare: 16.7,
    crShare: 16.7,
    label: 'Half horizontal color · 33% data dropped',
  },
  '4:2:0': {
    totalPct: 50.0,
    yShare: 33.3,
    cbShare: 8.35,
    crShare: 8.35,
    label: 'Quarter color resolution · 50% data dropped',
  },
  '4:1:1': {
    totalPct: 50.0,
    yShare: 33.3,
    cbShare: 8.35,
    crShare: 8.35,
    label: 'Quarter horizontal color · 50% data dropped',
  },
};

export function mountChromaLab(
  container: HTMLElement,
  initialScene: SceneId
): ChromaLabHandle {
  let sceneId: SceneId = initialScene;
  let subsampling: SubsamplingMode = '4:2:0';
  let blurY = 0;
  let blurC = 0;

  let baseSrc = getSceneImageData(sceneId);
  let basePlanes = rgbToYCbCrPlanes(baseSrc);

  container.innerHTML = `
    <div class="bench" data-testid="chroma-bench">
      <div class="bench-head">
        <div class="bench-fig">
          <span class="fig-tag">FIG 01</span>
          <span>YCbCr Channel Separation &amp; Perceptual Blur Lab</span>
        </div>
        <div class="seg-group" role="group" aria-label="Chroma subsampling mode" data-role="sub-modes">
          <button type="button" class="seg-btn" data-mode="4:4:4">4:4:4</button>
          <button type="button" class="seg-btn" data-mode="4:2:2">4:2:2</button>
          <button type="button" class="seg-btn is-active" data-mode="4:2:0">4:2:0</button>
          <button type="button" class="seg-btn" data-mode="4:1:1">4:1:1</button>
        </div>
      </div>

      <div class="bench-body">
        <div class="chroma-top-grid">
          <div class="tray">
            <div class="tray-label">
              <strong>Original RGB</strong>
              <span>100% Y · 100% Cb · 100% Cr</span>
            </div>
            <canvas class="chroma-plate-canvas" width="${SCENE_WIDTH}" height="${SCENE_HEIGHT}" data-role="orig-canvas"></canvas>
          </div>
          <div class="tray">
            <div class="tray-label">
              <strong>Recombined Result</strong>
              <span data-role="result-tag">4:2:0 · Y Blur 0px · Color Blur 0px</span>
            </div>
            <canvas class="chroma-plate-canvas" width="${SCENE_WIDTH}" height="${SCENE_HEIGHT}" data-role="out-canvas"></canvas>
          </div>
        </div>

        <div class="chroma-channels-grid">
          <div class="tray">
            <div class="tray-label">
              <span><span class="channel-dot" style="background:#EAE8E1"></span><strong>Y · Brightness</strong></span>
              <span data-role="y-tag">Sharp</span>
            </div>
            <canvas class="chroma-plate-canvas" width="${SCENE_WIDTH}" height="${SCENE_HEIGHT}" data-role="y-canvas"></canvas>
          </div>
          <div class="tray">
            <div class="tray-label">
              <span><span class="channel-dot" style="background:var(--accent-cb)"></span><strong>Cb · Blue–Yellow</strong></span>
              <span data-role="cb-tag">4:2:0</span>
            </div>
            <canvas class="chroma-plate-canvas" width="${SCENE_WIDTH}" height="${SCENE_HEIGHT}" data-role="cb-canvas"></canvas>
          </div>
          <div class="tray">
            <div class="tray-label">
              <span><span class="channel-dot" style="background:var(--accent-cr)"></span><strong>Cr · Red–Green</strong></span>
              <span data-role="cr-tag">4:2:0</span>
            </div>
            <canvas class="chroma-plate-canvas" width="${SCENE_WIDTH}" height="${SCENE_HEIGHT}" data-role="cr-canvas"></canvas>
          </div>
        </div>

        <div class="chroma-controls">
          <div class="chroma-slider-pair">
            <div class="slider-card">
              <div class="slider-header">
                <label for="chroma-blur-y">Blur Brightness (Y)</label>
                <span class="slider-value" data-role="blur-y-val">0 px</span>
              </div>
              <input
                id="chroma-blur-y"
                type="range"
                class="lab-slider"
                min="0"
                max="10"
                step="1"
                value="0"
                data-role="blur-y"
              />
              <div class="slider-card-note">Human vision gets almost all its edge sharpness from brightness. Even a small blur on Y makes the image look out of focus.</div>
            </div>

            <div class="slider-card">
              <div class="slider-header">
                <label for="chroma-blur-c">Blur Color (Cb &amp; Cr)</label>
                <span class="slider-value" data-role="blur-c-val">0 px</span>
              </div>
              <input
                id="chroma-blur-c"
                type="range"
                class="lab-slider"
                min="0"
                max="10"
                step="1"
                value="0"
                data-role="blur-c"
              />
              <div class="slider-card-note">Color detail is perceived much more coarsely. Push color blur to 4–6 px and the photo still reads cleanly.</div>
            </div>
          </div>

          <div class="chroma-meter-row">
            <div class="data-bar-wrap">
              <span class="mono" style="font-size:11px; color:var(--ink-muted); white-space:nowrap;">RAW BUDGET</span>
              <div class="data-bar-track" aria-label="Channel data budget breakdown">
                <div class="data-bar-y" data-role="bar-y" style="width:33.3%"></div>
                <div class="data-bar-cb" data-role="bar-cb" style="width:8.35%"></div>
                <div class="data-bar-cr" data-role="bar-cr" style="width:8.35%"></div>
              </div>
              <span class="mono" style="font-size:12px; font-weight:600; color:var(--accent-vermilion); white-space:nowrap;" data-role="budget-pct">50.0%</span>
            </div>

            <div class="control-row" style="gap:6px;">
              <button type="button" class="lab-btn" data-action="shock-color">Try: Blur Color (5 px)</button>
              <button type="button" class="lab-btn" data-action="shock-luma">Try: Blur Luma (5 px)</button>
              <button type="button" class="lab-btn" data-action="reset">Reset</button>
            </div>
          </div>
        </div>
      </div>

      <div class="bench-footer">
        <span class="hero-hint" data-role="mode-note">Quarter color resolution · 50% data dropped</span>
        <span class="bench-subtitle">BT.601 FULL-RANGE MATRIX</span>
      </div>
    </div>
  `;

  const origCanvas = container.querySelector<HTMLCanvasElement>('[data-role="orig-canvas"]')!;
  const outCanvas = container.querySelector<HTMLCanvasElement>('[data-role="out-canvas"]')!;
  const yCanvas = container.querySelector<HTMLCanvasElement>('[data-role="y-canvas"]')!;
  const cbCanvas = container.querySelector<HTMLCanvasElement>('[data-role="cb-canvas"]')!;
  const crCanvas = container.querySelector<HTMLCanvasElement>('[data-role="cr-canvas"]')!;

  const origCtx = origCanvas.getContext('2d')!;
  const outCtx = outCanvas.getContext('2d')!;
  const yCtx = yCanvas.getContext('2d')!;
  const cbCtx = cbCanvas.getContext('2d')!;
  const crCtx = crCanvas.getContext('2d')!;

  const blurYSlider = container.querySelector<HTMLInputElement>('[data-role="blur-y"]')!;
  const blurCSlider = container.querySelector<HTMLInputElement>('[data-role="blur-c"]')!;
  const blurYVal = container.querySelector<HTMLElement>('[data-role="blur-y-val"]')!;
  const blurCVal = container.querySelector<HTMLElement>('[data-role="blur-c-val"]')!;
  const resultTag = container.querySelector<HTMLElement>('[data-role="result-tag"]')!;
  const yTag = container.querySelector<HTMLElement>('[data-role="y-tag"]')!;
  const cbTag = container.querySelector<HTMLElement>('[data-role="cb-tag"]')!;
  const crTag = container.querySelector<HTMLElement>('[data-role="cr-tag"]')!;
  const barY = container.querySelector<HTMLElement>('[data-role="bar-y"]')!;
  const barCb = container.querySelector<HTMLElement>('[data-role="bar-cb"]')!;
  const barCr = container.querySelector<HTMLElement>('[data-role="bar-cr"]')!;
  const budgetPct = container.querySelector<HTMLElement>('[data-role="budget-pct"]')!;
  const modeNote = container.querySelector<HTMLElement>('[data-role="mode-note"]')!;
  const modeBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-mode]'));

  function render(): void {
    origCtx.putImageData(baseSrc, 0, 0);

    const yProc = blurY > 0 ? blurPlane(basePlanes.y, SCENE_WIDTH, SCENE_HEIGHT, blurY) : basePlanes.y;
    const cbSub = applySubsampling(basePlanes.cb, SCENE_WIDTH, SCENE_HEIGHT, subsampling);
    const crSub = applySubsampling(basePlanes.cr, SCENE_WIDTH, SCENE_HEIGHT, subsampling);

    const cbProc = blurC > 0 ? blurPlane(cbSub, SCENE_WIDTH, SCENE_HEIGHT, blurC) : cbSub;
    const crProc = blurC > 0 ? blurPlane(crSub, SCENE_WIDTH, SCENE_HEIGHT, blurC) : crSub;

    const recombined = yCbCrPlanesToImageData(SCENE_WIDTH, SCENE_HEIGHT, yProc, cbProc, crProc);
    outCtx.putImageData(recombined, 0, 0);

    yCtx.putImageData(renderChannelPlate(SCENE_WIDTH, SCENE_HEIGHT, yProc, 'y'), 0, 0);
    cbCtx.putImageData(renderChannelPlate(SCENE_WIDTH, SCENE_HEIGHT, cbProc, 'cb'), 0, 0);
    crCtx.putImageData(renderChannelPlate(SCENE_WIDTH, SCENE_HEIGHT, crProc, 'cr'), 0, 0);

    blurYVal.textContent = `${blurY} px`;
    blurCVal.textContent = `${blurC} px`;
    resultTag.textContent = `${subsampling} · Y Blur ${blurY}px · Color Blur ${blurC}px`;
    yTag.textContent = blurY > 0 ? `Blurred ${blurY}px` : 'Full Res';
    cbTag.textContent = blurC > 0 ? `${subsampling} + ${blurC}px` : subsampling;
    crTag.textContent = blurC > 0 ? `${subsampling} + ${blurC}px` : subsampling;

    const stats = SUBSAMPLING_STATS[subsampling];
    barY.style.width = `${stats.yShare}%`;
    barCb.style.width = `${stats.cbShare}%`;
    barCr.style.width = `${stats.crShare}%`;
    budgetPct.textContent = `${stats.totalPct.toFixed(0)}% of RGB`;
    modeNote.textContent = stats.label;

    modeBtns.forEach((btn) => {
      const active = btn.dataset.mode === subsampling;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  blurYSlider.addEventListener('input', () => {
    blurY = Number(blurYSlider.value);
    render();
  });

  blurCSlider.addEventListener('input', () => {
    blurC = Number(blurCSlider.value);
    render();
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      subsampling = btn.dataset.mode as SubsamplingMode;
      render();
    });
  });

  container.querySelector('[data-action="shock-color"]')?.addEventListener('click', () => {
    blurY = 0;
    blurC = 5;
    subsampling = '4:2:0';
    blurYSlider.value = '0';
    blurCSlider.value = '5';
    render();
  });

  container.querySelector('[data-action="shock-luma"]')?.addEventListener('click', () => {
    blurY = 5;
    blurC = 0;
    subsampling = '4:4:4';
    blurYSlider.value = '5';
    blurCSlider.value = '0';
    render();
  });

  container.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
    blurY = 0;
    blurC = 0;
    subsampling = '4:2:0';
    blurYSlider.value = '0';
    blurCSlider.value = '0';
    render();
  });

  function setScene(id: SceneId): void {
    sceneId = id;
    baseSrc = getSceneImageData(sceneId);
    basePlanes = rgbToYCbCrPlanes(baseSrc);
    render();
  }

  render();

  return { setScene };
}
