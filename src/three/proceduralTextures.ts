import * as THREE from 'three';

export function createRoadTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Weathered Bangladeshi highway asphalt
  ctx.fillStyle = '#303742';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle worn tire track corridors
  ctx.fillStyle = 'rgba(20, 24, 30, 0.28)';
  ctx.fillRect(92, 0, 56, 512);
  ctx.fillRect(175, 0, 48, 512);
  ctx.fillRect(292, 0, 48, 512);
  ctx.fillRect(368, 0, 56, 512);

  // Asphalt aggregate grain
  for (let i = 0; i < 3800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 38 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Red-brick laterite edge strip inside asphalt boundary
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(498, 0, 14, 512);

  // Crisp white shoulder lines
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(18, 0, 12, 512);
  ctx.fillRect(482, 0, 12, 512);

  // Center yellow dashed divider
  ctx.fillStyle = '#facc15';
  for (let y = 14; y < 512; y += 128) {
    ctx.fillRect(250, y, 12, 74);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTruckArtPanelTexture(
  primaryColor: string,
  accentColor: string,
  title: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Classic two-tone Bangladeshi wooden truck body: upper yellow floral ribs, lower green folk blocks
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 512, 92);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 92, 512, 100);

  // Scalloped red-and-yellow top rail border
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 88, 512, 10);
  ctx.fillRect(0, 178, 512, 14);
  ctx.fillRect(0, 0, 26, 192);
  ctx.fillRect(486, 0, 26, 192);

  // White corner stars on front/rear red pillars (exact BD truck style)
  [13, 499].forEach((sx) => {
    [46, 136].forEach((sy) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  // Vertical ribbed wooden bays in upper yellow band with painted flowers
  for (let x = 28; x < 484; x += 38) {
    ctx.fillStyle = '#b45309';
    ctx.fillRect(x, 12, 4, 76);

    const cx = x + 20;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(cx, 38, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.arc(cx, 62, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(cx - 2, 46, 4, 14);
  }

  // Lower green band geometric folk lettering blocks framed in white/red/blue
  const blockColors = ['#dc2626', '#2563eb', '#eab308', '#ec4899'];
  for (let i = 0; i < 8; i++) {
    const bx = 34 + i * 56;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(bx, 104, 46, 66);
    ctx.fillStyle = blockColors[i % blockColors.length];
    ctx.fillRect(bx + 4, 108, 38, 58);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(bx + 12, 118, 22, 36);
  }

  // Center folk nameplate plaque
  ctx.fillStyle = accentColor || '#064e3b';
  ctx.fillRect(146, 60, 220, 48);
  ctx.strokeStyle = primaryColor || '#fef08a';
  ctx.lineWidth = 3;
  ctx.strokeRect(146, 60, 220, 48);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 26px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTruckCrownTexture(
  nickname: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Crisp white painted wooden roof crown (মুকুট)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 192);

  // Outer crimson/teal ornate border
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 182);
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 484, 164);

  // Side medallions ("আল্লাহ")
  [66, 446].forEach((cx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, 68, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#065f46';
    ctx.font = 'bold 24px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('আল্লাহ', cx, 68);
  });

  // Colorful folk floral petals flanking center dome
  [146, 366].forEach((fx) => {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(fx - 14, 56, 12, 24, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.ellipse(fx + 14, 56, 12, 24, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(fx, 76, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Center crescent & green dome emblem
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.arc(256, 66, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.arc(256, 62, 24, Math.PI, 0);
  ctx.fillRect(232, 62, 48, 22);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(253, 24, 6, 18);

  // Lower decorative frieze banner
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(20, 122, 472, 50);
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 122, 472, 50);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 28px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nickname, 256, 148);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTruckGrilleButterflyTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Dark metallic radiator mesh
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  for (let x = 8; x < 256; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 160);
    ctx.stroke();
  }
  for (let y = 8; y < 160; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Hand-painted colorful butterfly motif on front radiator grille (from photo!)
  [-1, 1].forEach((side) => {
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.ellipse(128 + side * 48, 62, 44, 34, side * -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(128 + side * 42, 102, 32, 24, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(128 + side * 52, 60, 11, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(122, 36, 12, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCabDoorArtTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Sky-blue painted cab door with village swan & lotus art
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(16, 16, 224, 224);

  // Painted window cutout look at top
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(36, 24, 184, 86);

  // Scenery panel below window (sunset, water, lotus & white swan)
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(30, 126, 196, 100);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(30, 182, 196, 44);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(82, 160, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(166, 186, 28, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(70, 210, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTruckBackTexture(
  primaryColor: string,
  slogan: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 0, 320, 192);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 320, 56);

  ctx.strokeStyle = primaryColor || '#dc2626';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 308, 180);

  // Decorative folk arch box
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(22, 26, 276, 106);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 26, 276, 106);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(slogan, 160, 66);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 16px "Hind Siliguri", sans-serif';
  ctx.fillText('১০০ হাত দূরে থাকুন', 160, 104);

  // Reflective red/yellow hazard strip at bottom
  for (let x = 16; x < 304; x += 24) {
    ctx.fillStyle = (x / 24) % 2 === 0 ? '#ef4444' : '#facc15';
    ctx.fillRect(x, 148, 24, 24);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSignboardTexture(
  bg: string,
  border: string,
  textColor: string,
  line1: string,
  line2?: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 148);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (line2) {
    ctx.font = 'bold 34px "Hind Siliguri", sans-serif';
    ctx.fillText(line1, 256, 58);
    ctx.font = '600 24px "Hind Siliguri", sans-serif';
    ctx.fillText(line2, 256, 112);
  } else {
    ctx.font = 'bold 38px "Hind Siliguri", sans-serif';
    ctx.fillText(line1, 256, 82);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBusSideTexture(
  bodyColor: string,
  label: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, 512, 192);

  // White & gold livery stripe
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 108, 512, 32);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 140, 512, 8);

  // Tinted coach windows with pillars
  ctx.fillStyle = '#0f172a';
  for (let x = 20; x < 484; x += 58) {
    ctx.fillRect(x, 22, 48, 70);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 4, 26, 40, 8);
    ctx.fillStyle = '#0f172a';
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 23px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 124);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
