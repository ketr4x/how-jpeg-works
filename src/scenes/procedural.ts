/**
 * Deterministic procedural Canvas 2D test scenes (320 x 200 = 192,000 bytes RGB).
 * Every pixel is drawn in code using Canvas 2D geometry.
 */

export type SceneId = 'lighthouse' | 'botanical' | 'editorial' | 'portrait';

export interface SceneMeta {
  id: SceneId;
  name: string;
  shortName: string;
  frameCode: string;
  description: string;
  defaultBlockX: number; // pixel x (multiple of 8)
  defaultBlockY: number; // pixel y (multiple of 8)
}

export const SCENE_WIDTH = 320;
export const SCENE_HEIGHT = 200;

export const SCENES: readonly SceneMeta[] = [
  {
    id: 'lighthouse',
    name: 'Lighthouse at Sunset',
    shortName: 'Lighthouse',
    frameCode: 'SPEC-01',
    description: 'Smooth twilight gradients paired with crisp red-white stripes and horizon reflections.',
    defaultBlockX: 216,
    defaultBlockY: 88,
  },
  {
    id: 'botanical',
    name: 'Botanical Still Life',
    shortName: 'Botanical',
    frameCode: 'SPEC-02',
    description: 'Vivid vermilion petals and deep foliage on warm studio plaster, with strong Cr and Cb chroma energy.',
    defaultBlockX: 144,
    defaultBlockY: 56,
  },
  {
    id: 'editorial',
    name: 'Swiss Type & Test Chart',
    shortName: 'Type Chart',
    frameCode: 'SPEC-03',
    description: 'Sharp typography, fine hairlines, checkerboard, and red-on-blue chroma stress strip.',
    defaultBlockX: 48,
    defaultBlockY: 48,
  },
  {
    id: 'portrait',
    name: 'Studio Rim Silhouette',
    shortName: 'Portrait',
    frameCode: 'SPEC-04',
    description: 'Warm amber rim-lit profile silhouette against cool darkroom teal and soft bokeh.',
    defaultBlockX: 168,
    defaultBlockY: 64,
  },
];

// Deterministic PRNG (Mulberry32) so scenes are identical across runs
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawLighthouse(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const horizonY = Math.round(h * 0.67);

  // 1. Sunset Sky Gradient
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0.0, '#132042');
  sky.addColorStop(0.32, '#2B3560');
  sky.addColorStop(0.58, '#87485E');
  sky.addColorStop(0.82, '#DC6B44');
  sky.addColorStop(1.0, '#F8CA72');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY);

  // 2. Glowing Sun & Atmospheric Halo
  const sunX = 112;
  const sunY = horizonY - 22;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 96);
  halo.addColorStop(0, 'rgba(255, 246, 205, 0.92)');
  halo.addColorStop(0.22, 'rgba(255, 210, 125, 0.55)');
  halo.addColorStop(0.6, 'rgba(232, 114, 68, 0.18)');
  halo.addColorStop(1, 'rgba(232, 114, 68, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, horizonY);

  ctx.beginPath();
  ctx.arc(sunX, sunY, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF5D1';
  ctx.fill();

  // 3. Soft Layered Horizon Clouds
  const clouds = [
    { x: 46, y: 42, rx: 52, ry: 8, color: 'rgba(244, 154, 108, 0.28)' },
    { x: 162, y: 56, rx: 64, ry: 9, color: 'rgba(252, 185, 120, 0.25)' },
    { x: 268, y: 34, rx: 46, ry: 7, color: 'rgba(130, 74, 104, 0.35)' },
    { x: 88, y: 82, rx: 62, ry: 6, color: 'rgba(255, 208, 138, 0.32)' },
  ];
  for (const c of clouds) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = c.color;
    ctx.fill();
    ctx.restore();
  }

  // 4. Ocean Water Plane
  const sea = ctx.createLinearGradient(0, horizonY, 0, h);
  sea.addColorStop(0, '#3D3759');
  sea.addColorStop(0.35, '#1D2948');
  sea.addColorStop(1, '#0F182D');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Shimmering specular water reflections under sun
  const rand = mulberry32(4219);
  for (let row = 0; row < 28; row++) {
    const ry = horizonY + 2 + row * 2.3;
    const spread = 14 + row * 1.9;
    const alpha = Math.max(0.08, 0.72 - row * 0.02);
    for (let k = 0; k < 4; k++) {
      const rx = sunX + (rand() - 0.5) * spread * 2;
      const rw = 6 + rand() * (18 - row * 0.3);
      ctx.fillStyle = `rgba(255, 214, 132, ${alpha * (0.4 + rand() * 0.6)})`;
      ctx.fillRect(rx - rw * 0.5, ry, rw, 1.4);
    }
  }

  // Subtle horizontal wave lines across ocean
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  for (let i = 0; i < 24; i++) {
    const wx = rand() * w;
    const wy = horizonY + 5 + rand() * (h - horizonY - 8);
    ctx.fillRect(wx, wy, 10 + rand() * 24, 1);
  }

  // 5. Distant Mountain Headland (left horizon)
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(0, horizonY - 12);
  ctx.quadraticCurveTo(38, horizonY - 22, 74, horizonY - 7);
  ctx.quadraticCurveTo(92, horizonY - 2, 110, horizonY);
  ctx.closePath();
  ctx.fillStyle = '#332C4A';
  ctx.fill();

  // 6. Volumetric Lighthouse Beam
  const lampX = 224;
  const lampY = 58;
  ctx.save();
  const beamGrad = ctx.createLinearGradient(lampX, lampY, 24, 24);
  beamGrad.addColorStop(0, 'rgba(255, 244, 196, 0.55)');
  beamGrad.addColorStop(0.55, 'rgba(255, 224, 148, 0.16)');
  beamGrad.addColorStop(1, 'rgba(255, 224, 148, 0)');
  ctx.beginPath();
  ctx.moveTo(lampX - 4, lampY - 2);
  ctx.lineTo(18, 12);
  ctx.lineTo(8, 48);
  ctx.lineTo(lampX - 4, lampY + 3);
  ctx.closePath();
  ctx.fillStyle = beamGrad;
  ctx.fill();
  ctx.restore();

  // 7. Rocky Cliff Promontory (right foreground)
  ctx.beginPath();
  ctx.moveTo(164, h);
  ctx.lineTo(176, horizonY + 18);
  ctx.lineTo(192, horizonY + 8);
  ctx.lineTo(208, horizonY + 3);
  ctx.lineTo(246, horizonY + 2);
  ctx.lineTo(278, horizonY + 12);
  ctx.lineTo(320, horizonY + 22);
  ctx.lineTo(320, h);
  ctx.closePath();
  const cliffGrad = ctx.createLinearGradient(170, horizonY, 320, h);
  cliffGrad.addColorStop(0, '#3B2B36');
  cliffGrad.addColorStop(0.35, '#211D29');
  cliffGrad.addColorStop(1, '#12131B');
  ctx.fillStyle = cliffGrad;
  ctx.fill();

  // Warm sunset rim highlight on left rock edge
  ctx.strokeStyle = 'rgba(247, 166, 98, 0.48)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(176, horizonY + 18);
  ctx.lineTo(192, horizonY + 8);
  ctx.lineTo(208, horizonY + 3);
  ctx.stroke();

  // 8. Keeper's Cottage beside Lighthouse
  ctx.fillStyle = '#E8DFD1';
  ctx.fillRect(244, horizonY - 14, 34, 18);
  ctx.fillStyle = '#B8422B';
  ctx.beginPath();
  ctx.moveTo(241, horizonY - 14);
  ctx.lineTo(261, horizonY - 26);
  ctx.lineTo(281, horizonY - 14);
  ctx.closePath();
  ctx.fill();
  // Glowing cottage window
  ctx.fillStyle = '#FFD166';
  ctx.fillRect(256, horizonY - 8, 6, 7);

  // 9. Striped Lighthouse Tower (sharp edges + cylindrical shading)
  const baseW = 28;
  const topW = 16;
  const baseY = horizonY + 5;
  const topY = 68;
  const towerH = baseY - topY;
  const numStripes = 6;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(lampX - topW / 2, topY);
  ctx.lineTo(lampX + topW / 2, topY);
  ctx.lineTo(lampX + baseW / 2, baseY);
  ctx.lineTo(lampX - baseW / 2, baseY);
  ctx.closePath();
  ctx.clip();

  for (let s = 0; s < numStripes; s++) {
    const sy = topY + (s * towerH) / numStripes;
    const sh = towerH / numStripes + 0.6;
    ctx.fillStyle = s % 2 === 0 ? '#D93B24' : '#F4F1E8';
    ctx.fillRect(lampX - baseW / 2 - 2, sy, baseW + 4, sh);
  }

  // Cylindrical shading overlay (warm sunlit left, cool shadow right)
  const cyl = ctx.createLinearGradient(lampX - baseW / 2, 0, lampX + baseW / 2, 0);
  cyl.addColorStop(0.0, 'rgba(255, 222, 160, 0.25)');
  cyl.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
  cyl.addColorStop(0.75, 'rgba(18, 22, 42, 0.35)');
  cyl.addColorStop(1.0, 'rgba(12, 14, 28, 0.62)');
  ctx.fillStyle = cyl;
  ctx.fillRect(lampX - baseW / 2, topY, baseW, towerH);
  ctx.restore();

  // Lighthouse Gallery Deck & Lantern Room
  ctx.fillStyle = '#1B1F29';
  ctx.fillRect(lampX - 11, topY - 4, 22, 4);
  ctx.fillStyle = '#2B3140';
  ctx.fillRect(lampX - 12, topY - 8, 24, 1.5);
  // Glass lantern room
  ctx.fillStyle = '#FFF0A8';
  ctx.fillRect(lampX - 6.5, topY - 16, 13, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(lampX - 3, topY - 13, 6, 6);
  // Dark cupola roof & lightning rod
  ctx.beginPath();
  ctx.moveTo(lampX - 9, topY - 16);
  ctx.lineTo(lampX, topY - 25);
  ctx.lineTo(lampX + 9, topY - 16);
  ctx.closePath();
  ctx.fillStyle = '#B83220';
  ctx.fill();
  ctx.strokeStyle = '#1B1F29';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(lampX, topY - 25);
  ctx.lineTo(lampX, topY - 31);
  ctx.stroke();

  // Dark tower windows
  ctx.fillStyle = '#171C28';
  ctx.fillRect(lampX - 2, topY + 18, 4, 6);
  ctx.fillRect(lampX - 2, topY + 42, 4, 6);

  // 10. Seabirds in flight (high-contrast ringing detail)
  ctx.strokeStyle = '#1B1D2C';
  ctx.lineWidth = 1.3;
  const birds = [
    { x: 64, y: 54, s: 6 },
    { x: 78, y: 46, s: 4.5 },
    { x: 148, y: 38, s: 5 },
  ];
  for (const b of birds) {
    ctx.beginPath();
    ctx.moveTo(b.x - b.s, b.y + 1);
    ctx.quadraticCurveTo(b.x - b.s * 0.4, b.y - b.s * 0.6, b.x, b.y);
    ctx.quadraticCurveTo(b.x + b.s * 0.4, b.y - b.s * 0.6, b.x + b.s, b.y + 1);
    ctx.stroke();
  }
}

function drawBotanical(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // 1. Warm Sunlit Gallery Wall
  const wall = ctx.createLinearGradient(0, 0, w, h * 0.72);
  wall.addColorStop(0, '#F4EFE3');
  wall.addColorStop(0.55, '#E4DDD0');
  wall.addColorStop(1, '#C9C0B0');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal window sunbeam on wall
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(155, 0);
  ctx.lineTo(75, h * 0.74);
  ctx.lineTo(0, h * 0.74);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 250, 236, 0.38)';
  ctx.fill();
  ctx.restore();

  // 2. Oak Table Plane
  const tableY = Math.round(h * 0.73);
  const table = ctx.createLinearGradient(0, tableY, 0, h);
  table.addColorStop(0, '#A5835F');
  table.addColorStop(0.4, '#8A6A4A');
  table.addColorStop(1, '#614830');
  ctx.fillStyle = table;
  ctx.fillRect(0, tableY, w, h - tableY);

  // Table edge highlight
  ctx.fillStyle = 'rgba(255, 244, 224, 0.25)';
  ctx.fillRect(0, tableY, w, 1.5);

  // Soft Cast Shadows on table
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(186, tableY + 22, 62, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(38, 24, 14, 0.34)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(244, tableY + 26, 26, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(38, 24, 14, 0.32)';
  ctx.fill();
  ctx.restore();

  // 3. Stems & Botanical Leaves (rich deep emerald green)
  const stems = [
    { x0: 158, y0: 102, cx: 132, cy: 74, x1: 112, y1: 48 },
    { x0: 162, y0: 102, cx: 160, cy: 66, x1: 158, y1: 36 },
    { x0: 166, y0: 102, cx: 194, cy: 76, x1: 212, y1: 54 },
    { x0: 154, y0: 104, cx: 118, cy: 96, x1: 86, y1: 86 },
    { x0: 170, y0: 104, cx: 204, cy: 96, x1: 236, y1: 86 },
  ];
  ctx.lineCap = 'round';
  for (const s of stems) {
    ctx.strokeStyle = '#255B3D';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.x0, s.y0);
    ctx.quadraticCurveTo(s.cx, s.cy, s.x1, s.y1);
    ctx.stroke();
  }

  // Curved Botanical Leaves
  const drawLeaf = (x: number, y: number, len: number, wid: number, ang: number, col: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
    ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(235, 245, 220, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(len * 0.85, 0);
    ctx.stroke();
    ctx.restore();
  };

  drawLeaf(132, 92, 46, 13, -2.55, '#2E6F49');
  drawLeaf(126, 82, 40, 11, -2.1, '#3D885B');
  drawLeaf(186, 94, 48, 13, -0.5, '#24583B');
  drawLeaf(192, 84, 42, 11, -0.95, '#3D885B');
  drawLeaf(148, 76, 36, 10, -1.85, '#1F4D34');

  // 4. Vibrant Vermilion Poppies
  const drawPoppy = (cx: number, cy: number, r: number, tilt: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    const petalAngles = [0, 1.25, 2.5, 3.75, 5.0];
    for (let i = 0; i < petalAngles.length; i++) {
      const a = petalAngles[i];
      ctx.save();
      ctx.rotate(a);
      const pg = ctx.createRadialGradient(r * 0.35, 0, 2, r * 0.55, 0, r * 0.9);
      pg.addColorStop(0, '#B92014');
      pg.addColorStop(0.45, '#E44326');
      pg.addColorStop(1, '#F26A3E');
      ctx.beginPath();
      ctx.ellipse(r * 0.52, 0, r * 0.62, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.restore();
    }

    // Dark obsidian center + golden pollen dots
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = '#18151A';
    ctx.fill();

    ctx.fillStyle = '#F3C950';
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      ctx.fillRect(Math.cos(a) * r * 0.22 - 0.8, Math.sin(a) * r * 0.22 - 0.8, 1.6, 1.6);
    }
    ctx.restore();
  };

  drawPoppy(112, 48, 18, 0.2);
  drawPoppy(158, 38, 22, -0.15);
  drawPoppy(210, 56, 17, 0.4);
  drawPoppy(86, 86, 13, -0.4);

  // Blue cornflowers for Cb contrast
  const drawBlueBloom = (cx: number, cy: number, r: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.ellipse(r * 0.55, 0, r * 0.55, r * 0.25, 0, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? '#246EB9' : '#3589D4';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = '#142A4C';
    ctx.fill();
    ctx.restore();
  };
  drawBlueBloom(234, 86, 13);
  drawBlueBloom(188, 72, 10);

  // 5. Hand-Thrown Terracotta Ceramic Vase
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(146, 98);
  ctx.lineTo(178, 98);
  ctx.bezierCurveTo(176, 110, 198, 120, 196, 144);
  ctx.bezierCurveTo(194, 162, 182, 170, 178, 172);
  ctx.lineTo(146, 172);
  ctx.bezierCurveTo(142, 170, 130, 162, 128, 144);
  ctx.bezierCurveTo(126, 120, 148, 110, 146, 98);
  ctx.closePath();

  const vaseGrad = ctx.createLinearGradient(126, 98, 198, 172);
  vaseGrad.addColorStop(0.0, '#E3976C');
  vaseGrad.addColorStop(0.28, '#CB6E47');
  vaseGrad.addColorStop(0.68, '#9A482B');
  vaseGrad.addColorStop(1.0, '#5E2918');
  ctx.fillStyle = vaseGrad;
  ctx.fill();

  // Subtle glaze specular highlight & wheel grooves
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 240, 220, 0.26)';
  ctx.beginPath();
  ctx.ellipse(144, 138, 6, 22, -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(40, 18, 10, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 112; y < 168; y += 6) {
    ctx.beginPath();
    ctx.moveTo(124, y);
    ctx.lineTo(200, y);
    ctx.stroke();
  }
  ctx.restore();

  // Vase rim
  ctx.beginPath();
  ctx.ellipse(162, 98, 16, 3.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#4B2316';
  ctx.fill();

  // 6. Ripe Persimmon / Citrus on Table (foreground right)
  const fx = 238;
  const fy = 160;
  const fruitGrad = ctx.createRadialGradient(fx - 6, fy - 6, 2, fx, fy, 17);
  fruitGrad.addColorStop(0, '#FFA347');
  fruitGrad.addColorStop(0.55, '#E45724');
  fruitGrad.addColorStop(1, '#982B11');
  ctx.beginPath();
  ctx.arc(fx, fy, 16, 0, Math.PI * 2);
  ctx.fillStyle = fruitGrad;
  ctx.fill();
  // Green calyx
  ctx.fillStyle = '#2A5C39';
  ctx.beginPath();
  ctx.ellipse(fx, fy - 14, 6, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawEditorial(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Archival paper base
  ctx.fillStyle = '#F6F4ED';
  ctx.fillRect(0, 0, w, h);

  // Subtle outer registration border
  ctx.strokeStyle = '#15171A';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(8.5, 8.5, w - 17, h - 17);

  // Header metadata bar
  ctx.fillStyle = '#15171A';
  ctx.fillRect(8, 8, w - 16, 18);
  ctx.fillStyle = '#F6F4ED';
  ctx.font = 'bold 9px "IBM Plex Mono", monospace';
  ctx.fillText('SWISS OPTICAL TEST CHART // 8x8 DCT SPECIMEN', 15, 20);

  // Bold high-contrast display typography (ringing test)
  ctx.fillStyle = '#15171A';
  ctx.font = '700 44px "Space Grotesk", sans-serif';
  ctx.fillText('JPEG', 18, 72);

  ctx.fillStyle = '#E0462B';
  ctx.font = '700 44px "Space Grotesk", sans-serif';
  ctx.fillText('8×8', 136, 72);

  // Crisp hairline rules
  ctx.strokeStyle = '#15171A';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(16, 82.5);
  ctx.lineTo(222, 82.5);
  ctx.moveTo(16, 86.5);
  ctx.lineTo(222, 86.5);
  ctx.stroke();

  // Sharp fine text lines
  ctx.fillStyle = '#15171A';
  ctx.font = '600 10px "IBM Plex Mono", monospace';
  ctx.fillText('HIGH-FREQUENCY EDGE & RINGING', 18, 100);
  ctx.font = '400 8.5px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#333840';
  ctx.fillText('YCbCr 4:2:0 • COSINE BASIS • QUANT', 18, 113);

  // Red-on-blue chroma subsampling strip
  ctx.fillStyle = '#1438A6';
  ctx.fillRect(16, 122, 206, 28);
  ctx.fillStyle = '#F21F1F';
  ctx.font = '700 16px "Space Grotesk", sans-serif';
  ctx.fillText('CHROMA BLEED 4:2:0', 24, 141);

  // Smooth grayscale ramp (exposes banding and 8x8 blocking)
  const ramp = ctx.createLinearGradient(16, 0, 222, 0);
  ramp.addColorStop(0, '#14171C');
  ramp.addColorStop(1, '#F2F0E8');
  ctx.fillStyle = ramp;
  ctx.fillRect(16, 158, 206, 12);

  // Saturated Color Calibration Bars
  const swatches = ['#E0462B', '#E8B030', '#2B8A5C', '#2B9EB3', '#2E4CB8', '#D94E6A'];
  const sw = 206 / swatches.length;
  swatches.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(16 + i * sw, 174, sw + 0.5, 11);
  });

  // Right column: Radial Siemens Star (frequencies from center outward)
  const sx = 268;
  const sy = 76;
  const sr = 36;
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#FAF9F5';
  ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  const wedges = 18;
  for (let i = 0; i < wedges; i++) {
    const a0 = (i * 2 * Math.PI) / wedges;
    const a1 = a0 + Math.PI / wedges;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, sr + 2, a0, a1);
    ctx.closePath();
    ctx.fillStyle = '#15171A';
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#15171A';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.stroke();

  // Right bottom: 2px + 1px Checkerboard Patches
  const cx0 = 234;
  const cy0 = 122;
  for (let y = 0; y < 32; y += 2) {
    for (let x = 0; x < 34; x += 2) {
      ctx.fillStyle = ((x + y) / 2) % 2 === 0 ? '#15171A' : '#FAF9F5';
      ctx.fillRect(cx0 + x, cy0 + y, 2, 2);
    }
  }
  for (let y = 0; y < 32; y += 4) {
    for (let x = 0; x < 32; x += 4) {
      ctx.fillStyle = ((x + y) / 4) % 2 === 0 ? '#E0462B' : '#FAF9F5';
      ctx.fillRect(cx0 + 36 + x, cy0 + y, 4, 4);
    }
  }

  // Vertical 1px resolution bars
  for (let x = 0; x < 68; x += 2) {
    ctx.fillStyle = x % 4 === 0 ? '#15171A' : '#2B9EB3';
    ctx.fillRect(cx0 + x, 160, 1, 25);
  }
}

function drawPortrait(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // 1. Moody Darkroom Studio Backdrop
  const bg = ctx.createRadialGradient(196, 86, 12, 168, 100, 210);
  bg.addColorStop(0.0, '#E89B49');
  bg.addColorStop(0.28, '#B85432');
  bg.addColorStop(0.62, '#1C3644');
  bg.addColorStop(1.0, '#0E1922');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft out-of-focus studio bokeh lights
  const bokeh = [
    { x: 46, y: 42, r: 22, c: 'rgba(65, 168, 188, 0.16)' },
    { x: 266, y: 46, r: 28, c: 'rgba(255, 206, 126, 0.22)' },
    { x: 286, y: 128, r: 18, c: 'rgba(244, 134, 72, 0.2)' },
    { x: 76, y: 132, r: 16, c: 'rgba(65, 168, 188, 0.14)' },
    { x: 228, y: 28, r: 12, c: 'rgba(255, 232, 178, 0.26)' },
  ];
  for (const b of bokeh) {
    const g = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Sculpted Profile Silhouette (facing right toward warm key light)
  const buildProfilePath = () => {
    ctx.beginPath();
    // Left shoulder & back of neck
    ctx.moveTo(64, h);
    ctx.quadraticCurveTo(80, 162, 114, 152);
    ctx.quadraticCurveTo(124, 132, 122, 114);
    // Back of head / hair volume
    ctx.bezierCurveTo(100, 96, 102, 50, 138, 34);
    // Crown & forehead
    ctx.bezierCurveTo(164, 24, 186, 40, 188, 62);
    // Brow ridge & nose bridge
    ctx.lineTo(192, 70);
    ctx.lineTo(204, 88);
    ctx.quadraticCurveTo(205, 93, 196, 95);
    // Upper & lower lips
    ctx.lineTo(199, 102);
    ctx.lineTo(194, 105);
    ctx.lineTo(198, 110);
    ctx.lineTo(192, 115);
    // Chin & jawline
    ctx.quadraticCurveTo(195, 125, 186, 128);
    ctx.quadraticCurveTo(174, 131, 166, 134);
    // Front of neck & chest
    ctx.quadraticCurveTo(168, 149, 182, 160);
    ctx.quadraticCurveTo(212, 172, 224, h);
    ctx.closePath();
  };

  // Warm golden rim glow behind silhouette edge
  ctx.save();
  ctx.translate(2.5, 0);
  buildProfilePath();
  ctx.fillStyle = '#FFD98E';
  ctx.fill();
  ctx.restore();

  // Main silhouette fill with subtle cool darkroom bounce light
  buildProfilePath();
  const silGrad = ctx.createLinearGradient(96, 40, 206, 170);
  silGrad.addColorStop(0.0, '#1B2D3A');
  silGrad.addColorStop(0.45, '#131A24');
  silGrad.addColorStop(0.85, '#1D1820');
  silGrad.addColorStop(1.0, '#2E1E1D');
  ctx.fillStyle = silGrad;
  ctx.fill();

  // Crisp golden rim stroke along facial profile
  ctx.strokeStyle = 'rgba(255, 232, 172, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(156, 30);
  ctx.bezierCurveTo(176, 32, 187, 46, 188, 62);
  ctx.lineTo(192, 70);
  ctx.lineTo(204, 88);
  ctx.quadraticCurveTo(205, 93, 196, 95);
  ctx.lineTo(199, 102);
  ctx.lineTo(194, 105);
  ctx.lineTo(198, 110);
  ctx.lineTo(192, 115);
  ctx.quadraticCurveTo(195, 125, 186, 128);
  ctx.stroke();

  // Subtle cool rim highlight on back shoulder
  ctx.strokeStyle = 'rgba(84, 188, 208, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(68, h - 4);
  ctx.quadraticCurveTo(84, 162, 114, 152);
  ctx.stroke();

  // Backlit hair strands (fine high-frequency detail)
  ctx.strokeStyle = 'rgba(255, 224, 156, 0.55)';
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(126 + i * 7, 36 - (i % 2) * 2);
    ctx.quadraticCurveTo(138 + i * 9, 22 - i * 1.2, 156 + i * 8, 28 + i * 1.5);
    ctx.stroke();
  }
}

const sceneCache = new Map<SceneId, ImageData>();

export function getSceneImageData(id: SceneId): ImageData {
  const cached = sceneCache.get(id);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = SCENE_WIDTH;
  canvas.height = SCENE_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D context unavailable');

  switch (id) {
    case 'lighthouse':
      drawLighthouse(ctx, SCENE_WIDTH, SCENE_HEIGHT);
      break;
    case 'botanical':
      drawBotanical(ctx, SCENE_WIDTH, SCENE_HEIGHT);
      break;
    case 'editorial':
      drawEditorial(ctx, SCENE_WIDTH, SCENE_HEIGHT);
      break;
    case 'portrait':
      drawPortrait(ctx, SCENE_WIDTH, SCENE_HEIGHT);
      break;
  }

  const data = ctx.getImageData(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  sceneCache.set(id, data);
  return data;
}

export function invalidateSceneCache(id?: SceneId): void {
  if (id) sceneCache.delete(id);
  else sceneCache.clear();
}

export function getSceneMeta(id: SceneId): SceneMeta {
  return SCENES.find((s) => s.id === id) ?? SCENES[0];
}
