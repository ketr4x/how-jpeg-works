# Squishing Light: How JPEG Works

[jpeg.ketrax.ovh](https://jpeg.ketrax.ovh)

![Preview](./public/thumbnail.png)

Interactive walkthrough of how baseline JPEG shrinks images by 90%+. The math pipeline in `src/engine/jpeg.ts` runs live in the browser: BT.601 RGB to YCbCr conversion, chroma subsampling, 8×8 2D DCT/IDCT, ISO/IEC 10918-1 Annex K quantization tables, zig-zag ordering, and run-length encoding. Test scenes are drawn on Canvas 2D in `src/scenes/procedural.ts`.

## What's in here

1. **Before/after compressor & 6× loupe:** Drag the split bar across four test scenes, zoom into 8×8 blocks, and adjust quality to see file size drop from 192 KB to a few kilobytes.
2. **YCbCr & chroma subsampling:** Inspect the Y, Cb, and Cr channels separately, blur luma vs. chroma independently, and compare `4:4:4`, `4:2:2`, `4:2:0`, and `4:1:1`.
3. **8×8 2D DCT builder:** Pick any block from the scene or paint your own 8×8 patch, toggle individual cosine basis tiles, or sweep the top-K frequency slider from 1 to 64.
4. **Quantization table inspector:** View Raw DCT, divisor table `Q`, and quantized values side by side, hover cells to inspect `round(DCT ÷ Q)`, and compare standard Annex K against uniform and inverted tables.
5. **Zig-zag scan & RLE:** Step through the diagonal scan order and watch trailing zeros collapse into an `EOB` token.
6. **Break JPEG sandbox:** Draw sharp text, red-on-blue strokes, 1px lines, or gradients, toggle a ×5 error heatmap, and trigger ringing, chroma bleed, and 8×8 blocking.

## Dev & build

```bash
npm install
npm run dev
```

```bash
npm run build
npm run preview
```

## License

[MIT](./LICENSE)
