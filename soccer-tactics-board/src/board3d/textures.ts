import * as THREE from 'three';
import { Canvas } from '../canvas';

function canvasOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context is not available');
  return [canvas, ctx];
}

function colorTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function grassNoise(size = 256): HTMLCanvasElement {
  const [canvas, ctx] = canvasOf(size, size);
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 90;
    image.data[i] = v;
    image.data[i + 1] = v + (Math.random() - 0.5) * 30;
    image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  for (let n = 0; n < size * 6; n++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 2, y + 3 + Math.random() * 4);
    ctx.stroke();
  }
  return canvas;
}

function overlayGrass(ctx: CanvasRenderingContext2D, width: number, height: number, mowingStripes: boolean): void {
  ctx.save();
  if (mowingStripes) {
    const bands = 14;
    const band = height / bands;
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,30,0,0.06)';
      ctx.fillRect(0, i * band, width, band);
    }
  }
  const pattern = ctx.createPattern(grassNoise(), 'repeat');
  if (pattern) {
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

/** 2D と同じ描画処理でコートを描き、芝の質感を重ねる。ラインの位置を 2D とずらさないため */
export function createFieldTexture(board: Canvas, maxAnisotropy: number, pixelsPerUnit = 6): THREE.CanvasTexture {
  const [canvas, ctx] = canvasOf(Canvas.BASE_WIDTH * pixelsPerUnit, Canvas.BASE_HEIGHT * pixelsPerUnit);
  board.renderTo(ctx, pixelsPerUnit, {
    fieldGoals: false,
    annotations: false,
    trails: false,
    pieces: false,
    comments: false,
    overlay: false,
  });
  overlayGrass(ctx, canvas.width, canvas.height, board.state.background === 'pitch');
  const texture = colorTexture(canvas);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createOuterGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = canvasOf(256, 256);
  ctx.fillStyle = '#1c6e3f';
  ctx.fillRect(0, 0, 256, 256);
  overlayGrass(ctx, 256, 256, false);
  const texture = colorTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createSkyTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = canvasOf(2, 256);
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#3f8fe0');
  gradient.addColorStop(0.55, '#8cc8ff');
  gradient.addColorStop(1, '#e4f3ff');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 2, 256);
  return colorTexture(canvas);
}

export function createCrowdTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = canvasOf(512, 128);
  ctx.fillStyle = '#2d3440';
  ctx.fillRect(0, 0, 512, 128);
  const shirts = ['#e74c3c', '#3498db', '#f1c40f', '#ecf0f1', '#9b59b6', '#2ecc71', '#e67e22', '#34495e'];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 64; col++) {
      if (Math.random() < 0.12) continue;
      const x = col * 8 + 4 + (Math.random() - 0.5) * 2;
      const y = row * 16 + 10;
      ctx.fillStyle = shirts[Math.floor(Math.random() * shirts.length)];
      ctx.fillRect(x - 3, y, 6, 5);
      ctx.fillStyle = '#f0c8a0';
      ctx.beginPath();
      ctx.arc(x, y - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const texture = colorTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

export function createAdBoardTexture(): THREE.CanvasTexture {
  const panels: Array<[string, string]> = [
    ['#ff9e2c', 'PASS & MOVE'],
    ['#3aa0ff', 'FAIR PLAY'],
    ['#2ecc71', 'NICE PASS!'],
    ['#a86bf0', 'TEAMWORK'],
  ];
  const panelWidth = 256;
  const [canvas, ctx] = canvasOf(panelWidth * panels.length, 48);
  panels.forEach(([color, text], i) => {
    ctx.fillStyle = color;
    ctx.fillRect(i * panelWidth, 0, panelWidth, 48);
    ctx.fillStyle = 'white';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, i * panelWidth + panelWidth / 2, 25);
  });
  const texture = colorTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

export function createNetTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = canvasOf(64, 64);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 64, 64);
  const texture = colorTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function createRingTexture(color: string): THREE.CanvasTexture {
  const [canvas, ctx] = canvasOf(128, 128);
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();
  const glow = ctx.createRadialGradient(64, 64, 10, 64, 64, 58);
  glow.addColorStop(0, 'rgba(255,255,255,0)');
  glow.addColorStop(1, `${color}55`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  return colorTexture(canvas);
}

export function createLabelTexture(color: string, number: number | undefined, name: string): THREE.CanvasTexture {
  const [canvas, ctx] = canvasOf(256, 128);
  const badge = 34;
  ctx.fillStyle = color;
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 40, badge, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'white';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(number !== undefined ? String(number) : '', 128, 42);
  if (name) {
    ctx.font = 'bold 26px sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(name, 128, 102, 250);
    ctx.fillText(name, 128, 102, 250);
  }
  return colorTexture(canvas);
}
