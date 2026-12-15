/**
 * Genuine JPEG Mathematical Pipeline (BT.601 YCbCr, Chroma Subsampling,
 * 2D Orthonormal 8x8 DCT/IDCT, ISO/IEC 10918-1 Annex K Quantization,
 * Zig-Zag Scan, Run-Length Encoding, and Entropy Size Estimator).
 */

export type SubsamplingMode = '4:4:4' | '4:2:2' | '4:2:0' | '4:1:1';
export type QuantPreset = 'standard' | 'uniform' | 'highpass';

// Standard JPEG Annex K Table K.1 (Luminance Quantization Matrix)
export const STD_LUMA_Q = new Uint8Array([
  16, 11, 10, 16, 24, 40, 51, 61,
  12, 12, 14, 19, 26, 58, 60, 55,
  14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77,
  24, 35, 55, 64, 81, 104, 113, 92,
  49, 64, 78, 87, 103, 121, 120, 101,
  72, 92, 95, 98, 112, 100, 103, 99,
]);

// Standard JPEG Annex K Table K.2 (Chrominance Quantization Matrix)
export const STD_CHROMA_Q = new Uint8Array([
  17, 18, 24, 47, 99, 99, 99, 99,
  18, 21, 26, 66, 99, 99, 99, 99,
  24, 26, 56, 99, 99, 99, 99, 99,
  47, 66, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
]);

// Standard 8x8 Zig-Zag Scan Order as [row (v), col (u)] pairs
export const ZIGZAG_COORDS: ReadonlyArray<readonly [number, number]> = [
  [0, 0], [0, 1], [1, 0], [2, 0], [1, 1], [0, 2], [0, 3], [1, 2],
  [2, 1], [3, 0], [4, 0], [3, 1], [2, 2], [1, 3], [0, 4], [0, 5],
  [1, 4], [2, 3], [3, 2], [4, 1], [5, 0], [6, 0], [5, 1], [4, 2],
  [3, 3], [2, 4], [1, 5], [0, 6], [0, 7], [1, 6], [2, 5], [3, 4],
  [4, 3], [5, 2], [6, 1], [7, 0], [7, 1], [6, 2], [5, 3], [4, 4],
  [3, 5], [2, 6], [1, 7], [2, 7], [3, 6], [4, 5], [5, 4], [6, 3],
  [7, 2], [7, 3], [6, 4], [5, 5], [4, 6], [3, 7], [4, 7], [5, 6],
  [6, 5], [7, 4], [7, 5], [6, 6], [5, 7], [6, 7], [7, 6], [7, 7],
];

export const ZIGZAG_FLAT = new Uint8Array(
  ZIGZAG_COORDS.map(([r, c]) => r * 8 + c)
);

// Precomputed 8x8 orthonormal 1D DCT matrix: DCT_MAT[u * 8 + x]
const DCT_MAT = new Float32Array(64);
for (let u = 0; u < 8; u++) {
  const alpha = u === 0 ? Math.SQRT1_2 / 2 : 0.5;
  for (let x = 0; x < 8; x++) {
    DCT_MAT[u * 8 + x] = alpha * Math.cos(((2 * x + 1) * u * Math.PI) / 16);
  }
}

export function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * BT.601 Full-Range RGB -> YCbCr conversion (JFIF standard)
 */
export function rgbToYCbCrPlanes(src: ImageData): {
  width: number;
  height: number;
  y: Float32Array;
  cb: Float32Array;
  cr: Float32Array;
} {
  const { width, height, data } = src;
  const n = width * height;
  const y = new Float32Array(n);
  const cb = new Float32Array(n);
  const cr = new Float32Array(n);

  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    y[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    cb[i] = -0.168736 * r - 0.331264 * g + 0.5 * b + 128;
    cr[i] = 0.5 * r - 0.418688 * g - 0.081312 * b + 128;
  }

  return { width, height, y, cb, cr };
}

/**
 * BT.601 Full-Range YCbCr -> RGB ImageData
 */
export function yCbCrPlanesToImageData(
  width: number,
  height: number,
  y: Float32Array,
  cb: Float32Array,
  cr: Float32Array
): ImageData {
  const out = new ImageData(width, height);
  const dst = out.data;
  const n = width * height;

  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const yv = y[i];
    const cbv = cb[i] - 128;
    const crv = cr[i] - 128;

    const r = yv + 1.402 * crv;
    const g = yv - 0.344136 * cbv - 0.714136 * crv;
    const b = yv + 1.772 * cbv;

    dst[p] = r < 0 ? 0 : r > 255 ? 255 : (r + 0.5) | 0;
    dst[p + 1] = g < 0 ? 0 : g > 255 ? 255 : (g + 0.5) | 0;
    dst[p + 2] = b < 0 ? 0 : b > 255 ? 255 : (b + 0.5) | 0;
    dst[p + 3] = 255;
  }

  return out;
}

/**
 * Visual false-color plates for Chapter 1 (Y grayscale, Cb blue-yellow, Cr red-green)
 */
export function renderChannelPlate(
  width: number,
  height: number,
  plane: Float32Array,
  channel: 'y' | 'cb' | 'cr'
): ImageData {
  const out = new ImageData(width, height);
  const dst = out.data;
  const n = width * height;

  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const v = plane[i];
    if (channel === 'y') {
      const c = v < 0 ? 0 : v > 255 ? 255 : (v + 0.5) | 0;
      dst[p] = c;
      dst[p + 1] = c;
      dst[p + 2] = c;
    } else if (channel === 'cb') {
      // Neutral Y=128, Cr=128 -> shows true blue-yellow chroma axis
      const cbv = v - 128;
      const r = 128;
      const g = 128 - 0.344136 * cbv;
      const b = 128 + 1.772 * cbv;
      dst[p] = clampByte(r);
      dst[p + 1] = clampByte(g);
      dst[p + 2] = clampByte(b);
    } else {
      // Neutral Y=128, Cb=128 -> shows true red-green chroma axis
      const crv = v - 128;
      const r = 128 + 1.402 * crv;
      const g = 128 - 0.714136 * crv;
      const b = 128;
      dst[p] = clampByte(r);
      dst[p + 1] = clampByte(g);
      dst[p + 2] = clampByte(b);
    }
    dst[p + 3] = 255;
  }

  return out;
}

/**
 * Downsample and reconstruct a single plane according to chroma subsampling mode
 */
export function applySubsampling(
  plane: Float32Array,
  width: number,
  height: number,
  mode: SubsamplingMode
): Float32Array {
  if (mode === '4:4:4') return new Float32Array(plane);

  const stepX = mode === '4:1:1' ? 4 : 2;
  const stepY = mode === '4:2:0' ? 2 : 1;
  const out = new Float32Array(width * height);

  for (let by = 0; by < height; by += stepY) {
    const yEnd = Math.min(by + stepY, height);
    for (let bx = 0; bx < width; bx += stepX) {
      const xEnd = Math.min(bx + stepX, width);
      let sum = 0;
      let count = 0;
      for (let y = by; y < yEnd; y++) {
        const rowOff = y * width;
        for (let x = bx; x < xEnd; x++) {
          sum += plane[rowOff + x];
          count++;
        }
      }
      const avg = sum / count;
      for (let y = by; y < yEnd; y++) {
        const rowOff = y * width;
        for (let x = bx; x < xEnd; x++) {
          out[rowOff + x] = avg;
        }
      }
    }
  }

  return out;
}

/**
 * Fast separable 2-pass box blur (approximates Gaussian) in O(W*H) time
 */
export function blurPlane(
  plane: Float32Array,
  width: number,
  height: number,
  radius: number
): Float32Array {
  const r = Math.round(radius);
  if (r <= 0) return new Float32Array(plane);

  let src: Float32Array = new Float32Array(plane);
  const tmp = new Float32Array(width * height);

  // Two passes for smooth Gaussian-like falloff
  for (let pass = 0; pass < 2; pass++) {
    // Horizontal sliding-window pass
    for (let y = 0; y < height; y++) {
      const row = y * width;
      let sum = 0;
      let cnt = 0;
      const initEnd = Math.min(width - 1, r);
      for (let k = 0; k <= initEnd; k++) {
        sum += src[row + k];
        cnt++;
      }
      tmp[row] = sum / cnt;
      for (let x = 1; x < width; x++) {
        const addIdx = x + r;
        if (addIdx < width) {
          sum += src[row + addIdx];
          cnt++;
        }
        const remIdx = x - r - 1;
        if (remIdx >= 0) {
          sum -= src[row + remIdx];
          cnt--;
        }
        tmp[row + x] = sum / cnt;
      }
    }

    // Vertical sliding-window pass
    const dst = new Float32Array(width * height);
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let cnt = 0;
      const initEnd = Math.min(height - 1, r);
      for (let k = 0; k <= initEnd; k++) {
        sum += tmp[k * width + x];
        cnt++;
      }
      dst[x] = sum / cnt;
      for (let y = 1; y < height; y++) {
        const addIdx = y + r;
        if (addIdx < height) {
          sum += tmp[addIdx * width + x];
          cnt++;
        }
        const remIdx = y - r - 1;
        if (remIdx >= 0) {
          sum -= tmp[remIdx * width + x];
          cnt--;
        }
        dst[y * width + x] = sum / cnt;
      }
    }
    src = dst;
  }

  return src;
}

/**
 * Scale an 8x8 base quantization matrix using the standard IJG quality curve (1..100)
 */
export function scaleQuantMatrix(
  base: Uint8Array,
  quality: number,
  preset: QuantPreset = 'standard'
): Uint8Array {
  const q = Math.max(1, Math.min(100, Math.round(quality)));
  const scale = q < 50 ? Math.floor(5000 / q) : 200 - q * 2;
  const scaled = new Uint8Array(64);

  if (preset === 'standard') {
    for (let i = 0; i < 64; i++) {
      const v = Math.floor((base[i] * scale + 50) / 100);
      scaled[i] = v < 1 ? 1 : v > 255 ? 255 : v;
    }
    return scaled;
  }

  if (preset === 'uniform') {
    let sum = 0;
    for (let i = 0; i < 64; i++) {
      const v = Math.floor((base[i] * scale + 50) / 100);
      sum += v < 1 ? 1 : v > 255 ? 255 : v;
    }
    const avg = Math.max(1, Math.min(255, Math.round(sum / 64)));
    scaled.fill(avg);
    return scaled;
  }

  // 'highpass': intentionally inverted priority (ruins low frequencies, spares noise)
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const mirrorIdx = (7 - r) * 8 + (7 - c);
      const v = Math.floor((base[mirrorIdx] * scale + 50) / 100);
      scaled[r * 8 + c] = v < 1 ? 1 : v > 255 ? 255 : v;
    }
  }
  return scaled;
}

const SCRATCH_TMP = new Float32Array(64);

/**
 * Forward 2D DCT-II on an 8x8 block (values already level-shifted by -128)
 */
export function forwardDCT8x8(block: Float32Array, out = new Float32Array(64)): Float32Array {
  // SCRATCH_TMP = DCT_MAT * block
  for (let u = 0; u < 8; u++) {
    const uRow = u * 8;
    for (let x = 0; x < 8; x++) {
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        sum += DCT_MAT[uRow + k] * block[k * 8 + x];
      }
      SCRATCH_TMP[uRow + x] = sum;
    }
  }
  // out = SCRATCH_TMP * DCT_MAT^T
  for (let u = 0; u < 8; u++) {
    const uRow = u * 8;
    for (let v = 0; v < 8; v++) {
      const vRow = v * 8;
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        sum += SCRATCH_TMP[uRow + k] * DCT_MAT[vRow + k];
      }
      out[uRow + v] = sum;
    }
  }
  return out;
}

/**
 * Inverse 2D DCT-II on an 8x8 coefficient block (returns level-shifted pixels)
 */
export function inverseDCT8x8(coeffs: Float32Array, out = new Float32Array(64)): Float32Array {
  // SCRATCH_TMP = DCT_MAT^T * coeffs
  for (let y = 0; y < 8; y++) {
    const yRow = y * 8;
    for (let v = 0; v < 8; v++) {
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        sum += DCT_MAT[k * 8 + y] * coeffs[k * 8 + v];
      }
      SCRATCH_TMP[yRow + v] = sum;
    }
  }
  // out = SCRATCH_TMP * DCT_MAT
  for (let y = 0; y < 8; y++) {
    const yRow = y * 8;
    for (let x = 0; x < 8; x++) {
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        sum += SCRATCH_TMP[yRow + k] * DCT_MAT[k * 8 + x];
      }
      out[yRow + x] = sum;
    }
  }
  return out;
}

/**
 * Generate the normalized [-1, +1] visual 8x8 pattern for DCT basis function (v, u)
 */
export function getBasisPattern(v: number, u: number): Float32Array {
  const pat = new Float32Array(64);
  for (let y = 0; y < 8; y++) {
    const cy = Math.cos(((2 * y + 1) * v * Math.PI) / 16);
    for (let x = 0; x < 8; x++) {
      const cx = Math.cos(((2 * x + 1) * u * Math.PI) / 16);
      pat[y * 8 + x] = cy * cx;
    }
  }
  return pat;
}

export interface RleToken {
  kind: 'dc' | 'ac' | 'zrl' | 'eob';
  zeroRun: number;
  value: number;
  zigIndex: number;
}

export interface RleResult {
  zigzagValues: Int16Array;
  tokens: RleToken[];
  trailingZeros: number;
  nonZeroCount: number;
  naiveCount: number;
  rleTokenCount: number;
  estimatedBits: number;
}

function bitCategory(v: number): number {
  const a = Math.abs(v);
  if (a === 0) return 0;
  return Math.floor(Math.log2(a)) + 1;
}

/**
 * Zig-zag scan + JPEG Run-Length Encoding (RLE) + realistic Huffman/VLI bit estimate
 */
export function encodeBlockRLE(quantized: Int16Array): RleResult {
  const zigzagValues = new Int16Array(64);
  let lastNonZero = 0;
  let nonZeroCount = 0;

  for (let z = 0; z < 64; z++) {
    const val = quantized[ZIGZAG_FLAT[z]];
    zigzagValues[z] = val;
    if (val !== 0) {
      nonZeroCount++;
      lastNonZero = z;
    }
  }

  const tokens: RleToken[] = [];
  // DC coefficient (differential coded in real JPEG; estimate Huffman prefix + VLI bits)
  const dcVal = zigzagValues[0];
  tokens.push({ kind: 'dc', zeroRun: 0, value: dcVal, zigIndex: 0 });
  let bits = 3 + bitCategory(dcVal);

  let zeroRun = 0;
  for (let z = 1; z <= lastNonZero; z++) {
    const val = zigzagValues[z];
    if (val === 0) {
      zeroRun++;
      if (zeroRun === 16) {
        // ZRL (Zero Run Length: 16 consecutive zeros) marker
        tokens.push({ kind: 'zrl', zeroRun: 16, value: 0, zigIndex: z });
        bits += 11;
        zeroRun = 0;
      }
    } else {
      const cat = bitCategory(val);
      tokens.push({ kind: 'ac', zeroRun, value: val, zigIndex: z });
      // Typical Annex K Huffman code length for (run, size) + VLI amplitude bits
      bits += 3 + Math.min(8, Math.floor(zeroRun * 0.7) + cat) + cat;
      zeroRun = 0;
    }
  }

  const trailingZeros = 63 - lastNonZero;
  if (trailingZeros > 0) {
    tokens.push({ kind: 'eob', zeroRun: trailingZeros, value: 0, zigIndex: lastNonZero + 1 });
    bits += 4; // EOB symbol (0x00) is 4 bits in standard luminance AC Huffman table
  }

  return {
    zigzagValues,
    tokens,
    trailingZeros,
    nonZeroCount,
    naiveCount: 64,
    rleTokenCount: tokens.length,
    estimatedBits: bits,
  };
}

/**
 * Extract an 8x8 grayscale luminance block from an ImageData at block-aligned (bx, by)
 */
export function extractLumaBlock(
  src: ImageData,
  pixelX: number,
  pixelY: number
): Float32Array {
  const block = new Float32Array(64);
  const { width, height, data } = src;
  const x0 = Math.max(0, Math.min(width - 8, pixelX));
  const y0 = Math.max(0, Math.min(height - 8, pixelY));

  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const p = ((y0 + y) * width + (x0 + x)) * 4;
      block[y * 8 + x] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    }
  }
  return block;
}

export interface CompressOptions {
  quality: number;
  subsampling?: SubsamplingMode;
  preset?: QuantPreset;
  computeDiff?: boolean;
  diffGain?: number;
}

export interface CompressResult {
  imageData: ImageData;
  diffImageData?: ImageData;
  rawBytes: number;
  estimatedBytes: number;
  compressionRatio: number;
  percentThrownAway: number;
  zeroCoeffPercent: number;
  psnr: number;
  meanAbsError: number;
  chromaBleedScore: number;
  ringingScore: number;
  blockingScore: number;
}

function downsamplePlane(
  plane: Float32Array,
  width: number,
  height: number,
  stepX: number,
  stepY: number
): { data: Float32Array; width: number; height: number } {
  if (stepX === 1 && stepY === 1) {
    return { data: plane, width, height };
  }
  const dw = Math.ceil(width / stepX);
  const dh = Math.ceil(height / stepY);
  const out = new Float32Array(dw * dh);
  for (let dy = 0; dy < dh; dy++) {
    const y0 = dy * stepY;
    const y1 = Math.min(y0 + stepY, height);
    for (let dx = 0; dx < dw; dx++) {
      const x0 = dx * stepX;
      const x1 = Math.min(x0 + stepX, width);
      let sum = 0;
      let cnt = 0;
      for (let y = y0; y < y1; y++) {
        const row = y * width;
        for (let x = x0; x < x1; x++) {
          sum += plane[row + x];
          cnt++;
        }
      }
      out[dy * dw + dx] = sum / cnt;
    }
  }
  return { data: out, width: dw, height: dh };
}

function upsamplePlane(
  small: Float32Array,
  sw: number,
  sh: number,
  dstW: number,
  dstH: number,
  stepX: number,
  stepY: number
): Float32Array {
  if (stepX === 1 && stepY === 1) {
    return small;
  }
  const out = new Float32Array(dstW * dstH);
  for (let y = 0; y < dstH; y++) {
    const fy = (y + 0.5) / stepY - 0.5;
    const y0 = Math.max(0, Math.min(sh - 1, Math.floor(fy)));
    const y1 = Math.min(sh - 1, y0 + 1);
    const ty = Math.max(0, Math.min(1, fy - y0));
    const row0 = y0 * sw;
    const row1 = y1 * sw;
    const dstRow = y * dstW;
    for (let x = 0; x < dstW; x++) {
      const fx = (x + 0.5) / stepX - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(fx)));
      const x1 = Math.min(sw - 1, x0 + 1);
      const tx = Math.max(0, Math.min(1, fx - x0));
      const top = small[row0 + x0] * (1 - tx) + small[row0 + x1] * tx;
      const bot = small[row1 + x0] * (1 - tx) + small[row1 + x1] * tx;
      out[dstRow + x] = top * (1 - ty) + bot * ty;
    }
  }
  return out;
}

function processPlaneBlocks(
  plane: Float32Array,
  width: number,
  height: number,
  qMat: Uint8Array
): {
  out: Float32Array;
  totalCoeffs: number;
  zeroCoeffs: number;
  totalBits: number;
} {
  const out = new Float32Array(width * height);
  const block = new Float32Array(64);
  const dct = new Float32Array(64);
  const deq = new Float32Array(64);
  const recon = new Float32Array(64);
  const quant = new Int16Array(64);

  let totalCoeffs = 0;
  let zeroCoeffs = 0;
  let totalBits = 0;
  let prevDC = 0;

  for (let by = 0; by < height; by += 8) {
    for (let bx = 0; bx < width; bx += 8) {
      // Load level-shifted 8x8 block
      for (let y = 0; y < 8; y++) {
        const sy = Math.min(by + y, height - 1) * width;
        const dy = y * 8;
        for (let x = 0; x < 8; x++) {
          const sx = Math.min(bx + x, width - 1);
          block[dy + x] = plane[sy + sx] - 128;
        }
      }

      forwardDCT8x8(block, dct);

      for (let i = 0; i < 64; i++) {
        const q = Math.round(dct[i] / qMat[i]);
        quant[i] = q;
        deq[i] = q * qMat[i];
        if (q === 0) zeroCoeffs++;
      }
      totalCoeffs += 64;

      // Fast entropy bit estimate (accounting for DPCM on DC + RLE on AC)
      const dcDiff = quant[0] - prevDC;
      prevDC = quant[0];
      let blockBits = 3 + bitCategory(dcDiff);

      let lastNZ = 0;
      for (let z = 1; z < 64; z++) {
        if (quant[ZIGZAG_FLAT[z]] !== 0) lastNZ = z;
      }
      let zRun = 0;
      for (let z = 1; z <= lastNZ; z++) {
        const v = quant[ZIGZAG_FLAT[z]];
        if (v === 0) {
          zRun++;
          if (zRun === 16) {
            blockBits += 11;
            zRun = 0;
          }
        } else {
          const cat = bitCategory(v);
          blockBits += 2.6 + Math.min(7, zRun * 0.6 + cat * 0.85) + cat;
          zRun = 0;
        }
      }
      if (lastNZ < 63) blockBits += 4;
      totalBits += blockBits;

      inverseDCT8x8(deq, recon);

      for (let y = 0; y < 8; y++) {
        if (by + y >= height) break;
        const dy = (by + y) * width;
        const sy = y * 8;
        for (let x = 0; x < 8; x++) {
          if (bx + x >= width) break;
          const val = recon[sy + x] + 128;
          out[dy + bx + x] = val < 0 ? 0 : val > 255 ? 255 : val;
        }
      }
    }
  }

  return {
    out,
    totalCoeffs,
    zeroCoeffs,
    totalBits,
  };
}

/**
 * Run the full JPEG compression + decompression pipeline on an ImageData
 */
export function compressImageData(
  src: ImageData,
  opts: CompressOptions
): CompressResult {
  const { width, height } = src;
  const subsampling = opts.subsampling ?? '4:2:0';
  const preset = opts.preset ?? 'standard';
  const qLuma = scaleQuantMatrix(STD_LUMA_Q, opts.quality, preset);
  const qChroma = scaleQuantMatrix(STD_CHROMA_Q, opts.quality, preset);

  const planes = rgbToYCbCrPlanes(src);
  const stepX = subsampling === '4:4:4' ? 1 : subsampling === '4:1:1' ? 4 : 2;
  const stepY = subsampling === '4:2:0' ? 2 : 1;

  const cbSmall = downsamplePlane(planes.cb, width, height, stepX, stepY);
  const crSmall = downsamplePlane(planes.cr, width, height, stepX, stepY);

  const yRes = processPlaneBlocks(planes.y, width, height, qLuma);
  const cbRes = processPlaneBlocks(cbSmall.data, cbSmall.width, cbSmall.height, qChroma);
  const crRes = processPlaneBlocks(crSmall.data, crSmall.width, crSmall.height, qChroma);

  const cbOut = upsamplePlane(cbRes.out, cbSmall.width, cbSmall.height, width, height, stepX, stepY);
  const crOut = upsamplePlane(crRes.out, crSmall.width, crSmall.height, width, height, stepX, stepY);

  const reconstructed = yCbCrPlanesToImageData(
    width,
    height,
    yRes.out,
    cbOut,
    crOut
  );

  // Metrics & optional amplified error heatmap
  const srcD = src.data;
  const recD = reconstructed.data;
  const n = width * height;
  const diffGain = opts.diffGain ?? 5;
  const diffImageData = opts.computeDiff ? new ImageData(width, height) : undefined;
  const diffD = diffImageData?.data;

  let sse = 0;
  let sumAbs = 0;
  let chromaErrSum = 0;
  let ringingPixels = 0;

  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const dr = Math.abs(srcD[p] - recD[p]);
    const dg = Math.abs(srcD[p + 1] - recD[p + 1]);
    const db = Math.abs(srcD[p + 2] - recD[p + 2]);
    sse += dr * dr + dg * dg + db * db;
    const meanE = (dr + dg + db) / 3;
    sumAbs += meanE;

    // Chroma error specifically
    const dCb = Math.abs(planes.cb[i] - cbOut[i]);
    const dCr = Math.abs(planes.cr[i] - crOut[i]);
    const cErr = dCb + dCr;
    if (cErr > 14) chromaErrSum += cErr;

    // Luminance error on flat/edge vicinity (ringing indicator)
    const dY = Math.abs(planes.y[i] - yRes.out[i]);
    if (dY > 14) ringingPixels++;

    if (diffD) {
      // 4-segment heat ramp: deep obsidian -> teal -> amber -> vermilion -> hot white
      const amp = Math.min(255, meanE * diffGain);
      if (amp < 55) {
        const t = amp / 55;
        diffD[p] = Math.round(18 + t * 20);
        diffD[p + 1] = Math.round(20 + t * 106);
        diffD[p + 2] = Math.round(24 + t * 128);
      } else if (amp < 130) {
        const t = (amp - 55) / 75;
        diffD[p] = Math.round(38 + t * 194);
        diffD[p + 1] = Math.round(126 + t * 50);
        diffD[p + 2] = Math.round(152 - t * 104);
      } else if (amp < 195) {
        const t = (amp - 130) / 65;
        diffD[p] = Math.round(232 - t * 8);
        diffD[p + 1] = Math.round(176 - t * 114);
        diffD[p + 2] = Math.round(48 - t * 10);
      } else {
        const t = (amp - 195) / 60;
        diffD[p] = Math.round(224 + t * 31);
        diffD[p + 1] = Math.round(62 + t * 183);
        diffD[p + 2] = Math.round(38 + t * 186);
      }
      diffD[p + 3] = 255;
    }
  }

  // Blocking score: compare average gradient jump across 8px block boundaries vs interior
  let boundaryJump = 0;
  let boundaryCount = 0;
  let interiorJump = 0;
  let interiorCount = 0;
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const gx = Math.abs(yRes.out[row + x] - yRes.out[row + x - 1]);
      const gy = Math.abs(yRes.out[row + x] - yRes.out[row - width + x]);
      if (x % 8 === 0) {
        boundaryJump += gx;
        boundaryCount++;
      } else {
        interiorJump += gx;
        interiorCount++;
      }
      if (y % 8 === 0) {
        boundaryJump += gy;
        boundaryCount++;
      } else {
        interiorJump += gy;
        interiorCount++;
      }
    }
  }
  const avgBound = boundaryCount > 0 ? boundaryJump / boundaryCount : 0;
  const avgInt = interiorCount > 0 ? interiorJump / interiorCount : 0;
  const blockingScore = Math.max(0, avgBound - avgInt * 1.15);

  const mse = sse / (n * 3);
  const psnr = mse < 0.0001 ? 99.9 : 10 * Math.log10((255 * 255) / mse);

  const rawBytes = width * height * 3;
  // Realistic JFIF baseline file size: ~720 B headers (SOI, APP0, 2x DQT, SOF0, 4x DHT, SOS, EOI)
  // plus Huffman entropy payload with ~1.4x real-world baseline coding overhead & byte stuffing
  const payloadBytes = Math.ceil(((yRes.totalBits + cbRes.totalBits + crRes.totalBits) * 1.45) / 8);
  const estimatedBytes = Math.min(rawBytes, 720 + payloadBytes);

  const totalCoeffs = yRes.totalCoeffs + cbRes.totalCoeffs + crRes.totalCoeffs;
  const zeroCoeffs = yRes.zeroCoeffs + cbRes.zeroCoeffs + crRes.zeroCoeffs;

  return {
    imageData: reconstructed,
    diffImageData,
    rawBytes,
    estimatedBytes,
    compressionRatio: rawBytes / estimatedBytes,
    percentThrownAway: Math.max(0, (1 - estimatedBytes / rawBytes) * 100),
    zeroCoeffPercent: totalCoeffs > 0 ? (zeroCoeffs / totalCoeffs) * 100 : 0,
    psnr,
    meanAbsError: sumAbs / n,
    chromaBleedScore: chromaErrSum / n,
    ringingScore: (ringingPixels / n) * 100,
    blockingScore,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  const kb = bytes / 1000;
  return kb >= 100 ? `${Math.round(kb)} KB` : `${kb.toFixed(1)} KB`;
}
