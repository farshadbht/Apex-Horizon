import * as THREE from 'three';

export function createAsphaltTexture(lanes: number, maxAnisotropy: number): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Base dark slate asphalt
  ctx.fillStyle = '#1e2530';
  ctx.fillRect(0, 0, width, height);

  // Subtle tire wear tracks per lane
  const lanePx = width / lanes;
  for (let l = 0; l < lanes; l++) {
    const cx = (l + 0.5) * lanePx;
    const grad = ctx.createLinearGradient(cx - lanePx * 0.35, 0, cx + lanePx * 0.35, 0);
    grad.addColorStop(0, 'rgba(15, 20, 28, 0)');
    grad.addColorStop(0.28, 'rgba(13, 18, 25, 0.28)');
    grad.addColorStop(0.5, 'rgba(15, 20, 28, 0.05)');
    grad.addColorStop(0.72, 'rgba(13, 18, 25, 0.28)');
    grad.addColorStop(1, 'rgba(15, 20, 28, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - lanePx * 0.4, 0, lanePx * 0.8, height);
  }

  // Deterministic asphalt grain speckle
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.038)' : 'rgba(0,0,0,0.075)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp solid outer edge lines
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(10, 0, 10, height);
  ctx.fillRect(width - 20, 0, 10, height);

  // Bright lane dividers
  for (let l = 1; l < lanes; l++) {
    const x = l * lanePx;
    const isCenterDivider = lanes === 2 || (lanes === 4 && l === 2);

    if (isCenterDivider && lanes === 4) {
      // Double amber center divider on 4-lane highway
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x - 7, 0, 5, height);
      ctx.fillRect(x + 2, 0, 5, height);
    } else if (isCenterDivider && lanes === 2) {
      // Crisp dashed bright amber-white center line
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(x - 5, 24, 10, 200);
      ctx.fillRect(x - 5, 280, 10, 200);
    } else {
      // Dashed crisp white lane markers
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x - 4, 24, 8, 190);
      ctx.fillRect(x - 4, 280, 8, 190);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createShoulderTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 128;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Distinct warm concrete/gravel shoulder base
  ctx.fillStyle = '#536071';
  ctx.fillRect(0, 0, width, height);

  // Subtle surface variation
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(0, 0, width, height / 2);

  // High-contrast inner rumble curb (alternating terracotta-amber and light slate)
  const curbWidth = 26;
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, curbWidth, height / 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, height / 2, curbWidth, height / 2);

  // Outer gravel bevel edge
  ctx.fillStyle = '#3b4754';
  ctx.fillRect(width - 14, 0, 14, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(6, 10, 18, 0.78)');
  grad.addColorStop(0.55, 'rgba(6, 10, 18, 0.42)');
  grad.addColorStop(1, 'rgba(6, 10, 18, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createSkyGradientTexture(): THREE.CanvasTexture {
  const width = 4;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, '#1d406b');
  grad.addColorStop(0.32, '#3d72a4');
  grad.addColorStop(0.56, '#8cb8d8');
  grad.addColorStop(0.72, '#bdd4e5');
  grad.addColorStop(1.0, '#bdd4e5');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createHeadlightBeamTexture(): THREE.CanvasTexture {
  const width = 96;
  const height = 192;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Soft cone beam fading from bright warm-white origin (bottom v=0) forward (top v=1)
  const vGrad = ctx.createLinearGradient(0, height, 0, 0);
  vGrad.addColorStop(0.0, 'rgba(255, 248, 224, 0.92)');
  vGrad.addColorStop(0.28, 'rgba(255, 244, 210, 0.45)');
  vGrad.addColorStop(0.7, 'rgba(220, 238, 255, 0.14)');
  vGrad.addColorStop(1.0, 'rgba(220, 238, 255, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, width, height);

  // Lateral soft falloff
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, width, 0);
  hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.28, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.72, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createTaillightRibbonTexture(): THREE.CanvasTexture {
  const width = 32;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const vGrad = ctx.createLinearGradient(0, 0, 0, height);
  vGrad.addColorStop(0.0, 'rgba(255, 42, 62, 0.95)');
  vGrad.addColorStop(0.35, 'rgba(239, 68, 68, 0.42)');
  vGrad.addColorStop(1.0, 'rgba(239, 68, 68, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, width, 0);
  hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.3, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.7, 'rgba(255,255,255,1)');
  hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
