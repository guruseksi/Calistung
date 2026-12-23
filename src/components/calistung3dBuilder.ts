import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export interface CalistungRig {
  root: THREE.Group;
  bookGroup: THREE.Group;
  pencilGroup: THREE.Group;
  blocksGroup: THREE.Group;
  starMesh: THREE.Mesh;
  orbitalRing: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

function makeBlockFaceTexture(
  glyph: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle inset rounded frame
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    const pad = 26;
    const r = 34;
    ctx.beginPath();
    ctx.moveTo(pad + r, pad);
    ctx.lineTo(size - pad - r, pad);
    ctx.quadraticCurveTo(size - pad, pad, size - pad, pad + r);
    ctx.lineTo(size - pad, size - pad - r);
    ctx.quadraticCurveTo(size - pad, size - pad, size - pad - r, size - pad);
    ctx.lineTo(pad + r, size - pad);
    ctx.quadraticCurveTo(pad, size - pad, pad, size - pad - r);
    ctx.lineTo(pad, pad + r);
    ctx.quadraticCurveTo(pad, pad, pad + r, pad);
    ctx.closePath();
    ctx.stroke();

    // Crisp bold glyph
    ctx.fillStyle = fgHex;
    ctx.font = '800 132px "Baloo 2", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, size / 2, size / 2 + 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function makePageTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F7F3FF';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#B9A5F8';
    for (let y = 42; y <= 206; y += 28) {
      const lineW = y % 56 === 14 ? 132 : 168;
      ctx.beginPath();
      ctx.roundRect(42, y, lineW, 9, 4.5);
      ctx.fill();
    }
    // Small navy accent bar like a heading
    ctx.fillStyle = '#5B21B6';
    ctx.beginPath();
    ctx.roundRect(42, 42, 92, 10, 5);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(15, 27, 61, 0.28)');
    grad.addColorStop(0.5, 'rgba(76, 29, 149, 0.11)');
    grad.addColorStop(1, 'rgba(15, 27, 61, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createStarGeometry(outerR: number, innerR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.45,
    bevelSize: depth * 0.35,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

function createCurvedPageGeometry(width: number, thickness: number, depth: number): THREE.ExtrudeGeometry {
  // Single arched wing representing one side of an open storybook (pivoted at spine x=0)
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.04);
  shape.quadraticCurveTo(width * 0.46, 0.28, width, 0.08);
  shape.lineTo(width, 0.08 - thickness);
  shape.quadraticCurveTo(width * 0.46, 0.28 - thickness, 0, 0.04 - thickness);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/**
 * Builds the composite procedural 3D Calistung learning sculpture:
 * - Beveled open storybook (navy hardcover, arched white pages, lilac ribbon)
 * - Stylized chunky hexagonal pencil (violet barrel, brushed gold ferrule, wood cone, navy tip, lilac eraser)
 * - Three beveled learning blocks ("A", "1", "+") with CanvasTexture faces
 * - Beveled brushed-gold 5-point star & satin lilac orbital ring
 */
export function buildCalistungRig(maxAnisotropy: number, castShadow: boolean): CalistungRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Shared PBR material palette (distinct roughness >= 0.25 between adjacent surfaces)
  const navyCoverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f1b3d,
      roughness: 0.42,
      metalness: 0.12,
    }),
  );
  const paperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7f3ff,
      roughness: 0.84,
      metalness: 0.0,
    }),
  );
  const violetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6d28d9,
      roughness: 0.34,
      metalness: 0.08,
    }),
  );
  const lilacSatinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc4b5fd,
      roughness: 0.36,
      metalness: 0.14,
    }),
  );
  const lilacSoftMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xede9fe,
      roughness: 0.65,
      metalness: 0.0,
    }),
  );
  const eraserMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      roughness: 0.84,
      metalness: 0.0,
    }),
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf3dec2,
      roughness: 0.78,
      metalness: 0.0,
    }),
  );
  const goldMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6c94c,
      roughness: 0.18,
      metalness: 0.9,
    }),
  );

  const root = new THREE.Group();

  // --- 1. Open Storybook (Membaca) ---
  const bookGroup = new THREE.Group();
  bookGroup.position.set(0, -0.34, 0.05);
  bookGroup.rotation.set(0.32, -0.22, 0.03);

  const coverGeo = trackGeo(new RoundedBoxGeometry(1.18, 0.08, 1.56, 3, 0.035));
  const leftCover = new THREE.Mesh(coverGeo, navyCoverMat);
  leftCover.position.set(-0.6, -0.08, 0);
  leftCover.rotation.z = -0.1;
  leftCover.castShadow = castShadow;
  leftCover.receiveShadow = castShadow;
  bookGroup.add(leftCover);

  const rightCover = new THREE.Mesh(coverGeo, navyCoverMat);
  rightCover.position.set(0.6, -0.08, 0);
  rightCover.rotation.z = 0.1;
  rightCover.castShadow = castShadow;
  rightCover.receiveShadow = castShadow;
  bookGroup.add(rightCover);

  const spineGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 1.56, 16));
  spineGeo.rotateX(Math.PI / 2);
  const spine = new THREE.Mesh(spineGeo, violetMat);
  spine.position.set(0, -0.1, 0);
  spine.castShadow = castShadow;
  bookGroup.add(spine);

  const pageGeoRight = trackGeo(createCurvedPageGeometry(1.06, 0.18, 1.4));
  const rightPage = new THREE.Mesh(pageGeoRight, paperMat);
  rightPage.position.set(0.01, 0.06, 0);
  rightPage.castShadow = castShadow;
  rightPage.receiveShadow = castShadow;
  bookGroup.add(rightPage);

  const leftPage = new THREE.Mesh(pageGeoRight, paperMat);
  leftPage.scale.x = -1;
  leftPage.position.set(-0.01, 0.06, 0);
  leftPage.castShadow = castShadow;
  leftPage.receiveShadow = castShadow;
  bookGroup.add(leftPage);

  // Printed graphic lines inset slightly above curved pages (offset >= 0.02)
  const pageTex = trackTex(makePageTexture(maxAnisotropy));
  const pagePrintMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pageTex,
      roughness: 0.85,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const sheetGeo = trackGeo(new THREE.PlaneGeometry(0.76, 1.12));
  const rightSheet = new THREE.Mesh(sheetGeo, pagePrintMat);
  rightSheet.rotation.set(-Math.PI / 2, 0.06, 0);
  rightSheet.position.set(0.54, 0.245, 0);
  bookGroup.add(rightSheet);

  const leftSheet = new THREE.Mesh(sheetGeo, pagePrintMat);
  leftSheet.rotation.set(-Math.PI / 2, -0.06, 0);
  leftSheet.position.set(-0.54, 0.245, 0);
  bookGroup.add(leftSheet);

  // Draping lilac ribbon bookmark
  const ribbonGeo = trackGeo(new RoundedBoxGeometry(0.11, 0.03, 0.62, 2, 0.012));
  const ribbon = new THREE.Mesh(ribbonGeo, violetMat);
  ribbon.position.set(0.14, 0.1, 0.86);
  ribbon.rotation.x = 0.58;
  ribbon.castShadow = castShadow;
  bookGroup.add(ribbon);

  root.add(bookGroup);

  // --- 2. Stylized Chunky Pencil (Menulis) ---
  const pencilGroup = new THREE.Group();
  pencilGroup.position.set(-1.12, 0.42, 0.28);
  pencilGroup.rotation.set(0.28, 0.25, -0.58);

  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 1.38, 6));
  const barrel = new THREE.Mesh(barrelGeo, violetMat);
  barrel.castShadow = castShadow;
  pencilGroup.add(barrel);

  const ferruleGeo = trackGeo(new THREE.CylinderGeometry(0.152, 0.152, 0.2, 20));
  const ferrule = new THREE.Mesh(ferruleGeo, goldMetalMat);
  ferrule.position.y = 0.78;
  ferrule.castShadow = castShadow;
  pencilGroup.add(ferrule);

  const eraserGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 18));
  const eraser = new THREE.Mesh(eraserGeo, eraserMat);
  eraser.position.y = 0.97;
  pencilGroup.add(eraser);

  const coneGeo = trackGeo(new THREE.ConeGeometry(0.145, 0.34, 16));
  coneGeo.rotateX(Math.PI);
  const cone = new THREE.Mesh(coneGeo, woodMat);
  cone.position.y = -0.86;
  cone.castShadow = castShadow;
  pencilGroup.add(cone);

  const tipGeo = trackGeo(new THREE.ConeGeometry(0.058, 0.13, 14));
  tipGeo.rotateX(Math.PI);
  const tip = new THREE.Mesh(tipGeo, navyCoverMat);
  tip.position.y = -0.98;
  pencilGroup.add(tip);

  root.add(pencilGroup);

  // --- 3. Three Beveled Learning Cubes: A, 1, + (Berhitung & Literasi) ---
  const blocksGroup = new THREE.Group();
  blocksGroup.position.set(0.76, 0.48, 0.14);

  const cubeGeo = trackGeo(new RoundedBoxGeometry(0.56, 0.56, 0.56, 3, 0.085));

  const texA = trackTex(makeBlockFaceTexture('A', '#F8F5FF', '#0F1B3D', '#7C3AED', maxAnisotropy));
  const tex1 = trackTex(makeBlockFaceTexture('1', '#0F1B3D', '#FFFFFF', '#A78BFA', maxAnisotropy));
  const texPlus = trackTex(makeBlockFaceTexture('+', '#C4B5FD', '#0F1B3D', '#5B21B6', maxAnisotropy));

  const matA = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: texA, roughness: 0.35, metalness: 0.04 }));
  const mat1 = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex1, roughness: 0.32, metalness: 0.08 }));
  const matPlus = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: texPlus, roughness: 0.38, metalness: 0.04 }));

  const cubeA = new THREE.Mesh(cubeGeo, matA);
  cubeA.position.set(-0.62, 0.24, -0.22);
  cubeA.rotation.set(-0.18, 0.42, 0.14);
  cubeA.castShadow = castShadow;
  blocksGroup.add(cubeA);

  const cube1 = new THREE.Mesh(cubeGeo, mat1);
  cube1.position.set(0.16, -0.02, 0.18);
  cube1.rotation.set(0.16, -0.36, -0.12);
  cube1.castShadow = castShadow;
  blocksGroup.add(cube1);

  const cubePlus = new THREE.Mesh(cubeGeo, matPlus);
  cubePlus.position.set(0.28, 0.62, -0.18);
  cubePlus.rotation.set(0.26, 0.28, 0.22);
  cubePlus.scale.setScalar(0.82);
  cubePlus.castShadow = castShadow;
  blocksGroup.add(cubePlus);

  root.add(blocksGroup);

  // --- 4. Floating Brushed-Gold Star Accent ---
  const starGeo = trackGeo(createStarGeometry(0.26, 0.12, 0.09));
  const starMesh = new THREE.Mesh(starGeo, goldMetalMat);
  starMesh.position.set(-0.22, 1.08, -0.08);
  starMesh.rotation.set(0.2, 0.35, -0.18);
  starMesh.castShadow = castShadow;
  root.add(starMesh);

  // --- 5. Satin Lilac Orbital Ring + Tiny Accent Bead ---
  const ringGeo = trackGeo(new THREE.TorusGeometry(1.68, 0.032, 14, 72));
  const orbitalRing = new THREE.Mesh(ringGeo, lilacSatinMat);
  orbitalRing.rotation.set(1.46, 0.2, -0.16);
  orbitalRing.position.set(0, -0.14, -0.14);
  root.add(orbitalRing);

  const beadGeo = trackGeo(new THREE.SphereGeometry(0.088, 16, 16));
  const bead = new THREE.Mesh(beadGeo, lilacSoftMat);
  bead.position.set(1.68, 0, 0);
  orbitalRing.add(bead);

  const bead2 = new THREE.Mesh(beadGeo, navyCoverMat);
  bead2.scale.setScalar(0.72);
  bead2.position.set(-1.68, 0, 0);
  orbitalRing.add(bead2);

  // --- 6. Soft Radial Contact Shadow Plane beneath sculpture ---
  const shadowTex = trackTex(makeContactShadowTexture());
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(3.8, 2.2));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.set(0, -1.06, 0);

  return {
    root,
    bookGroup,
    pencilGroup,
    blocksGroup,
    starMesh,
    orbitalRing,
    shadowDisc,
    disposables: { geometries, materials, textures },
  };
}
