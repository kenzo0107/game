import type { DecisionRecord, Grade, Vec } from './types';

export const GRADE_STYLE: Record<Grade, { color: string; label: string; icon: string }> = {
  cool: { color: '#4fd8ff', label: 'COOL', icon: '★' },
  good: { color: '#3ee08f', label: 'NICE', icon: '◎' },
  ok: { color: '#ffd23f', label: 'GOOD', icon: '○' },
  risky: { color: '#ff5c5c', label: 'MISS', icon: '×' },
};

export function drawReview(canvas: HTMLCanvasElement, records: DecisionRecord[], end: Vec | null, focus: number | null = null): void {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const points = records.flatMap((r) => [r.from, r.to]);
  if (end) points.push(end);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const pad = 6;
  const minX = Math.min(...xs) - pad;
  const maxX = Math.max(...xs) + pad;
  const minY = Math.min(...ys) - pad;
  const maxY = Math.max(...ys) + pad;
  const scale = Math.min(w / (maxX - minX), h / (maxY - minY));
  const ox = (w - (maxX - minX) * scale) / 2;
  const oy = (h - (maxY - minY) * scale) / 2;
  const sx = (x: number) => ox + (x - minX) * scale;
  const sy = (y: number) => h - oy - (y - minY) * scale;

  for (let y = Math.floor(minY / 5) * 5; y < maxY; y += 5) {
    ctx.fillStyle = Math.round(y / 5) % 2 === 0 ? '#2f8f3a' : '#37a043';
    ctx.fillRect(0, sy(y + 5), w, 5 * scale + 1);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.5;
  if (maxY > 36) ctx.strokeRect(sx(-20.16), sy(52.5), 40.32 * scale, 16.5 * scale);
  if (minY < 0 && maxY > 0) {
    ctx.beginPath();
    ctx.moveTo(0, sy(0));
    ctx.lineTo(w, sy(0));
    ctx.stroke();
  }

  records.forEach((r, i) => {
    if (focus !== null && i > focus) return;
    ctx.globalAlpha = focus === null || i === focus ? 1 : 0.35;
    const style = GRADE_STYLE[r.grade];
    const a = { x: sx(r.from.x), y: sy(r.from.y) };
    const b = { x: sx(r.to.x), y: sy(r.to.y) };
    ctx.strokeStyle = style.color;
    ctx.fillStyle = style.color;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - 10 * Math.cos(angle - 0.45), b.y - 10 * Math.sin(angle - 0.45));
    ctx.lineTo(b.x - 10 * Math.cos(angle + 0.45), b.y - 10 * Math.sin(angle + 0.45));
    ctx.fill();
    ctx.beginPath();
    ctx.arc(a.x, a.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#111';
    ctx.fill();
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), a.x, a.y);
  });
  ctx.globalAlpha = 1;
}
