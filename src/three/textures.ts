import * as THREE from 'three';

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function toTex(c: HTMLCanvasElement, repeat?: [number, number], srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

function speckle(ctx: CanvasRenderingContext2D, w: number, h: number, n: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const v = Math.random() < 0.5 ? 0 : 255;
    ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

export function floorTexture() {
  const S = 1024;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d')!;
  const n = 4;
  const ts = S / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const l = 128 + Math.floor(Math.random() * 16);
      const g = ctx.createLinearGradient(x * ts, y * ts, (x + 1) * ts, (y + 1) * ts);
      g.addColorStop(0, `rgb(${l + 6},${l + 4},${l - 2})`);
      g.addColorStop(1, `rgb(${l - 6},${l - 8},${l - 12})`);
      ctx.fillStyle = g;
      ctx.fillRect(x * ts, y * ts, ts, ts);
    }
  }
  speckle(ctx, S, S, 9000, 0.12);
  ctx.strokeStyle = 'rgba(60,55,50,0.55)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= n; i++) {
    ctx.beginPath();
    ctx.moveTo(i * ts, 0);
    ctx.lineTo(i * ts, S);
    ctx.moveTo(0, i * ts);
    ctx.lineTo(S, i * ts);
    ctx.stroke();
  }
  return toTex(c);
}

export function wallTexture(base: string, band?: string) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  if (band) {
    ctx.fillStyle = band;
    ctx.fillRect(0, 330, 512, 182);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, 326, 512, 5);
  }
  speckle(ctx, 512, 512, 5000, 0.06);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, 'rgba(0,0,0,0.05)');
  g.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  return toTex(c);
}

export function woodTexture(base = '#b98a5a', dark = '#8d6238') {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = i % 3 ? 'rgba(255,255,255,0.05)' : dark + '55';
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    const y = Math.random() * 256;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(150, y + (Math.random() - 0.5) * 14, 350, y + (Math.random() - 0.5) * 14, 512, y + (Math.random() - 0.5) * 8);
    ctx.stroke();
  }
  return toTex(c);
}

export function carpetTexture(base = '#3a4a63') {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, 256, 256, 6000, 0.25);
  return toTex(c, [3, 2]);
}

export function labelTexture(text: string, w: number, h: number, bg: string, fg: string, font = 'bold 64px Arial', border?: string) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  if (bg !== 'transparent') {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }
  ctx.fillStyle = fg;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 3);
  return toTex(c);
}

export function noritsuLogo() {
  const c = makeCanvas(1024, 256);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eceeee';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = '#0b4ea2';
  ctx.font = 'italic 900 150px Arial Black, Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('noritsu', 40, 100);
  ctx.fillStyle = '#e53935';
  ctx.beginPath();
  ctx.arc(900, 100, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.fillText('QSS-3201 SD  DIGITAL MINILAB', 44, 205);
  return toTex(c);
}

export function softDotTexture() {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return toTex(c);
}

export function nameSprite(name: string, color = '#ffffff') {
  const c = makeCanvas(256, 64);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(10,14,26,0.72)';
  const r = 24;
  ctx.beginPath();
  ctx.moveTo(r, 6);
  ctx.arcTo(250, 6, 250, 58, r);
  ctx.arcTo(250, 58, 6, 58, r);
  ctx.arcTo(6, 58, 6, 6, r);
  ctx.arcTo(6, 6, 250, 6, r);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 34);
  const mat = new THREE.SpriteMaterial({ map: toTex(c), depthTest: false, transparent: true });
  const s = new THREE.Sprite(mat);
  s.scale.set(1.5, 0.375, 1);
  s.renderOrder = 20;
  return s;
}
