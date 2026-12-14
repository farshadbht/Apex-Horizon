import * as THREE from 'three';
import { CarSkinDefinition } from '../types/game';

const textureCache = new Map<string, THREE.CanvasTexture>();

function getSolidWhiteTexture(): THREE.CanvasTexture {
  const key = '__solid_white__';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 8;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 8, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function getCachedSkinTexture(
  skin: CarSkinDefinition,
  maxAnisotropy: number
): THREE.CanvasTexture {
  if (skin.pattern === 'solid') {
    return getSolidWhiteTexture();
  }

  const existing = textureCache.get(skin.id);
  if (existing) return existing;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (skin.pattern === 'stripes') {
    ctx.fillStyle = skin.primaryHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle metallic center sheen
    const sheen = ctx.createLinearGradient(0, 0, size, 0);
    sheen.addColorStop(0, 'rgba(0,0,0,0.12)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);

    // Dual racing stripes along hood, roof, and rear deck (centered around u = 0.5)
    ctx.fillStyle = skin.secondaryHex;
    ctx.fillRect(size * 0.405, 0, size * 0.068, size);
    ctx.fillRect(size * 0.527, 0, size * 0.068, size);

    // Thin outer pin-lines
    ctx.fillStyle = skin.accentHex;
    ctx.fillRect(size * 0.388, 0, size * 0.008, size);
    ctx.fillRect(size * 0.604, 0, size * 0.008, size);
  } else if (skin.pattern === 'twoTone') {
    // Sleek front-to-rear two-tone gradient fade (v=0 is front nose, v=1 is rear deck)
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0.0, skin.primaryHex);
    grad.addColorStop(0.45, skin.primaryHex);
    grad.addColorStop(0.72, skin.secondaryHex);
    grad.addColorStop(1.0, skin.secondaryHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Side fender contrast bevel
    const sideGrad = ctx.createLinearGradient(0, 0, size, 0);
    sideGrad.addColorStop(0, 'rgba(0,0,0,0.28)');
    sideGrad.addColorStop(0.18, 'rgba(0,0,0,0)');
    sideGrad.addColorStop(0.82, 'rgba(0,0,0,0)');
    sideGrad.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = sideGrad;
    ctx.fillRect(0, 0, size, size);

    // Center accent spine
    ctx.fillStyle = skin.accentHex;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(size * 0.492, size * 0.04, size * 0.016, size * 0.42);
    ctx.globalAlpha = 1;
  } else if (skin.pattern === 'brushed') {
    ctx.fillStyle = skin.primaryHex;
    ctx.fillRect(0, 0, size, size);

    // Deterministic longitudinal brushed metal grain
    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 480; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 24 + rand() * 72;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)';
      ctx.fillRect(x, y, 1.5, len);
    }

    // Center titanium band
    ctx.fillStyle = skin.secondaryHex;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(size * 0.44, 0, size * 0.12, size);
    ctx.globalAlpha = 1;
  } else if (skin.pattern === 'carbon') {
    ctx.fillStyle = skin.secondaryHex;
    ctx.fillRect(0, 0, size, size);

    // Crisp 2x2 diagonal carbon twill weave
    const cell = 8;
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        const shift = ((y / cell) % 2) * (cell / 2);
        ctx.fillStyle = '#33363f';
        ctx.fillRect((x + shift) % size, y, cell * 0.48, cell * 0.45);
        ctx.fillStyle = '#1b1d22';
        ctx.fillRect((x + shift + cell * 0.5) % size, y + cell * 0.45, cell * 0.48, cell * 0.45);
      }
    }

    // Subtle red motorsport center pin-stripe
    ctx.fillStyle = skin.accentHex;
    ctx.fillRect(size * 0.492, 0, size * 0.016, size);
  } else if (skin.pattern === 'hex') {
    // Holographic prismatic gradient + crisp geometric hex overlay
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0.0, '#312e81');
    grad.addColorStop(0.32, skin.primaryHex);
    grad.addColorStop(0.68, skin.secondaryHex);
    grad.addColorStop(1.0, '#a855f7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.5;
    const r = 16;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let row = -1; row < size / (dy * 0.5) + 2; row++) {
      for (let col = -1; col < size / dx + 2; col++) {
        const cx = col * dx;
        const cy = row * (dy * 0.5) + (col % 2 === 0 ? 0 : dy * 0.25);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k;
          const px = cx + r * 0.52 * Math.cos(ang);
          const py = cy + r * 0.52 * Math.sin(ang);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (skin.pattern === 'neonEdge') {
    ctx.fillStyle = skin.primaryHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle dark panel shading
    const panel = ctx.createLinearGradient(0, 0, size, 0);
    panel.addColorStop(0, '#020617');
    panel.addColorStop(0.5, '#1e293b');
    panel.addColorStop(1, '#020617');
    ctx.fillStyle = panel;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 1;

    // Glowing cyan wireframe shoulder & nose trim lines
    ctx.fillStyle = skin.accentHex;
    ctx.fillRect(size * 0.13, 0, size * 0.022, size);
    ctx.fillRect(size * 0.848, 0, size * 0.022, size);
    ctx.fillRect(size * 0.43, 0, size * 0.01, size);
    ctx.fillRect(size * 0.56, 0, size * 0.01, size);
    ctx.fillRect(size * 0.13, size * 0.03, size * 0.74, size * 0.02);
    ctx.fillRect(size * 0.13, size * 0.95, size * 0.74, size * 0.02);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;

  textureCache.set(skin.id, tex);
  return tex;
}
