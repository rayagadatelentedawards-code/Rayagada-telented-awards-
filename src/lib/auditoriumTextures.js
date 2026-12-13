import * as THREE from 'three';

function hash2D(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates warm teak/oak ribbed acoustic wood wall paneling with subtle wood fiber & shadow grooves.
 */
export function createAcousticWoodPBR() {
  const w = 512;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = w;
  colorCanvas.height = bumpCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  const slatW = 16;
  for (let sx = 0; sx < w; sx += slatW) {
    const toneShift = (hash2D(sx, 11) - 0.5) * 18;
    const baseR = Math.round(188 + toneShift);
    const baseG = Math.round(138 + toneShift * 0.75);
    const baseB = Math.round(82 + toneShift * 0.45);

    const grad = cCtx.createLinearGradient(sx, 0, sx + slatW, 0);
    grad.addColorStop(0, `rgb(${baseR - 14}, ${baseG - 12}, ${baseB - 8})`);
    grad.addColorStop(0.25, `rgb(${baseR + 8}, ${baseG + 6}, ${baseB + 4})`);
    grad.addColorStop(0.8, `rgb(${baseR}, ${baseG}, ${baseB})`);
    grad.addColorStop(1, `rgb(${baseR - 22}, ${baseG - 18}, ${baseB - 12})`);
    cCtx.fillStyle = grad;
    cCtx.fillRect(sx, 0, slatW - 2, h);

    // Acoustic groove shadow seam
    cCtx.fillStyle = '#3b2410';
    cCtx.fillRect(sx + slatW - 2, 0, 2, h);

    bCtx.fillStyle = '#d8d8d8';
    bCtx.fillRect(sx, 0, slatW - 2, h);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(sx + slatW - 2, 0, 2, h);

    // Subtle vertical wood grain streaks
    for (let g = 0; g < 6; g++) {
      const gx = sx + 2 + hash2D(sx, g * 7) * (slatW - 5);
      cCtx.fillStyle = g % 2 === 0 ? 'rgba(95, 58, 22, 0.14)' : 'rgba(235, 195, 145, 0.1)';
      cCtx.fillRect(gx, 0, 1.2, h);
    }
  }

  // Horizontal panel join seams every 256px
  for (let sy = 0; sy < h; sy += 256) {
    cCtx.fillStyle = 'rgba(42, 24, 8, 0.42)';
    cCtx.fillRect(0, sy, w, 2);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(0, sy, w, 2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  [map, bumpMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 1.6);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

/**
 * Generates matte architectural cream/beige stucco plaster texture for walls & balcony concrete.
 */
export function createCreamPlasterPBR() {
  const size = 512;
  const cCan = document.createElement('canvas');
  const bCan = document.createElement('canvas');
  cCan.width = bCan.width = size;
  cCan.height = bCan.height = size;
  const cCtx = cCan.getContext('2d');
  const bCtx = bCan.getContext('2d');

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const n = (hash2D(x * 0.6, y * 0.6) - 0.5) * 14 + (hash2D(x * 0.15, y * 0.15) - 0.5) * 10;
      cImg.data[i] = Math.min(255, Math.max(0, 234 + n));
      cImg.data[i + 1] = Math.min(255, Math.max(0, 222 + n * 0.95));
      cImg.data[i + 2] = Math.min(255, Math.max(0, 202 + n * 0.85));
      cImg.data[i + 3] = 255;

      const bv = Math.min(255, Math.max(0, 128 + n * 3));
      bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = bv;
      bImg.data[i + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(cCan);
  const bumpMap = new THREE.CanvasTexture(bCan);
  [map, bumpMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 3);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

/**
 * Generates polished vitrified cream marble floor tiles with realistic stone veining & grout lines.
 */
export function createMarbleFloorPBR() {
  const size = 512;
  const cCan = document.createElement('canvas');
  const rCan = document.createElement('canvas');
  cCan.width = rCan.width = size;
  cCan.height = rCan.height = size;
  const cCtx = cCan.getContext('2d');
  const rCtx = rCan.getContext('2d');

  cCtx.fillStyle = '#e4dbd0';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#484848'; // Smooth semi-gloss tile reflection
  rCtx.fillRect(0, 0, size, size);

  const tile = 128;
  for (let ty = 0; ty < size; ty += tile) {
    for (let tx = 0; tx < size; tx += tile) {
      const tint = (hash2D(tx, ty) - 0.5) * 10;
      cCtx.fillStyle = `rgb(${227 + tint}, ${218 + tint}, ${205 + tint})`;
      cCtx.fillRect(tx + 2, ty + 2, tile - 4, tile - 4);

      // Subtle natural marble veins per tile
      cCtx.strokeStyle = 'rgba(176, 160, 140, 0.25)';
      cCtx.lineWidth = 1.5;
      cCtx.beginPath();
      cCtx.moveTo(tx + 12, ty + hash2D(tx + 3, ty) * 90 + 14);
      cCtx.bezierCurveTo(
        tx + 44,
        ty + hash2D(tx + 9, ty) * 100 + 10,
        tx + 84,
        ty + hash2D(tx, ty + 7) * 100 + 10,
        tx + tile - 10,
        ty + hash2D(tx + 5, ty + 5) * 90 + 16
      );
      cCtx.stroke();
    }
  }

  // Grout lines (matte roughness + darker color)
  cCtx.strokeStyle = 'rgba(128, 114, 98, 0.55)';
  cCtx.lineWidth = 3;
  rCtx.strokeStyle = '#e0e0e0';
  rCtx.lineWidth = 4;
  for (let p = 0; p <= size; p += tile) {
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(p, 0);
    rCtx.lineTo(p, size);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, p);
    rCtx.lineTo(size, p);
    rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cCan);
  const roughnessMap = new THREE.CanvasTexture(rCan);
  [map, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 9);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, roughnessMap };
}

/**
 * Generates deep velvet/woven carpet texture & nap bump for stage floor.
 */
export function createVelvetCarpetPBR() {
  const size = 256;
  const cCan = document.createElement('canvas');
  const bCan = document.createElement('canvas');
  cCan.width = bCan.width = size;
  cCan.height = bCan.height = size;
  const cCtx = cCan.getContext('2d');
  const bCtx = bCan.getContext('2d');

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const weave = ((x + y) % 2 === 0 ? 4 : -4) + (hash2D(x, y) - 0.5) * 20;
      cImg.data[i] = Math.min(255, Math.max(0, 232 + weave));
      cImg.data[i + 1] = Math.min(255, Math.max(0, 226 + weave));
      cImg.data[i + 2] = Math.min(255, Math.max(0, 226 + weave));
      cImg.data[i + 3] = 255;

      const bv = Math.min(255, Math.max(0, 128 + weave * 4));
      bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = bv;
      bImg.data[i + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(cCan);
  const bumpMap = new THREE.CanvasTexture(bCan);
  [map, bumpMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(8, 3);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

/**
 * Generates quilted auditorium upholstery fabric with stitched lumbar channels, piping, and micro-weave bump.
 */
export function createSeatFabricPBR() {
  const size = 256;
  const cCan = document.createElement('canvas');
  const bCan = document.createElement('canvas');
  cCan.width = bCan.width = size;
  cCan.height = bCan.height = size;
  const cCtx = cCan.getContext('2d');
  const bCtx = bCan.getContext('2d');

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      // Soft woven twill + center tufted vertical channel seams
      const weave = (Math.sin(x * 0.95 + y * 0.4) * 4 + Math.cos(y * 0.95) * 4) + (hash2D(x, y) - 0.5) * 16;
      const centerSeam = Math.exp(-Math.pow((x - 128) / 3.5, 2)) * -32;
      const sideSeamL = Math.exp(-Math.pow((x - 52) / 3.2, 2)) * -24;
      const sideSeamR = Math.exp(-Math.pow((x - 204) / 3.2, 2)) * -24;
      const horizSeam = Math.exp(-Math.pow((y - 168) / 3.5, 2)) * -26;
      const edgeDist = Math.min(x, y, size - 1 - x, size - 1 - y);
      const bolsterShade = edgeDist < 12 ? -24 : edgeDist < 20 ? 10 : 0;

      const val = Math.min(255, Math.max(125, Math.round(234 + weave + centerSeam + sideSeamL + sideSeamR + horizSeam + bolsterShade)));
      cImg.data[i] = val;
      cImg.data[i + 1] = val;
      cImg.data[i + 2] = val;
      cImg.data[i + 3] = 255;

      const bv = Math.min(255, Math.max(0, Math.round(135 + weave * 3 + (centerSeam + sideSeamL + sideSeamR + horizSeam) * 2.2)));
      bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = bv;
      bImg.data[i + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(cCan);
  const bumpMap = new THREE.CanvasTexture(bCan);
  [map, bumpMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

/**
 * Generates perforated white acoustic grid ceiling tiles + recessed warm LED fixtures.
 */
export function createAcousticCeilingPBR() {
  const size = 512;
  const cCan = document.createElement('canvas');
  const eCan = document.createElement('canvas');
  cCan.width = eCan.width = size;
  cCan.height = eCan.height = size;
  const cCtx = cCan.getContext('2d');
  const eCtx = eCan.getContext('2d');

  cCtx.fillStyle = '#edf0f3';
  cCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Subtle acoustic perforations
  cCtx.fillStyle = 'rgba(130, 140, 152, 0.22)';
  for (let y = 6; y < size; y += 12) {
    for (let x = 6; x < size; x += 12) {
      if (hash2D(x, y) > 0.35) cCtx.fillRect(x, y, 2, 2);
    }
  }

  // Metallic ceiling grid lines
  cCtx.strokeStyle = '#c4cbd4';
  cCtx.lineWidth = 4;
  const step = 64;
  for (let p = 0; p <= size; p += step) {
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();
  }

  // Recessed LED circular bezels & glowing emissive cores
  for (let gy = 32; gy < size; gy += 128) {
    for (let gx = 32; gx < size; gx += 128) {
      cCtx.fillStyle = '#cbd5e1';
      cCtx.beginPath();
      cCtx.arc(gx, gy, 15, 0, Math.PI * 2);
      cCtx.fill();

      cCtx.fillStyle = '#fffbeb';
      cCtx.beginPath();
      cCtx.arc(gx, gy, 11, 0, Math.PI * 2);
      cCtx.fill();

      const grad = eCtx.createRadialGradient(gx, gy, 2, gx, gy, 22);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.55, '#fef3c7');
      grad.addColorStop(1, '#000000');
      eCtx.fillStyle = grad;
      eCtx.beginPath();
      eCtx.arc(gx, gy, 22, 0, Math.PI * 2);
      eCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(cCan);
  const emissiveMap = new THREE.CanvasTexture(eCan);
  [map, emissiveMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 6);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}
