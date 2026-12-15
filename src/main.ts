import './styles/theme.css';
import './styles/chapters.css';

import { mountHeroCompressor } from './components/HeroCompressor';
import { mountChromaLab } from './components/ChromaLab';
import { mountDctPlayground } from './components/DctPlayground';
import { mountQuantizationLab } from './components/QuantizationLab';
import { mountZigZagLab } from './components/ZigZagLab';
import { mountBreakJpegLab } from './components/BreakJpegLab';
import { type SceneId } from './scenes/procedural';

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
    <!-- ================================================================
         HERO & OPENING HOOK
         ================================================================ -->
    <section class="hero-section" data-section="top">
      <div class="prose">
        <div class="hero-kicker">
          <span><span class="dot"></span>Interactive Optical Essay · ~8 Min Read &amp; Play</span>
          <span>ISO/IEC 10918-1 · REAL-TIME MATH</span>
        </div>
        <h1>Squishing Light:<br />How JPEG Throws Away 90% of a Photo</h1>
        <p class="lead">
          Every time you snap a photo, your camera records millions of raw red, green, and blue numbers.
          Before that image ever reaches a friend’s phone, JPEG quietly deletes <strong>90% to 95%</strong> of the data—and somehow your brain barely notices.
          Drag the slider and sweep the 6× darkroom loupe below to catch the illusion in the act.
        </p>
      </div>

      <div class="bench-wrap" id="hero-mount"></div>

      <div class="prose">
        <p>
          Look closely through the magnifying glass at <span class="inline-code">Q = 20%</span>.
          A <strong>192 KB</strong> raw bitmap has been crushed down to roughly <strong>6–12 KB</strong>—over 93% of the original bytes gone.
          From arm’s length the sunset still glows, yet inside the loupe you can spot faint rectangular seams every <strong>8 pixels</strong> and tiny ripples clinging to the stripes of the lighthouse.
        </p>
        <p>
          Those fingerprints aren’t accidents. JPEG isn’t a generic file zipper like ZIP or PNG—it is a carefully engineered <strong>optical heist</strong> built around human biology, trigonometry, and strategic forgetting.
          Over the next five benches, we will run the real JPEG math step-by-step on this exact photo.
        </p>
      </div>
    </section>

    <!-- ================================================================
         CHAPTER 1: YCbCr & CHROMA SUBSAMPLING
         ================================================================ -->
    <section class="chapter" id="ch1" data-section="ch1">
      <div class="prose">
        <div class="chapter-header">
          <div class="chapter-eyebrow">Chapter 01 · Human Perception</div>
          <h2>Your Eyes Are Color-Blind (Sort Of)</h2>
        </div>
        <p>
          Screens store photos as <strong>Red, Green, and Blue</strong>, giving all three channels identical resolution.
          Your eyes don’t work like a screen. Your retina packs roughly <strong>120 million rod cells</strong> tuned to raw brightness, versus only <strong>6 million cone cells</strong> tuned to color.
          We are extraordinarily sensitive to sharp shadows and edges, yet surprisingly forgiving when pure color is slightly blurry.
        </p>
        <p>
          JPEG’s first move is a clean coordinate rotation called <strong>YCbCr</strong>.
          Instead of R, G, and B, every pixel is split into one brightness channel (<strong>Y</strong>, luminance) and two color-difference channels: blue–yellow (<strong>Cb</strong>) and red–green (<strong>Cr</strong>).
          Because brightness now lives alone in <strong>Y</strong>, JPEG can aggressively blur and shrink the color channels—a trick called <strong>chroma subsampling</strong>.
        </p>
      </div>

      <div class="bench-wrap" id="ch1-mount"></div>

      <div class="prose">
        <div class="callout-note">
          <strong>Try the shock test above:</strong> Click <em>“Try: Blur Color 4×”</em> and compare the result to the original—it still looks remarkably sharp.
          Now click <em>“Try: Blur Luma 4×”</em>. The exact same amount of blur applied to brightness ruins the photograph instantly.
          By storing <strong>Cb</strong> and <strong>Cr</strong> at half resolution in both directions (<span class="inline-code">4:2:0</span>), JPEG cuts raw pixel data in <strong>half</strong> before the famous math even starts.
        </div>
      </div>
    </section>

    <!-- ================================================================
         CHAPTER 2: THE 64 MAGIC CHECKERBOARDS (2D DCT)
         ================================================================ -->
    <section class="chapter" id="ch2" data-section="ch2">
      <div class="prose">
        <div class="chapter-header">
          <div class="chapter-eyebrow">Chapter 02 · Frequency Space</div>
          <h2>The 64 Magic Checkerboards</h2>
        </div>
        <p>
          Half the data is gone, but we still need to drop another 80%.
          To do that, JPEG slices each channel into tiny <strong>8×8 pixel tiles</strong>—64 pixels at a time—and asks a brilliant question:
          <em>instead of listing 64 individual pixel brightnesses, can we describe this tile as a recipe of smooth waves?</em>
        </p>
        <p>
          Meet the <strong>2D Discrete Cosine Transform (DCT)</strong>.
          Every possible 8×8 grayscale patch in the universe—whether it’s a lighthouse stripe, a face, or random scribbles you paint yourself—can be rebuilt <em>with zero error</em> by adding together weighted copies of the <strong>64 cosine checkerboards</strong> below.
          The top-left tile (<span class="inline-code">DC</span>) is pure average brightness. Moving right adds faster horizontal stripes; moving down adds faster vertical stripes; the bottom-right corner is a frantic 1-pixel checkerboard.
        </p>
      </div>

      <div class="bench-wrap" id="ch2-mount"></div>

      <div class="prose">
        <p>
          Drag the <strong>Keep Top K Frequencies</strong> slider down to <strong>1</strong> and slowly sweep upward.
          Watch the magic: by the time you reach just <strong>8 to 12 waves</strong>—less than a fifth of the grid—the reconstructed 8×8 patch is already almost indistinguishable from the original.
          Notice how the magnitude bars under the bottom-right tiles are tiny. Real photographs put nearly all of their energy into the gentle top-left waves.
        </p>
        <p>
          Crucially, the DCT itself hasn’t thrown away a single bit yet—with all 64 waves active, it’s completely reversible.
          All the DCT did was <strong>sort the information</strong> by how much your eyes care about it, piling the precious structure in the top-left corner and herding the invisible high-frequency fuzz into the bottom-right.
        </p>
      </div>
    </section>

    <!-- ================================================================
         CHAPTER 3: QUANTIZATION
         ================================================================ -->
    <section class="chapter" id="ch3" data-section="ch3">
      <div class="prose">
        <div class="chapter-header">
          <div class="chapter-eyebrow">Chapter 03 · Lossy Compression</div>
          <h2>Quantization: The Art of Forgetting</h2>
        </div>
        <p>
          Now comes the only step in JPEG that actually throws information away—and it is astonishingly simple.
          Take the 8×8 grid of DCT weights from the exact block you just inspected, divide every number by a matching step size from a <strong>Quantization Table (Q)</strong>, and <strong>round to the nearest whole integer</strong>.
        </p>
        <p>
          Here is the secret sauce of JPEG’s standard <strong>Annex K table</strong>: the divisors in the top-left corner are small (keeping gentle shading accurate), while the divisors in the bottom-right corner are huge (often 100+).
          When a small high-frequency weight gets divided by 140 and rounded, it collapses straight to <strong>zero</strong>.
          Hover over any cell below to inspect the exact division, reconstruction, and rounding error—and try switching presets to see what happens when JPEG forgets the wrong frequencies.
        </p>
      </div>

      <div class="bench-wrap" id="ch3-mount"></div>

      <div class="prose">
        <p>
          Switch to <strong>“Preserve High Freqs (Broken!)”</strong> and glance at the tiny <em>After Q</em> patch.
          Even with the same average compression strength, protecting fine high-frequency jitter while coarsely rounding the top-left DC and low frequencies immediately shatters the block’s brightness and tone.
          That’s why JPEG’s Annex K matrix was painstakingly tuned by vision scientists in the late 1980s through psychovisual experiments on human observers.
        </p>
      </div>
    </section>

    <!-- ================================================================
         CHAPTER 4: ZIG-ZAG & RUN-LENGTH COLLAPSE
         ================================================================ -->
    <section class="chapter" id="ch4" data-section="ch4">
      <div class="prose">
        <div class="chapter-header">
          <div class="chapter-eyebrow">Chapter 04 · Entropy Coding</div>
          <h2>The Zig-Zag Snake &amp; Run-Length Collapse</h2>
        </div>
        <p>
          Quantization just turned ~80% of our 8×8 matrix into zeros, all huddled together in the bottom-right triangle.
          If we saved the grid row by row, those zeros would be chopped up by nonzero numbers at the start of each new line.
        </p>
        <p>
          Instead, JPEG unspools the 8×8 grid along a clever <strong>diagonal zig-zag path</strong>, visiting the lowest frequencies first and spiraling toward the highest.
          That packs all the surviving nonzero weights up front and merges the remaining sea of zeros into one uninterrupted tail.
          Instead of writing forty zeros in a row, JPEG emits a single 4-bit codeword—<strong>EOB (End of Block)</strong>—meaning <em>“everything else in this 8×8 square is zero, move on!”</em>
        </p>
      </div>

      <div class="bench-wrap" id="ch4-mount"></div>

      <div class="prose">
        <p>
          Hit <strong>Play Scan</strong> to watch the snake collect the few surviving coefficients and snap shut with <span class="inline-code">EOB</span>.
          Finally, JPEG packs those compact <span class="inline-code">(zero-run, value)</span> pairs with <strong>Huffman coding</strong>—giving common symbols like <span class="inline-code">EOB</span> and small <span class="inline-code">±1</span> weights the shortest bit strings.
          Across 1,000 blocks, 192,000 raw bytes melt into ~10,000 bytes.
        </p>
      </div>
    </section>

    <!-- ================================================================
         CHAPTER 5: BREAK JPEG! ARTIFACT SANDBOX
         ================================================================ -->
    <section class="chapter" id="ch5" data-section="ch5">
      <div class="prose">
        <div class="chapter-header">
          <div class="chapter-eyebrow">Chapter 05 · Stress Test</div>
          <h2>Break JPEG Yourself</h2>
        </div>
        <p>
          Every assumption JPEG makes about “natural photographs” is also a weakness you can exploit.
          JPEG assumes colors change gently, edges aren’t razor-sharp synthetic 1-pixel steps, and neighboring 8×8 blocks blend softly.
          Give it crisp typography, neon red-on-blue graphics, or subtle gradients squeezed too hard—and the underlying math bursts straight through the surface.
        </p>
        <p>
          Use the specimen tools below to sabotage the encoder in real time.
          Toggle the <strong>×5 Error Heatmap</strong> to illuminate the invisible math residuals glowing around every artifact, and see if you can unlock all three classic JPEG failure modes.
        </p>
      </div>

      <div class="bench-wrap" id="ch5-mount"></div>

      <div class="prose">
        <p>
          Once you’ve seen mosquito ringing ripple out of truncated cosine waves, chroma bleed smear red ink across blue paper in <span class="inline-code">4:2:0</span>, and 8×8 blocks fracture a twilight sky, you’ll never look at a compressed meme or web photo the same way again.
          Every JPEG on the internet is a quiet negotiation between <strong>trigonometry</strong>, <strong>human eyeballs</strong>, and <strong>how much light you’re willing to throw away</strong>.
        </p>
      </div>
    </section>

    <footer class="colophon">
      <div class="colophon-grid">
        <span>SQUISHING LIGHT · BUILT WITH ZERO AI ASSETS</span>
        <span>GENUINE BT.601 · 2D DCT-II · ANNEX K · RLE</span>
      </div>
      <p style="margin-top:10px; font-size:13px; color:var(--ink-muted);">
        All test photographs are synthesized deterministically in real time via Canvas 2D geometry, and every JPEG preview runs a full TypeScript YCbCr → 8×8 DCT → Quantization → IDCT pipeline directly in your browser.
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
  'Lighthouse · Block (27, 11)',
  (quantized, quality, label) => {
    zigzagHandle?.setQuantized(quantized, quality, label);
  }
);

zigzagHandle = mountZigZagLab(
  ch4El,
  quantHandle.getQuantized(),
  'Lighthouse · Block (27, 11)'
);

mountBreakJpegLab(ch5El);

mountHeroCompressor(heroEl, initialScene, (newScene) => {
  ch1Handle.setScene(newScene);
  ch2Handle.setScene(newScene);
});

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
  const offset = window.innerHeight * 0.32;
  for (const sec of sections) {
    const rect = sec.getBoundingClientRect();
    if (rect.top <= offset) {
      activeId = sec.dataset.section || 'top';
    }
  }
  navPills.forEach((pill) => {
    pill.classList.toggle('is-active', pill.dataset.nav === activeId);
  });
}

window.addEventListener('scroll', updateScrollUI, { passive: true });
window.addEventListener('resize', updateScrollUI, { passive: true });
updateScrollUI();
