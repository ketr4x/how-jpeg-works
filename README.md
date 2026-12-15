# Squishing Light: How JPEG Throws Away 90% of a Photo

![Squishing Light preview](./thumbnail.png)

An interactive Swiss photolab explorable essay demonstrating how JPEG compresses photographic images by 90%–95% using genuine, real-time JPEG mathematics directly in the browser—with **zero external or AI-generated image assets**.

## What’s Inside

Every interactive specimen bench runs a full TypeScript implementation of the baseline ISO/IEC 10918-1 JPEG pipeline (BT.601 YCbCr conversion, chroma subsampling, 2D orthonormal 8×8 DCT/IDCT, standard Annex K luminance & chrominance quantization tables, zig-zag scanning, run-length encoding, and entropy size estimation):

- **FIG 00 — Live Optical Compressor & 6× Loupe:** Drag a before/after split divider across 4 deterministic procedural Canvas 2D scenes (*Lighthouse at Sunset*, *Botanical Still Life*, *Swiss Type & Test Chart*, *Studio Rim Silhouette*), sweep a live 6× optical loupe with optional 8×8 block boundary guides, and watch raw 192 KB bitmaps drop to ~5–10 KB.
- **FIG 01 — Your Eyes Are Color-Blind (Sort Of):** Separate any scene into **Y (Brightness)**, **Cb (Blue–Yellow)**, and **Cr (Red–Green)** specimen plates, compare independent brightness vs. color blur, and switch between `4:4:4`, `4:2:2`, `4:2:0`, and `4:1:1` chroma subsampling.
- **FIG 02 — The 64 Magic Checkerboards (2D DCT Builder):** Sample any 8×8 block from the live photo—or paint your own 8×8 pixels directly—then click/drag across all 64 cosine basis tiles or slide **Keep Top K Frequencies (`1 → 64`)** to watch the patch morph from flat DC gray back into the original block.
- **FIG 03 — Quantization Matrix Inspector:** Inspect synchronized **Raw DCT**, **Divisor Table (Q)**, and **Quantized Output** grids side-by-side. Hover any cell for the exact `round(DCT ÷ Q)` reconstruction equation, and compare *Standard JPEG (Annex K)*, *Uniform (Naive)*, and *Preserve High Freqs (Broken!)*.
- **FIG 04 — The Zig-Zag Snake & Run-Length Collapse:** Step or play the animated diagonal zig-zag scanner across the live quantized 8×8 block and watch trailing zeros collapse into a single `EOB` (End of Block) token.
- **FIG 05 — Break JPEG! (Artifact Sandbox):** Draw and stamp razor-sharp type, red-on-blue strokes, 1px lines, checkerboards, and soft sky gradients with a live **×5 Error Heatmap** toggle and 3 discovery challenges (*Mosquito Ringing*, *Chroma Bleed*, and *8×8 Blocking*).

## Local Development & Static Build

```bash
npm install
npm run dev      # Start local Vite dev server
npm run build    # Type-check and output static site to dist/
npm run preview  # Preview the production dist/ bundle
```

Configured with `base: './'` in `vite.config.ts` so `dist/` deploys cleanly to GitHub Pages, Vercel, Netlify, or any static file host.

## License

MIT — see [LICENSE](./LICENSE).
