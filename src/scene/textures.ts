import * as THREE from 'three';

export interface SceneTextures {
  evacuationSignRight: THREE.CanvasTexture;
  evacuationSignUp: THREE.CanvasTexture;
  shelterBanner: THREE.CanvasTexture;
  roadAlbedo: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  sandAlbedo: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  roofTilesAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  waterNormalMap: THREE.CanvasTexture;
  foamStreakMap: THREE.CanvasTexture;
  palmFrondAlbedo: THREE.CanvasTexture;
  seismographAlert: THREE.CanvasTexture;
  aidCrateAlbedo: THREE.CanvasTexture;
  p3kKitAlbedo: THREE.CanvasTexture;
  biscuitAlbedo: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function drawEvacuationSign(
  maxAnisotropy: number,
  directionText: string,
  distanceText: string,
  arrowUp: boolean
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#0f6d3f';
  ctx.fillRect(10, 10, 492, 236);

  ctx.fillStyle = '#ea580c';
  ctx.fillRect(10, 206, 492, 40);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(28, 178);
  ctx.quadraticCurveTo(58, 92, 108, 118);
  ctx.quadraticCurveTo(78, 136, 98, 178);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(136, 78, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(134, 94);
  ctx.lineTo(124, 134);
  ctx.lineTo(106, 168);
  ctx.moveTo(124, 134);
  ctx.lineTo(150, 166);
  ctx.moveTo(132, 106);
  ctx.lineTo(160, 116);
  ctx.moveTo(132, 106);
  ctx.lineTo(110, 120);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('JALUR EVAKUASI', 184, 78);
  ctx.font = 'bold 42px sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('TSUNAMI', 184, 126);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(directionText, 184, 174);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  if (arrowUp) {
    ctx.moveTo(458, 138);
    ctx.lineTo(432, 172);
    ctx.lineTo(446, 172);
    ctx.lineTo(446, 194);
    ctx.lineTo(470, 194);
    ctx.lineTo(470, 172);
    ctx.lineTo(484, 172);
  } else {
    ctx.moveTo(484, 166);
    ctx.lineTo(454, 144);
    ctx.lineTo(454, 157);
    ctx.lineTo(426, 157);
    ctx.lineTo(426, 175);
    ctx.lineTo(454, 175);
    ctx.lineTo(454, 188);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(distanceText, 28, 234);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawShelterBanner(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 256);

  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 236);

  ctx.fillStyle = '#15803d';
  ctx.fillRect(20, 20, 984, 62);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ZONA EVAKUASI SEMENTARA · GEDUNG TES 3 LANTAI', 512, 63);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('TEMPAT EVAKUASI SEMENTARA', 512, 150);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 30px sans-serif';
  ctx.fillText('KETINGGIAN +18 METER MDPL · LANTAI 3 AMAN TSUNAMI', 512, 208);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawSeismographAlert(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 256);

  // Alert banner
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(10, 10, 492, 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('GEMPA 8.4 SR - POTENSI TSUNAMI', 256, 45);

  // Grid lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 1;
  for (let x = 20; x <= 492; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 74);
    ctx.lineTo(x, 212);
    ctx.stroke();
  }
  for (let y = 78; y <= 212; y += 26) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(496, y);
    ctx.stroke();
  }

  // Violent seismic waveform
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 20; x <= 492; x += 4) {
    const t = (x - 20) / 472;
    const burst = Math.exp(-Math.pow((t - 0.58) * 3.2, 2));
    const amp = 8 + burst * 54;
    const y = 142 + Math.sin(x * 0.48) * amp * Math.cos(x * 0.19);
    if (x === 20) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('POS PANTAU · EWS AKTIF', 20, 238);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f87171';
  ctx.fillText('KEDALAMAN: 12 KM', 492, 238);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawAidCrateAlbedo(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(28, 72, 200, 112);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TIM SAR', 128, 116);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('LOGISTIK DARURAT', 128, 152);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawP3kKitAlbedo(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(108, 48, 40, 112);
  ctx.fillRect(72, 84, 112, 40);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KOTAK P3K', 128, 212);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawBiscuitAlbedo(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(20, 48, 216, 160);
  ctx.fillStyle = '#92400e';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BISKUIT', 128, 118);
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('ENERGI', 128, 160);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawRoadTextures(maxAnisotropy: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [albedoC, aCtx] = makeCanvas(512, 512);
  const [bumpC, bCtx] = makeCanvas(512, 512);

  aCtx.fillStyle = '#2d333b';
  aCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 35 + Math.floor(Math.random() * 35);
    aCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    aCtx.fillRect(x, y, 2, 2);

    const bv = 95 + Math.floor(Math.random() * 65);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  aCtx.fillStyle = '#e2e8f0';
  aCtx.fillRect(26, 0, 12, 512);
  aCtx.fillRect(474, 0, 12, 512);

  aCtx.fillStyle = '#eab308';
  for (let y = 16; y < 512; y += 96) {
    aCtx.fillRect(250, y, 12, 56);
  }

  const albedo = new THREE.CanvasTexture(albedoC);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(1, 14);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpC);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(1, 14);

  return [albedo, bump];
}

function drawSandTextures(maxAnisotropy: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [albedoC, aCtx] = makeCanvas(256, 256);
  const [bumpC, bCtx] = makeCanvas(256, 256);

  aCtx.fillStyle = '#c9b38c';
  aCtx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = Math.random() > 0.5 ? '#d8c39d' : '#b29b74';
    aCtx.fillStyle = shade;
    aCtx.fillRect(x, y, 2, 2);

    const b = 100 + Math.floor(Math.random() * 55);
    bCtx.fillStyle = `rgb(${b},${b},${b})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  bCtx.strokeStyle = 'rgba(200,200,200,0.25)';
  bCtx.lineWidth = 3;
  for (let y = 12; y < 256; y += 24) {
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.bezierCurveTo(85, y + 6, 170, y - 6, 256, y);
    bCtx.stroke();
  }

  const albedo = new THREE.CanvasTexture(albedoC);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(16, 16);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpC);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(16, 16);

  return [albedo, bump];
}

function drawConcreteBump(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const b = 95 + Math.floor(Math.random() * 65);
    ctx.fillStyle = `rgb(${b},${b},${b})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function drawRoofTilesAlbedo(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9a3b26';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = '#7c2d1c';
    ctx.fillRect(0, y, 256, 4);
    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = (x / 24 + y / 32) % 2 === 0 ? '#a9432c' : '#8e3421';
      ctx.fillRect(x + 2, y + 4, 20, 26);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawContactShadow(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(6, 10, 16, 0.72)');
  grad.addColorStop(0.55, 'rgba(6, 10, 16, 0.32)');
  grad.addColorStop(1, 'rgba(6, 10, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function drawWaterNormalMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const heights = new Float32Array(size * size);

  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * twoPi;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * twoPi;
      const h =
        Math.sin(u * 3 + v * 2) * 0.32 +
        Math.cos(u * 5 - v * 4) * 0.24 +
        Math.sin(u * 9 + v * 7) * 0.14 +
        Math.cos(u * 13 - v * 11) * 0.08 +
        Math.sin(u * 19 + v * 16) * 0.04;
      heights[y * size + x] = h;
    }
  }

  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    const yPrev = (y - 1 + size) % size;
    const yNext = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xPrev = (x - 1 + size) % size;
      const xNext = (x + 1) % size;

      const dX = (heights[y * size + xNext] - heights[y * size + xPrev]) * strength;
      const dY = (heights[yNext * size + x] - heights[yPrev * size + x]) * strength;
      const nz = 1.0;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + nz * nz);

      const nx = -dX * invLen;
      const ny = -dY * invLen;
      const nnz = nz * invLen;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nnz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawFoamStreakMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 3 + Math.random() * 14;
    const h = 38 + Math.random() * 130;
    const alpha = 0.14 + Math.random() * 0.42;

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.28, `rgba(240,248,255,${alpha.toFixed(2)})`);
    grad.addColorStop(0.72, `rgba(224,242,254,${(alpha * 0.8).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y + h * 0.5, w * 0.5, h * 0.5, (Math.random() - 0.5) * 0.22, 0, Math.PI * 2);
    ctx.fill();
    if (y + h > size) {
      ctx.beginPath();
      ctx.ellipse(x, y + h * 0.5 - size, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let i = 0; i < 1600; i++) {
    const bx = Math.random() * size;
    const by = Math.random() * size;
    const r = 0.8 + Math.random() * 2.8;
    const a = 0.18 + Math.random() * 0.55;
    ctx.fillStyle = `rgba(245, 251, 255, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawPalmFrondAlbedo(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#3b6e28';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#6f8f38';
  ctx.fillRect(122, 0, 12, 256);

  for (let y = 0; y < 256; y += 10) {
    ctx.strokeStyle = '#538c34';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(126, y);
    ctx.lineTo(8, y + 26);
    ctx.moveTo(130, y);
    ctx.lineTo(248, y + 26);
    ctx.stroke();

    ctx.strokeStyle = '#274d19';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(126, y + 4);
    ctx.lineTo(8, y + 30);
    ctx.moveTo(130, y + 4);
    ctx.lineTo(248, y + 30);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSceneTextures(renderer: THREE.WebGLRenderer): SceneTextures {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const evacuationSignRight = drawEvacuationSign(
    maxAniso,
    'KE DATARAN TINGGI ->',
    'IKUTI RAMBU · JAUHI PANTAI',
    false
  );
  const evacuationSignUp = drawEvacuationSign(
    maxAniso,
    'GEDUNG EVAKUASI 60M',
    'TERUS MENDAKI KE +18 MDPL',
    true
  );
  const shelterBanner = drawShelterBanner(maxAniso);
  const [roadAlbedo, roadBump] = drawRoadTextures(maxAniso);
  const [sandAlbedo, sandBump] = drawSandTextures(maxAniso);
  const concreteBump = drawConcreteBump();
  const roofTilesAlbedo = drawRoofTilesAlbedo(maxAniso);
  const contactShadow = drawContactShadow();
  const waterNormalMap = drawWaterNormalMap(maxAniso);
  const foamStreakMap = drawFoamStreakMap(maxAniso);
  const palmFrondAlbedo = drawPalmFrondAlbedo(maxAniso);
  const seismographAlert = drawSeismographAlert(maxAniso);
  const aidCrateAlbedo = drawAidCrateAlbedo(maxAniso);
  const p3kKitAlbedo = drawP3kKitAlbedo(maxAniso);
  const biscuitAlbedo = drawBiscuitAlbedo(maxAniso);

  return {
    evacuationSignRight,
    evacuationSignUp,
    shelterBanner,
    roadAlbedo,
    roadBump,
    sandAlbedo,
    sandBump,
    concreteBump,
    roofTilesAlbedo,
    contactShadow,
    waterNormalMap,
    foamStreakMap,
    palmFrondAlbedo,
    seismographAlert,
    aidCrateAlbedo,
    p3kKitAlbedo,
    biscuitAlbedo,
    dispose: () => {
      evacuationSignRight.dispose();
      evacuationSignUp.dispose();
      shelterBanner.dispose();
      roadAlbedo.dispose();
      roadBump.dispose();
      sandAlbedo.dispose();
      sandBump.dispose();
      concreteBump.dispose();
      roofTilesAlbedo.dispose();
      contactShadow.dispose();
      waterNormalMap.dispose();
      foamStreakMap.dispose();
      palmFrondAlbedo.dispose();
      seismographAlert.dispose();
      aidCrateAlbedo.dispose();
      p3kKitAlbedo.dispose();
      biscuitAlbedo.dispose();
    },
  };
}
