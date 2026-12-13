import * as THREE from 'three';

export function canvasTexture(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export function drawCE(ctx, x, y, s, color = '#222') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.16;
  ctx.lineCap = 'butt';
  // C
  ctx.beginPath();
  ctx.arc(x, y, s * 0.5, Math.PI * 0.32, Math.PI * 1.68);
  ctx.stroke();
  // E
  ctx.beginPath();
  ctx.arc(x + s * 1.15, y, s * 0.5, Math.PI * 0.32, Math.PI * 1.68);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + s * 0.75, y);
  ctx.lineTo(x + s * 1.35, y);
  ctx.stroke();
  ctx.restore();
}

export function drawBin(ctx, x, y, s, color = '#222') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.09;
  ctx.strokeRect(x - s * 0.3, y - s * 0.35, s * 0.6, s * 0.75);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.42, y - s * 0.45);
  ctx.lineTo(x + s * 0.42, y - s * 0.45);
  ctx.moveTo(x - s * 0.5, y - s * 0.6);
  ctx.lineTo(x + s * 0.5, y + s * 0.6);
  ctx.moveTo(x + s * 0.5, y - s * 0.6);
  ctx.lineTo(x - s * 0.5, y + s * 0.6);
  ctx.stroke();
  ctx.restore();
}

/** Radial gradient texture (used for blob shadows, glows, floor alpha). */
export function radialTexture(stops, size = 256, srgb = false) {
  return canvasTexture(
    size,
    size,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      for (const [o, c] of stops) g.addColorStop(o, c);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    { srgb }
  );
}
