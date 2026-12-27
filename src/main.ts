import './styles/theme.css';
import './styles/chapters.css';

import { mountHeroCompressor } from './components/HeroCompressor';
import { mountChromaLab } from './components/ChromaLab';
import { mountDctPlayground } from './components/DctPlayground';
import { mountQuantizationLab } from './components/QuantizationLab';
import { mountZigZagLab } from './components/ZigZagLab';
import { mountBreakJpegLab } from './components/BreakJpegLab';
import { invalidateSceneCache, type SceneId } from './scenes/procedural';

const app = document.getElementById('app');
if (!app) {
  throw new Error('Missing #app root element');
}

app.innerHTML = `
  <div class="progress-rail" aria-hidden="true">
    <div class="progress-fill" id="progress-fill"></div>
  </div>

  <header class="topbar">
    <div class="topbar-inner">
      <a href="#top" class="topbar-brand">
        <span class="brand-mark" aria-hidden="true">
          <span></span><span></span><span></span><span></span>
        </span>
        <span>Squishing Light</span>
        <span class="brand-full" style="color:var(--ink-muted); font-weight:400;">// JPEG Lab</span>
      </a>
      <nav class="topbar-nav" aria-label="Essay chapters">
        <a class="nav-pill is-active" href="#top" data-nav="top">00 Intro</a>
        <a class="nav-pill" href="#ch1" data-nav="ch1">01 YCbCr</a>
        <a class="nav-pill" href="#ch2" data-nav="ch2">02 2D DCT</a>
        <a class="nav-pill" href="#ch3" data-nav="ch3">03 Quantize</a>
        <a class="nav-pill" href="#ch4" data-nav="ch4">04 Zig-Zag</a>
        <a class="nav-pill" href="#ch5" data-nav="ch5">05 Break It</a>
      </nav>
    </div>
  </header>

  <main id="top">
    <!-- Hero -->
    <section class="hero-section" data-section="top">
      <div class="prose">
        <div class="hero-kicker">
          <span><span class="dot"></span>Interactive Visual Essay · ~8 Min Read</span>
          <span>ISO/IEC 10918-1 · REAL-TIME MATH</span>
        </div>
        <h1>Squishing Light:<br />How JPEG Throws Away 90% of a Photo</h1>
        <p class="lead">
          Every time you take a photo, your camera records millions of raw red, green, and blue numbers.
          Before that image reaches anyone else, JPEG throws away <strong>90% to 95%</strong> of those bytes, and your eyes barely notice.
          Drag the divider and move the 6× loupe across the frame below to see what survives.
        </p>
      </div>

      <div class="bench-wrap" id="hero-mount"></div>

      <div class="prose">
        <p>
          Look closely through the loupe at <span class="inline-code">Q = 20%</span>.
          A <strong>192 KB</strong> raw bitmap shrinks to roughly <strong>5–10 KB</strong>, dropping more than 94% of the original bytes.
          At normal viewing distance the sunset holds up fine, yet under 6× magnification you can spot faint seams every <strong>8 pixels</strong> and small ripples clinging to the stripes of the lighthouse.
        </p>
        <p>
          Those artifacts are side effects of how the format works. Unlike ZIP or PNG, which preserve every bit, JPEG trades away details that human vision struggles to pick out.
          It does this in four stages: separating brightness from color, rewriting 8×8 patches as cosine patterns, rounding small weights to zero, and packing the zeros tightly.
          Below, we will run each stage live on this same photo.
        </p>
      </div>
    </section>

    <!-- Chapter 1: YCbCr & Chroma Subsampling -->
    <section class="chapter" id="ch1" data-section="ch1">
      <div class="prose">
        <div class="chapter-header">
          <div class="chapter-eyebrow">Chapter 01 · Human Perception</div>
          <h2>Your Eyes Are Color-Blind (Sort Of)</h2>
        </div>
        <p>
          Screens store photos as <strong>Red, Green, and Blue</strong>, giving all three channels the same resolution.
          Human vision does not budget detail that way. Our visual system resolves fine edges and contrast primarily through brightness, while color differences carry much lower spatial sharpness.
          You notice a slightly out-of-focus shadow right away, yet a slightly smeared patch of color looks normal.
        </p>
        <p>
          JPEG starts with a coordinate change called <strong>YCbCr</strong>.
          Every pixel is split into one brightness channel (<strong>Y</strong>, luminance) and two color-difference channels: blue-yellow (<strong>Cb</strong>) and red-green (<strong>Cr</strong>).
          Once brightness sits alone in <strong>Y</strong>, JPEG can safely downsample the two color channels, a step called <strong>chroma subsampling</strong>.
        </p>
      </div>

      <div class="bench-wrap" id="ch1-mount"></div>

      <div class="prose">
        <div class="callout-note">
          <strong>Try the comparison above:</strong> Click <em>“Try: Blur Color (5 px)”</em> and compare the output to the original. The edges stay crisp.
          Now click <em>“Try: Blur Luma (5 px)”</em>. That exact same blur on brightness turns the photograph to mush.
          Storing <strong>Cb</strong> and <strong>Cr</strong> at half width and half height (<span class="inline-code">4:2:0</span>) cuts raw pixel data in <strong>half</strong> before any frequency math even runs.
        </div>
      </div>
    </section>

    <!-- Chapter 2: 2D DCT -->
    <section class="chapter" id="ch2" data-section="ch2">
      <div class="prose">
        <div class="chapter-header">
          <div class="chapter-eyebrow">Chapter 02 · Frequency Space</div>
          <h2>64 Cosine Patterns</h2>
        </div>
        <p>
          Half the data is gone, but JPEG still wants to drop another 80%.
          To get there, it slices each channel into <strong>8×8 pixel squares</strong> (64 pixels at a time).
          Instead of listing 64 separate brightness values, it rewrites each square as a recipe of simple waves.
        </p>
        <p>
          This step is the <strong>2D Discrete Cosine Transform (DCT)</strong>.
          Any 8×8 grayscale patch (a lighthouse stripe, a face, or pixels you paint yourself below) can be rebuilt <em>with zero error</em> by adding together weighted copies of the <strong>64 cosine patterns</strong> shown here.
          The top-left tile (<span class="inline-code">DC</span>) is flat average brightness. Moving right adds faster horizontal stripes, moving down adds faster vertical stripes, and the bottom-right corner alternates every pixel.
        </p>
      </div>

      <div class="bench-wrap" id="ch2-mount"></div>

      <div class="prose">
        <p>
          Drag the <strong>Keep Top K Frequencies</strong> slider down to <strong>1</strong> and slide it upward slowly.
          By the time you include <strong>8 to 12 patterns</strong> (less than a fifth of the grid), the rebuilt 8×8 square is already close to the original.
          Check the magnitude bars under the bottom-right tiles: in real photographs, nearly all of the energy concentrates in the gentle top-left patterns.
        </p>
        <p>
          The DCT has not thrown away a single bit yet. With all 64 patterns enabled, you get the exact original pixels back.
          All the DCT did was <strong>sort the information</strong> by visual importance, crowding the essential shape into the top-left corner and pushing fine detail into the bottom-right.
        </p>
      </div>
    </section>

    <!-- Chapter 3: Quantization -->
    <section class="chapter" id="ch3" data-section="ch3">
      <div class="prose">
        <div class="chapter-header">
          <div class="chapter-eyebrow">Chapter 03 · Lossy Compression</div>
          <h2>Quantization: Rounding Away Detail</h2>
        </div>
        <p>
          This is the only step in JPEG that actually discards information, and the arithmetic is elementary.
          Take the 8×8 grid of DCT weights from the block you just picked, divide each entry by the matching divisor in a <strong>Quantization Table (Q)</strong>, and <strong>round to the nearest integer</strong>.
        </p>
        <p>
          JPEG’s standard <strong>Annex K table</strong> uses small divisors in the top-left corner (keeping smooth shading accurate) and large divisors in the bottom-right corner (often over 100).
          When a small high-frequency weight gets divided by 140 and rounded, it turns straight into <strong>0</strong>.
          Hover or click any cell below to inspect the division, reconstruction, and rounding error, then switch presets to compare tables.
        </p>
      </div>

      <div class="bench-wrap" id="ch3-mount"></div>

      <div class="prose">
        <p>
          Switch to <strong>“Inverted (High Freqs)”</strong> and check the small <em>After Q</em> thumbnail.
          Even at the same average step size, keeping high-frequency jitter while coarsely rounding the top-left DC and low frequencies immediately wrecks the block’s tone.
          JPEG’s Annex K matrix came out of psychovisual experiments in the late 1980s, tuned around which spatial frequencies people notice first.
        </p>
      </div>
    </section>

    <!-- Chapter 4: Zig-Zag & Run-Length Collapse -->
    <section class="chapter" id="ch4" data-section="ch4">
      <div class="prose">
        <div class="chapter-header">
          <div class="chapter-eyebrow">Chapter 04 · Entropy Coding</div>
          <h2>The Zig-Zag Scan &amp; Run-Length Collapse</h2>
        </div>
        <p>
          Quantization just turned roughly 80% of our 8×8 matrix into zeros, clustered mostly in the bottom-right triangle.
          Saving the grid row by row would break those zeros up whenever a new row begins with a nonzero weight.
        </p>
        <p>
          Instead, JPEG reads the 8×8 grid along a <strong>diagonal zig-zag path</strong>, visiting low frequencies first and high frequencies last.
          That packs the surviving nonzero numbers up front and merges the remaining zeros into one uninterrupted tail.
          Rather than writing forty zeros in a row, the encoder emits a single 4-bit codeword, <strong>EOB (End of Block)</strong>, meaning every remaining entry in this 8×8 block is zero.
        </p>
      </div>

      <div class="bench-wrap" id="ch4-mount"></div>

      <div class="prose">
        <p>
          Hit <strong>Play Scan</strong> (or click any cell on the 8×8 grid) to watch the scanner collect the surviving coefficients and end with <span class="inline-code">EOB</span>.
          Finally, JPEG packs those <span class="inline-code">(zero-run, value)</span> pairs with <strong>Huffman coding</strong>, assigning the shortest bit strings to frequent symbols like <span class="inline-code">EOB</span> and small <span class="inline-code">±1</span> weights.
          Across 1,000 luminance blocks (plus the subsampled chroma blocks), 192,000 raw bytes shrink to under 10,000.
        </p>
      </div>
    </section>

    <!-- Chapter 5: Break JPEG Sandbox -->
    <section class="chapter" id="ch5" data-section="ch5">
      <div class="prose">
        <div class="chapter-header">
          <div class="chapter-eyebrow">Chapter 05 · Stress Test</div>
          <h2>Break JPEG Yourself</h2>
        </div>
        <p>
          Every shortcut JPEG relies on assumes you are compressing a smooth, natural photograph.
          Give it hard typography, saturated red ink on deep blue, or a gentle gradient squeezed too hard, and the underlying 8×8 math breaks straight through to the surface.
        </p>
        <p>
          Use the tools below to push the encoder past its comfort zone.
          Toggle the <strong>×5 Error Heatmap</strong> to highlight where the compressed output diverges from your drawing, and try provoking all three classic artifacts: mosquito ringing, chroma bleed, and 8×8 blocking.
        </p>
      </div>

      <div class="bench-wrap" id="ch5-mount"></div>

      <div class="prose">
        <p>
          Once you recognize cosine ringing around sharp type, <span class="inline-code">4:2:0</span> chroma smear on red-on-blue graphics, and 8×8 tile boundaries across a twilight sky, you start spotting them in compressed images all over the web.
          Every JPEG file is a visible trade-off between trigonometry, human perception, and file size.
        </p>
      </div>
    </section>

    <footer class="colophon">
      <div class="colophon-grid">
        <span>SQUISHING LIGHT · 100% PROCEDURAL CANVAS SCENES</span>
        <span>BT.601 · 2D DCT-II · ANNEX K · RLE</span>
      </div>
      <p style="margin-top:10px; font-size:13px; color:var(--ink-muted);">
        All test scenes are drawn deterministically in real time with Canvas 2D, and every JPEG preview runs a full TypeScript YCbCr → 8×8 DCT → Quantization → IDCT pipeline in your browser.
      </p>
    </footer>
  </main>
`;

// Mount interactive labs & wire cross-chapter state cleanly
const initialScene: SceneId = 'lighthouse';

const heroEl = document.getElementById('hero-mount')!;
const ch1El = document.getElementById('ch1-mount')!;
const ch2El = document.getElementById('ch2-mount')!;
const ch3El = document.getElementById('ch3-mount')!;
const ch4El = document.getElementById('ch4-mount')!;
const ch5El = document.getElementById('ch5-mount')!;

let quantHandle: ReturnType<typeof mountQuantizationLab> | null = null;
let zigzagHandle: ReturnType<typeof mountZigZagLab> | null = null;

const ch1Handle = mountChromaLab(ch1El, initialScene);

const ch2Handle = mountDctPlayground(ch2El, initialScene, (block, label) => {
  quantHandle?.setBlock(block, label);
});

quantHandle = mountQuantizationLab(
  ch3El,
  ch2Handle.getBlock(),
  ch2Handle.getLabel(),
  (quantized, quality, label) => {
    zigzagHandle?.setQuantized(quantized, quality, label);
  }
);

zigzagHandle = mountZigZagLab(
  ch4El,
  quantHandle.getQuantized(),
  ch2Handle.getLabel()
);

mountBreakJpegLab(ch5El);

let activeScene: SceneId = initialScene;

const heroHandle = mountHeroCompressor(heroEl, initialScene, (newScene) => {
  activeScene = newScene;
  ch1Handle.setScene(newScene);
  ch2Handle.setScene(newScene);
});

if (typeof document !== 'undefined' && document.fonts?.ready) {
  document.fonts.ready.then(() => {
    invalidateSceneCache('editorial');
    if (activeScene === 'editorial') {
      heroHandle.refreshScene();
      ch1Handle.setScene('editorial');
      ch2Handle.refreshScene();
    }
  });
}

// Top reading progress hairline & active chapter pill highlight
const progressFill = document.getElementById('progress-fill')!;
const navPills = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-nav]'));
const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-section]'));

function updateScrollUI(): void {
  const scrollTop = window.scrollY;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
  progressFill.style.width = `${pct.toFixed(2)}%`;

  let activeId = 'top';
  if (scrollTop + window.innerHeight >= document.documentElement.scrollHeight - 4) {
    activeId = sections[sections.length - 1]?.dataset.section || 'top';
  } else {
    const offset = window.innerHeight * 0.32;
    for (const sec of sections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= offset) {
        activeId = sec.dataset.section || 'top';
      }
    }
  }
  navPills.forEach((pill) => {
    const active = pill.dataset.nav === activeId;
    pill.classList.toggle('is-active', active);
    if (active) pill.setAttribute('aria-current', 'location');
    else pill.removeAttribute('aria-current');
  });
}

window.addEventListener('scroll', updateScrollUI, { passive: true });
window.addEventListener('resize', updateScrollUI, { passive: true });
updateScrollUI();
