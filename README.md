# Squishing Light: How JPEG Throws Away 90% of a Photo

![Squishing Light preview](./thumbnail.png)

An interactive visual essay showing how baseline JPEG shrinks photographs by 90% to 95%. Every diagram runs a real TypeScript implementation of the ISO/IEC 10918-1 pipeline in the browser (BT.601 YCbCr conversion, chroma subsampling, 2D orthonormal 8×8 DCT/IDCT, Annex K quantization tables, zig-zag scanning, run-length encoding, and entropy bit estimation), with all test scenes drawn procedurally on Canvas 2D.

## Interactive Labs

1. **FIG 00: Live Optical Compressor & 6× Loupe.** Drag a before/after divider across four procedural Canvas 2D scenes (*Lighthouse at Sunset*, *Botanical Still Life*, *Swiss Type & Test Chart*, and *Studio Rim Silhouette*), inspect 8×8 block boundaries through a 6× loupe, and adjust the quality slider to watch a 192 KB bitmap shrink to around 5–10 KB.
2. **FIG 01: Your Eyes Are Color-Blind (Sort Of).** Split any scene into Y (brightness), Cb (blue-yellow), and Cr (red-green) plates, blur brightness and color independently, and compare `4:4:4`, `4:2:2`, `4:2:0`, and `4:1:1` chroma subsampling.
3. **FIG 02: 64 Cosine Patterns (2D DCT Builder).** Pick any 8×8 block from the scene, or paint pixels directly on the 8×8 input grid. Click or drag across the 64 cosine basis tiles, or move the **Keep Top K Frequencies** slider from 1 to 64 to watch the patch rebuild from a flat average into the original square.
4. **FIG 03: Quantization Matrix Inspector.** Compare the Raw DCT, Divisor Table (Q), and Quantized Output grids side by side. Hover or focus any cell to see the exact `round(DCT ÷ Q)` calculation and rounding error, and compare *Standard JPEG (Annex K)*, *Uniform (Naive)*, and *Preserve High Freqs (Broken!)*.
5. **FIG 04: The Zig-Zag Scan & Run-Length Collapse.** Play, step, or click any cell on the quantized 8×8 grid to trace the diagonal scan order and watch trailing zeros collapse into a single `EOB` (End of Block) marker.
6. **FIG 05: Break JPEG (Artifact Sandbox).** Stamp sharp type, paint red-on-blue strokes, draw 1px lines, or fill a smooth sky gradient. Toggle the **×5 Error Heatmap** to inspect per-pixel error and provoke mosquito ringing, chroma bleed, and 8×8 blocking.

## Local Development

```bash
npm install
npm run dev      # Start local Vite dev server
npm run build    # Type-check and build static output to dist/
npm run preview  # Preview the production dist/ bundle
```

`vite.config.ts` sets `base: './'`, so `dist/` deploys cleanly to GitHub Pages, Vercel, Netlify, or any static file server.

## License

MIT. See [LICENSE](./LICENSE).
