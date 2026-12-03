// Standalone Three.js 3D Shaniwar Wada hero scene extracted from https://ccd.gdgcloudpune.in
// Requires `three` (r186+ or compatible WebGLRenderer/ExtrudeGeometry/EdgesGeometry).
import * as THREE from 'three';

export const WADA_COLORWAYS = {
  classic: { tl: 0x4285f4, tr: 0x4285f4, gate: 0xf9ab00, drum: 0xf9ab00, roof: 0xf0f0f0, step: 0xf0f0f0, trim: 0xf0f0f0 },
  four: { tl: 0x4285f4, tr: 0xea4335, gate: 0xf9ab00, drum: 0x34a853, roof: 0xf0f0f0, step: 0xf0f0f0, trim: 0xf0f0f0 },
  blue: { tl: 0x4285f4, tr: 0x4285f4, gate: 0x4285f4, drum: 0x4285f4, roof: 0x4285f4, step: 0x4285f4, trim: 0x4285f4 },
  white: { tl: 0xf0f0f0, tr: 0xf0f0f0, gate: 0xf0f0f0, drum: 0xf0f0f0, roof: 0xf0f0f0, step: 0xf0f0f0, trim: 0xf0f0f0 },
  charcoal: { tl: 0x2a2a2a, tr: 0x2a2a2a, gate: 0x2a2a2a, drum: 0x2a2a2a, roof: 0xf9ab00, step: 0x2a2a2a, trim: 0xf9ab00 },
  green: { tl: 0x34a853, tr: 0x34a853, gate: 0xf9ab00, drum: 0x4285f4, roof: 0xf0f0f0, step: 0xf0f0f0, trim: 0xf0f0f0 },
  red: { tl: 0xea4335, tr: 0xea4335, gate: 0xf0f0f0, drum: 0xf9ab00, roof: 0x4285f4, step: 0xf0f0f0, trim: 0x4285f4 },
  yellow: { tl: 0xf9ab00, tr: 0xf9ab00, gate: 0x4285f4, drum: 0xea4335, roof: 0xf0f0f0, step: 0xf0f0f0, trim: 0xf0f0f0 },
  sandstone: { tl: 0xc79a6b, tr: 0xc79a6b, gate: 0xd9b48a, drum: 0xa8784e, roof: 0xe8d6bb, step: 0xe8d6bb, trim: 0xe8d6bb },
};

export const WADA_VIEWS = {
  low: { target: [1.2, 7.6, 0.5], dir: [0.24, -0.1, 1], width: 19.5, height: 10 },
  front: { target: [0, 7, 0.5], dir: [0, 0.03, 1], width: 17, height: 9.5 },
  frontlow: { target: [0, 8, 0.5], dir: [0, -0.2, 1], width: 17.5, height: 10 },
  left: { target: [-1.2, 7.4, 0.5], dir: [-0.3, -0.05, 1], width: 19.5, height: 10 },
  right: { target: [1.3, 7.4, 0.5], dir: [0.3, -0.05, 1], width: 19.5, height: 10 },
  high: { target: [1.5, 5.5, 0.5], dir: [0.45, 0.5, 1], width: 20, height: 10 },
  bird: { target: [0, 4, 0], dir: [0.15, 1.2, 1], width: 19, height: 12 },
  worm: { target: [0, 9, 0.5], dir: [0.15, -0.38, 1], width: 19, height: 11 },
  gate: { target: [0, 6.5, 2.5], dir: [0.12, -0.04, 1], width: 9, height: 7 },
  scenery: { target: [-1.5, 4.5, 0], dir: [0.18, 0.28, 1], width: 42, height: 22 },
};

function offsetOf(el) {
  let x = 0, y = 0;
  for (let p = el; p; p = p.offsetParent) { x += p.offsetLeft; y += p.offsetTop; }
  return { x, y, width: el.offsetWidth, height: el.offsetHeight };
}

function boxWithin(el, container) {
  const a = offsetOf(el), b = offsetOf(container);
  return { x: a.x - b.x, y: a.y - b.y, width: a.width, height: a.height };
}

function polyShape(radius, sides) {
  const s = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) * Math.PI * 2) / sides;
    const x = Math.cos(a) * radius, y = Math.sin(a) * radius;
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  s.closePath();
  return s;
}

function towerRing(radius, height, holeRadius) {
  const outer = polyShape(radius, 16);
  if (holeRadius) {
    const hole = new THREE.Path();
    hole.setFromPoints(polyShape(holeRadius, 16).getPoints().reverse());
    outer.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(outer, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function archWall(w, h, archW, archH, depth) {
  const hw = archW / 2, straight = archH - 1.05 * hw;
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-hw, 0);
  s.lineTo(-hw, straight);
  s.absarc(0, straight, hw, Math.PI, 0, true);
  s.lineTo(hw, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function nicheWindow(w, h, depth) {
  const hw = w / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw, h - hw);
  s.absarc(0, h - hw, hw, 0, Math.PI, false);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeBack = (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

/**
 * Mounts the interactive 3D Shaniwar Wada Three.js scene into `container`.
 * @param {HTMLElement} container
 * @param {{ view?: keyof typeof WADA_VIEWS, colors?: keyof typeof WADA_COLORWAYS, focus?: HTMLElement, isHeld?: () => boolean, onReady?: () => void }} opts
 */
export function createHeroScene(container, opts = {}) {
  const isMobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);

  const maxDpr = Math.min(window.devicePixelRatio || 1, 1.5);
  if (!isMobile) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  const canvas = renderer.domElement;
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.style.cssText = `position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;outline:none;cursor:${reducedMotion ? 'default' : 'grab'};`;
  container.replaceChildren(canvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x1e1e1e, 60, 120);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 300);
  const root = new THREE.Group();
  scene.add(root);

  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x202020, 1.15));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.3);
  keyLight.position.set(-14, 20, 20);
  if (renderer.shadowMap.enabled) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    const sc = keyLight.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -12; sc.near = 1; sc.far = 90;
    keyLight.shadow.bias = -6e-4;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const warmLight = new THREE.DirectionalLight(0xffd08a, 1.2);
  warmLight.position.set(16, 8, -18);
  scene.add(warmLight);

  // Low-poly faceted terrain (right-side diorama only, ending naturally around x = -54):
  // green grass -> brown riverbanks -> blue winding river -> sandstone Wada plaza -> blended low-poly mountains
  const terrainBase = new THREE.PlaneGeometry(132, 140, 44, 42);
  terrainBase.rotateX(-Math.PI / 2);
  terrainBase.translate(12, 0, 0); // x spans -54 .. +78
  const riverX = (vz) => -28 + vz * 0.48 + Math.sin(vz * 0.13) * 3.2;
  const terrainHeight = (vx, vz) => {
    const distFromWada = Math.hypot(vx / 17, vz / 10);
    const flatBlend = clamp01((distFromWada - 0.85) / 0.65);
    const rDist = Math.abs(vx - riverX(vz));
    const riverDip = rDist < 4.2 ? -0.55 * (1 - rDist / 4.2) : 0;
    const hillLift = vz < -14 ? Math.pow((-vz - 14) / 34, 1.3) * (6.5 + 3.5 * Math.sin(vx * 0.09)) : 0;
    const wave = (Math.sin(vx * 0.24 + vz * 0.19) * 0.5 + Math.cos(vx * 0.43 - vz * 0.29) * 0.35 + Math.sin(vx * 0.12) * 0.4) * flatBlend;
    return (rDist < 4.2 ? riverDip : wave + hillLift * flatBlend) - 0.05;
  };
  const pos = terrainBase.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    const vz = pos.getZ(i);
    // Give the left border (x ≈ -54) an organic low-poly diorama edge
    if (vx < -48) {
      vx += Math.sin(vz * 0.28) * 3.2 + Math.cos(vz * 0.61) * 1.4;
      pos.setX(i, vx);
    }
    pos.setY(i, terrainHeight(vx, vz));
  }
  const terrainGeo = terrainBase.toNonIndexed();
  terrainGeo.computeVertexNormals();
  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const cSand1 = new THREE.Color(0x6b5a48), cSand2 = new THREE.Color(0x594a3b);
  const cBrown1 = new THREE.Color(0x6e4e37), cBrown2 = new THREE.Color(0x7c593e), cBrown3 = new THREE.Color(0x5c402c);
  const cWater1 = new THREE.Color(0x2d7ef0), cWater2 = new THREE.Color(0x4285f4), cWater3 = new THREE.Color(0x1f62c4);
  const cGrass1 = new THREE.Color(0x2d7a47), cGrass2 = new THREE.Color(0x34a853), cGrass3 = new THREE.Color(0x236238);
  const cMtn1 = new THREE.Color(0x334863), cMtn2 = new THREE.Color(0x29394f), cMtnCap = new THREE.Color(0x4d688a);
  const tmpC = new THREE.Color();
  for (let i = 0; i < tPos.count; i += 3) {
    const cx = (tPos.getX(i) + tPos.getX(i + 1) + tPos.getX(i + 2)) / 3;
    const cy = (tPos.getY(i) + tPos.getY(i + 1) + tPos.getY(i + 2)) / 3;
    const cz = (tPos.getZ(i) + tPos.getZ(i + 1) + tPos.getZ(i + 2)) / 3;
    const dWada = Math.hypot(cx / 17, cz / 10);
    const rDist = Math.abs(cx - riverX(cz));
    const hash = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233)) % 1;
    if (dWada < 0.92) {
      tmpC.copy(hash > 0.5 ? cSand1 : cSand2);
    } else if (rDist < 4.2 && cz > -18) {
      tmpC.copy(hash < 0.35 ? cWater1 : hash < 0.72 ? cWater2 : cWater3);
    } else if (cy > 3.2) {
      tmpC.copy(cy > 6.5 ? cMtnCap : hash > 0.45 ? cMtn1 : cMtn2);
    } else if (rDist < 12.5 || (cx > -24 && cx < -10 && cz > -8)) {
      tmpC.copy(hash < 0.33 ? cBrown1 : hash < 0.68 ? cBrown2 : cBrown3);
    } else {
      tmpC.copy(hash < 0.33 ? cGrass1 : hash < 0.68 ? cGrass2 : cGrass3);
    }
    for (let k = 0; k < 3; k++) {
      tColors[(i + k) * 3] = tmpC.r;
      tColors[(i + k) * 3 + 1] = tmpC.g;
      tColors[(i + k) * 3 + 2] = tmpC.b;
    }
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88, metalness: 0.02 }),
  );
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);
  root.add(new THREE.LineSegments(new THREE.EdgesGeometry(terrainGeo, 1), new THREE.LineBasicMaterial({ color: 0xf0f0f0, transparent: true, opacity: 0.14 })));

  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.ShadowMaterial({ opacity: 0.45 }));
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.01;
  shadowPlane.receiveShadow = true;
  root.add(shadowPlane);

  const palette = WADA_COLORWAYS[opts.colors] ?? WADA_COLORWAYS.classic;
  const matCache = new Map();
  const edgeMatCache = new Map();
  const depthGroups = new Map();
  const layers = [];
  const pieces = [];
  const stepAngle = (2 * Math.PI) / 16;
  const cosHalf = Math.cos(Math.PI / 16);

  const add = (geo, color, x, y, z, depth, rotY) => {
    if (rotY) geo.rotateY(rotY);
    geo.translate(x, y, z);
    pieces.push({ geometry: geo, color, depth });
  };

  [-1, 1].forEach((side, idx) => {
    const cx = 9.8 * side, d0 = 0.12 * idx, tc = side < 0 ? palette.tl : palette.tr;
    add(towerRing(5.7, 0.98), tc, cx, 0, 0, d0);
    add(towerRing(5.39, 8.3), tc, cx, 0.98, 0, d0 + 0.08);
    add(towerRing(5.85, 0.28), tc, cx, 9.24, 0, d0 + 0.32);
    add(towerRing(5.75, 1.3, 5.15), tc, cx, 9.52, 0, d0 + 0.4);
    add(towerRing(5.2, 0.06), tc, cx, 10.2, 0, d0 + 0.4);
    add(towerRing(5.9, 0.14, 5.1), tc, cx, 10.82, 0, d0 + 0.46);
    for (let i = 0; i < 16; i++) {
      const a = i * stepAngle;
      add(new THREE.BoxGeometry(0.13, 1, 0.12), 0x1e1e1e, cx + 5.39 * Math.cos(a) * cosHalf, 6.9, 5.39 * Math.sin(a) * cosHalf, d0 + 0.08, Math.PI / 2 - a);
      if (!isMobile && i % 2 === 0) add(nicheWindow(0.38, 0.6, 0.1), 0x1e1e1e, cx + 5.75 * Math.cos(a) * cosHalf, 9.85, 5.75 * Math.sin(a) * cosHalf, d0 + 0.4, Math.PI / 2 - a);
      if (!isMobile && i % 2 === 1) add(new THREE.BoxGeometry(0.1, 0.7, 0.1), 0x1e1e1e, cx + 5.39 * Math.cos(a) * cosHalf, 3.6, 5.39 * Math.sin(a) * cosHalf, d0 + 0.08, Math.PI / 2 - a);
    }
  });

  add(new THREE.BoxGeometry(12, 0.98, 5), palette.gate, 0, 0.49, 1, 0.2);
  add(archWall(11, 8.4, 3.2, 6.3, 4.4), palette.gate, 0, 0.98, 1.15, 0.24);
  add(archWall(4.6, 7.2, 2.5, 5.6, 0.3), palette.gate, 0, 0.98, 3.45, 0.28);
  add(new THREE.BoxGeometry(3.2, 6.3, 0.2), 0x3a2a1c, 0, 4.13, -0.4, 0.24);
  add(new THREE.BoxGeometry(11.4, 0.2, 4.7), palette.trim, 0, 9.4, 1.15, 0.34);
  for (let i = -4; i <= 4; i++) add(nicheWindow(0.36, 0.5, 0.1), 0x1e1e1e, 0.62 * i, 8.55, 3.38, 0.28);

  [[5.4, 1.6], [4.8, 1], [4.2, 0.45]].forEach(([w, zOff], i) => {
    const d = 1.9 - zOff + 0.2;
    add(new THREE.BoxGeometry(w, 0.33, d), palette.step, 0, 0.16 + 0.33 * i, 3.35 + d / 2, 0);
  });

  add(new THREE.BoxGeometry(7.2, 2.9, 2.8), palette.drum, 0, 10.95, -0.3, 0.5);
  for (let i = -2; i <= 2; i++) add(nicheWindow(0.72, 1.9, 0.12), 0x1e1e1e, 1.2 * i, 9.9, 1.12, 0.5);
  add(new THREE.BoxGeometry(7.4, 0.18, 3), palette.trim, 0, 9.62, -0.2, 0.5);

  [-1, 1].forEach((side) => {
    add(new THREE.BoxGeometry(2.5, 3.1, 4.2), palette.drum, 4.85 * side, 11.05, 0.1, 0.56);
    add(nicheWindow(0.7, 1.4, 0.1), 0x1e1e1e, 4.85 * side, 10.4, 2.22, 0.56);
    const rs = new THREE.Shape();
    rs.moveTo(-1.45, 0); rs.lineTo(1.45, 0); rs.lineTo(0, 1.15); rs.closePath();
    const rg = new THREE.ExtrudeGeometry(rs, { depth: 4.7, bevelEnabled: false });
    rg.translate(0, 0, -2.35);
    add(rg, palette.roof, 4.85 * side, 12.6, 0.1, 0.78);
  });

  const roofGeo = new THREE.BufferGeometry();
  const rv = [[-3.8, 0, -1.7], [3.8, 0, -1.7], [3.8, 0, 1.7], [-3.8, 0, 1.7], [-2.3, 1.25, -0.25], [2.3, 1.25, -0.25], [2.3, 1.25, 0.25], [-2.3, 1.25, 0.25]];
  const rf = [];
  [[3, 2, 6], [3, 6, 7], [1, 0, 4], [1, 4, 5], [2, 1, 5], [2, 5, 6], [0, 3, 7], [0, 7, 4], [4, 7, 6], [4, 6, 5], [0, 1, 2], [0, 2, 3]]
    .forEach((tri) => tri.forEach((idx) => rf.push(...rv[idx])));
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(rf, 3));
  roofGeo.computeVertexNormals();
  add(roofGeo, palette.roof, 0, 12.4, -0.3, 0.72);
  add(new THREE.BoxGeometry(12.6, 0.14, 4.6), palette.roof, 0, 12.46, 0.1, 0.7);

  pieces.forEach(({ geometry, color, depth }) => {
    let grp = depthGroups.get(depth);
    if (!grp) {
      grp = new THREE.Group();
      grp.userData.depth = depth;
      depthGroups.set(depth, grp);
      root.add(grp);
      layers.push(grp);
    }
    let mat = matCache.get(color);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.78, metalness: 0 });
      matCache.set(color, mat);
    }
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grp.add(mesh);
    if (color !== 0x1e1e1e && color !== 0x3a2a1c) {
      const lum = ((color >> 16) & 255) / 255 * 0.2126 + ((color >> 8) & 255) / 255 * 0.7152 + (color & 255) / 255 * 0.0722;
      const edgeColor = lum > 0.7 ? 0x8a8a8a : 0xf0f0f0;
      let em = edgeMatCache.get(edgeColor);
      if (!em) { em = new THREE.LineBasicMaterial({ color: edgeColor }); edgeMatCache.set(edgeColor, em); }
      grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 20), em));
    }
  });

  const makeCloud = (scale, solid) => {
    const g = new THREE.Group();
    [[0, 0, 0, 1.1], [1.15, -0.25, 0.1, 0.8], [-1.1, -0.3, 0, 0.78], [0.5, 0.5, -0.1, 0.82], [-0.5, 0.42, 0.25, 0.7]].forEach(([x, y, z, r]) => {
      const geo = new THREE.IcosahedronGeometry(r, 1);
      geo.translate(x, y, z);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x4285f4, flatShading: true, roughness: 0.6, transparent: !solid, opacity: solid ? 1 : 0.5 }));
      m.castShadow = solid;
      g.add(m, new THREE.LineSegments(new THREE.EdgesGeometry(geo, 15), new THREE.LineBasicMaterial({ color: 0xf0f0f0, transparent: !solid, opacity: solid ? 1 : 0.45 })));
    });
    g.scale.setScalar(scale);
    return g;
  };

  const heroCloud = makeCloud(1.15, true);
  root.add(heroCloud);

  const bgClouds = [
    [-74, 19, -32, 2.2, 0.2], [-40, 24, -46, 2.6, 0.16], [-12, 15, -24, 1.8, 0.25],
    [6, 22, -34, 2.4, 0.18], [34, 19, -40, 2.1, 0.14], [66, 23, -50, 2.8, 0.12],
  ].map(([x, y, z, s, spd]) => {
    const c = makeCloud(s, false);
    c.position.set(x, y, z);
    c.userData.speed = spd;
    root.add(c);
    return c;
  });

  // Low-poly trees & courtyard bushes matching the Wada edge-line style
  const treeMatTrunk = new THREE.MeshStandardMaterial({ color: 0x5c4033, flatShading: true, roughness: 0.9 });
  const treeMatLeaf = new THREE.MeshStandardMaterial({ color: 0x34a853, flatShading: true, roughness: 0.75 });
  const treeMatLeafAlt = new THREE.MeshStandardMaterial({ color: 0x2d8f47, flatShading: true, roughness: 0.78 });
  const leafEdgeMat = new THREE.LineBasicMaterial({ color: 0xf0f0f0, transparent: true, opacity: 0.75 });
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x2b4566, flatShading: true, roughness: 0.92 });
  const hillEdgeMat = new THREE.LineBasicMaterial({ color: 0x4285f4, transparent: true, opacity: 0.45 });
  const birdMat = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, flatShading: true, roughness: 0.5, side: THREE.DoubleSide });

  const trees = [];
  const makeTree = (x, z, scale, alt) => {
    const g = new THREE.Group();
    const trunkGeo = new THREE.CylinderGeometry(0.28 * scale, 0.45 * scale, 3.2 * scale, 6);
    trunkGeo.translate(0, 1.6 * scale, 0);
    const trunk = new THREE.Mesh(trunkGeo, treeMatTrunk);
    trunk.castShadow = true;
    g.add(trunk);

    const canopy = new THREE.Group();
    [[0, 4.1, 0, 2.1], [-1.1, 3.4, 0.5, 1.4], [1.15, 3.5, -0.3, 1.5], [0.2, 5.4, 0.1, 1.3]].forEach(([cx, cy, cz, cr]) => {
      const geo = new THREE.IcosahedronGeometry(cr * scale, 0);
      geo.translate(cx * scale, cy * scale, cz * scale);
      const m = new THREE.Mesh(geo, alt ? treeMatLeafAlt : treeMatLeaf);
      m.castShadow = true;
      m.receiveShadow = true;
      canopy.add(m, new THREE.LineSegments(new THREE.EdgesGeometry(geo, 15), leafEdgeMat));
    });
    g.add(canopy);
    g.position.set(x, Math.max(0, terrainHeight(x, z)), z);
    g.userData.phase = x * 0.37 + z * 0.21;
    root.add(g);
    trees.push(canopy);
  };

  [
    [-48, -2, 1.3, false], [-42, 3, 1.05, true],
    [-21, 3, 0.9, false], [-16, -3, 1.1, true], [19, -2, 1.05, true],
    [25, 3, 0.85, false], [32, -6, 1.2, true],
  ].forEach(([x, z, s, alt]) => makeTree(x, z, s, alt));

  // Low-poly bushes around the grounds
  [
    [-41, 3, 1.1], [-32, 4, 0.85], [-24, 5, 1.0], [-18, 4, 0.75], [17, 4, 0.8], [22, 5, 0.95],
  ].forEach(([x, z, s]) => {
    const geo = new THREE.IcosahedronGeometry(0.95 * s, 0);
    geo.scale(1.3, 0.8, 1.1);
    geo.translate(x, Math.max(0, terrainHeight(x, z)) + 0.55 * s, z);
    const m = new THREE.Mesh(geo, treeMatLeaf);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m, new THREE.LineSegments(new THREE.EdgesGeometry(geo, 15), leafEdgeMat));
  });

  // Low-poly rocks/boulders scattered on the terrain
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, flatShading: true, roughness: 0.9 });
  const rockEdgeMat = new THREE.LineBasicMaterial({ color: 0x8a8a8a, transparent: true, opacity: 0.7 });
  [
    [-50, 5, 1.1], [-39, -1, 0.8], [-26, 6, 1.2], [-14, 7, 0.75], [16, 6, 0.9], [28, 2, 1.15],
  ].forEach(([x, z, s]) => {
    const geo = new THREE.DodecahedronGeometry(0.85 * s, 0);
    geo.scale(1.3, 0.7, 1.0);
    geo.translate(x, Math.max(0, terrainHeight(x, z)) + 0.35 * s, z);
    const m = new THREE.Mesh(geo, rockMat);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m, new THREE.LineSegments(new THREE.EdgesGeometry(geo, 15), rockEdgeMat));
  });

  // Low-poly faceted Sahyadri mountain range: subdivided + jittered triangles with crisp facet edge lines matching the terrain
  const mtnEarthy = new THREE.MeshStandardMaterial({ color: 0x4b423a, flatShading: true, roughness: 0.92 });
  const mtnRidge = new THREE.MeshStandardMaterial({ color: 0x334863, flatShading: true, roughness: 0.9 });
  const mtnEdge = new THREE.LineBasicMaterial({ color: 0xf0f0f0, transparent: true, opacity: 0.18 });
  [
    [-56, -20, 21, 16, true],
    [-38, -22, 18, 12, false],
    [-16, -36, 22, 13, true],
    [12, -40, 22, 12, true],
    [36, -38, 20, 11, false],
  ].forEach(([x, z, r, h, blue]) => {
    const raw = new THREE.ConeGeometry(r, h, 8, 4, true);
    const mp = raw.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      const vy = mp.getY(i);
      if (vy < h / 2 - 0.1 && vy > -h / 2 + 0.1) {
        const vx = mp.getX(i), vz = mp.getZ(i);
        const j = Math.sin(vx * 0.7 + vy * 1.1 + x) * 1.4;
        mp.setX(i, vx + j * 0.6);
        mp.setZ(i, vz + Math.cos(vz * 0.8 + vy) * 1.1);
      }
    }
    const geo = raw.toNonIndexed();
    geo.computeVertexNormals();
    geo.rotateY(x * 0.13);
    geo.translate(x, h / 2 - 0.8, z);
    const m = new THREE.Mesh(geo, blue ? mtnRidge : mtnEarthy);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m, new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), mtnEdge));
  });

  // Low-poly 3D birds (faceted body + articulated flapping wings) flying in flocks across the sky
  const birds = [];
  const birdBodyGeo = new THREE.ConeGeometry(0.18, 0.9, 4);
  birdBodyGeo.rotateZ(-Math.PI / 2);
  const birdWingGeo = new THREE.BufferGeometry();
  birdWingGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0.2, 0, 0.05, -0.25, 0, 0.05, 0.0, 0.04, 1.05,
    0.2, 0, 0.05, 0.0, 0.04, 1.05, -0.1, 0, 0.45,
  ], 3));
  birdWingGeo.computeVertexNormals();
  const birdAccentMat = new THREE.MeshStandardMaterial({ color: 0xf9ab00, flatShading: true, roughness: 0.45, side: THREE.DoubleSide });
  const birdEdgeMat = new THREE.LineBasicMaterial({ color: 0x1e1e1e, transparent: true, opacity: 0.65 });
  const wingEdge = new THREE.EdgesGeometry(birdWingGeo, 10);

  [
    [-82, 11.5, -2, 1.35, 3.2, 0.0, false],
    [-86, 12.2, -4, 1.15, 3.2, 0.8, true],
    [-89, 10.9, 0, 1.2, 3.2, 1.6, false],
    [-55, 13.0, -5, 1.45, 2.6, 2.2, false],
    [-59, 13.7, -7, 1.2, 2.6, 3.0, true],
    [-32, 10.2, 2, 1.3, 3.5, 0.7, false],
    [-12, 12.6, -3, 1.4, 2.8, 1.8, true],
    [14, 11.4, 1, 1.35, 3.0, 2.7, false],
  ].forEach(([x, y, z, s, spd, phase, accent]) => {
    const b = new THREE.Group();
    const mat = accent ? birdAccentMat : birdMat;
    const body = new THREE.Mesh(birdBodyGeo, mat);
    const leftW = new THREE.Mesh(birdWingGeo, mat);
    const rightW = new THREE.Mesh(birdWingGeo, mat);
    leftW.add(new THREE.LineSegments(wingEdge, birdEdgeMat));
    rightW.add(new THREE.LineSegments(wingEdge, birdEdgeMat));
    rightW.scale.z = -1;
    b.add(body, leftW, rightW);
    b.position.set(x, y, z);
    b.scale.setScalar(s);
    b.userData = { speed: spd, phase, leftW, rightW, baseY: y };
    root.add(b);
    birds.push(b);
  });

  const state = {
    view: opts.view || 'low',
    t0: performance.now(),
    last: performance.now(),
    mx: 0, my: 0, tx: 0, ty: 0,
    rot: 0, vel: 0, dragging: false, lastDrag: 0, lastX: 0,
    visible: true, width: 0, height: 0, ready: false, raf: 0,
  };
  let lastMove = 0, frameCount = 0;

  const onMove = (e) => {
    lastMove = performance.now();
    state.mx = (e.clientX / window.innerWidth) * 2 - 1;
    state.my = (e.clientY / window.innerHeight) * 2 - 1;
    if (state.dragging) {
      const dx = e.clientX - state.lastX;
      state.lastX = e.clientX;
      state.vel = 0.006 * dx;
      state.rot += state.vel;
    }
  };
  const onDown = (e) => { if (!reducedMotion) { state.dragging = true; state.lastX = e.clientX; state.vel = 0; canvas.style.cursor = 'grabbing'; } };
  const onUp = () => { if (state.dragging) { state.dragging = false; state.lastDrag = performance.now(); canvas.style.cursor = 'grab'; } };

  const interactive = opts.interactive === true;
  if (interactive) {
    window.addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  } else {
    canvas.style.cursor = 'default';
  }

  const targetVec = new THREE.Vector3();
  const dirVec = new THREE.Vector3();
  const baseCamPos = new THREE.Vector3();
  const curTarget = new THREE.Vector3();
  const curCamPos = new THREE.Vector3();
  let curFov = 34, goalFov = 34;
  let curAspect = 1, goalAspect = 1;
  let curOff = [1, 1, 0, 0, 1, 1], goalOff = [1, 1, 0, 0, 1, 1];
  let hasCam = false;

  const resize = () => {
    const v = WADA_VIEWS[state.view] ?? WADA_VIEWS.low;
    targetVec.fromArray(v.target);
    dirVec.fromArray(v.dir).normalize();
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    state.width = w; state.height = h;
    renderer.setPixelRatio(Math.max(1, Math.min(maxDpr, Math.sqrt(26e5 / (w * h)))));
    renderer.setSize(w, h, false);
    const box = opts.focus ? boxWithin(opts.focus, container) : { x: 0, y: 0, width: w, height: h };
    const bw = Math.max(1, box.width), bh = Math.max(1, box.height);
    const tan = Math.tan((34 * Math.PI) / 360);
    const dist = Math.max(v.width / ((bw / bh) * tan), v.height / tan);
    baseCamPos.copy(targetVec).addScaledVector(dirVec, dist);
    const cx = box.x + bw / 2, cy = box.y + bh / 2;
    const fw = 2 * Math.max(cx, w - cx), fh = 2 * Math.max(cy, h - cy);
    goalFov = Math.min(170, 2 * Math.atan((fh / bh) * tan) * (180 / Math.PI));
    goalAspect = fw / fh;
    goalOff = [fw, fh, fw / 2 - cx, fh / 2 - cy, w, h];
    if (!hasCam || reducedMotion) {
      curTarget.copy(targetVec);
      curCamPos.copy(baseCamPos);
      curFov = goalFov;
      curAspect = goalAspect;
      curOff = [...goalOff];
      hasCam = true;
    }
    camera.fov = curFov;
    camera.aspect = curAspect;
    camera.setViewOffset(curOff[0], curOff[1], curOff[2], curOff[3], curOff[4], curOff[5]);
    camera.far = dist + 200;
    camera.updateProjectionMatrix();
    camera.position.copy(curCamPos);
    camera.lookAt(curTarget);
    scene.fog = new THREE.Fog(0x1e1e1e, dist + 55, dist + 165);
    if (reducedMotion || !state.raf) render(performance.now());
  };

  function render(now) {
    if (opts.isHeld?.()) state.t0 = now;
    const elapsed = (now - state.t0) / 1000;
    const dt = Math.min(0.05, (now - state.last) / 1000);
    state.last = now;
    const dropIn = opts.dropIn === true;
    layers.forEach((grp) => {
      const p = !dropIn || reducedMotion ? 1 : clamp01((elapsed - 0.2 - 1.4 * grp.userData.depth) / 0.85);
      grp.visible = p > 0;
      grp.position.y = (1 - easeBack(p)) * 18;
    });
    const cp = !dropIn || reducedMotion ? 1 : clamp01((elapsed - 1.6) / 0.9);
    heroCloud.position.set(0.3 + 0.35 * Math.sin(0.5 * elapsed), 15.6 + (1 - easeBack(cp)) * 10 + 0.3 * Math.sin(1.1 * elapsed), 0.4);
    heroCloud.scale.setScalar(1.15 * Math.max(0.001, cp));
    heroCloud.rotation.y = reducedMotion ? 0.3 : 0.4 * Math.sin(0.3 * elapsed);

    if (!reducedMotion) {
      state.tx += (state.mx - state.tx) * 0.05;
      state.ty += (state.my - state.ty) * 0.05;
      if (!state.dragging) {
        state.rot += state.vel;
        state.vel *= 0.93;
        if (now - state.lastDrag > 1600) {
          const snap = Math.round(state.rot / (2 * Math.PI)) * Math.PI * 2;
          state.rot += (snap - state.rot) * 0.02;
        }
      }
      // Smoothly glide camera position, target, and view-offset framing between views (e.g. Countdown high -> Walk-on low)
      const camLerp = 1 - Math.exp(-dt * 4.8);
      if (hasCam) {
        curTarget.lerp(targetVec, camLerp);
        curCamPos.lerp(baseCamPos, camLerp);
        const fovDiff = Math.abs(curFov - goalFov);
        const offDiff = Math.abs(curOff[2] - goalOff[2]) + Math.abs(curOff[3] - goalOff[3]) + Math.abs(curOff[0] - goalOff[0]);
        if (fovDiff > 0.01 || offDiff > 0.25) {
          curFov += (goalFov - curFov) * camLerp;
          curAspect += (goalAspect - curAspect) * camLerp;
          for (let i = 0; i < 4; i++) curOff[i] += (goalOff[i] - curOff[i]) * camLerp;
          curOff[4] = goalOff[4]; curOff[5] = goalOff[5];
          camera.fov = curFov;
          camera.aspect = curAspect;
          camera.setViewOffset(curOff[0], curOff[1], curOff[2], curOff[3], curOff[4], curOff[5]);
          camera.updateProjectionMatrix();
        }
      }
      // Gentle camera-based parallax pan & vertical float instead of rotating root around Wada
      // (rotating root at x=0 swings the far-left terrain by a ~100-unit lever arm)
      const intro = 1 - Math.pow(1 - clamp01(elapsed / 1.25), 3);
      const panX = (1 - intro) * -2.6 + 1.15 * Math.sin(0.28 * elapsed);
      const panY = 0.22 * Math.sin(0.22 * elapsed);
      camera.position.set(curCamPos.x + panX, curCamPos.y + panY, curCamPos.z);
      camera.lookAt(curTarget.x + panX * 0.45, curTarget.y, curTarget.z);
      root.rotation.y = state.rot + (interactive ? 0.2 * state.tx : 0);
      root.rotation.x = interactive ? 0.0018 * state.ty : 0;
      bgClouds.forEach((c, idx) => {
        c.position.x += c.userData.speed * dt;
        c.position.y += 0.012 * Math.sin(elapsed * 0.9 + idx);
        if (c.position.x > 55) c.position.x = -125;
      });
      trees.forEach((c, idx) => {
        c.rotation.z = 0.04 * Math.sin(elapsed * 1.4 + idx);
        c.rotation.x = 0.025 * Math.cos(elapsed * 1.1 + idx * 0.7);
      });
      birds.forEach((b) => {
        const { speed, phase, leftW, rightW, baseY } = b.userData;
        b.position.x += speed * dt;
        if (b.position.x > 48) b.position.x = -112;
        b.position.y = baseY + 0.45 * Math.sin(elapsed * 2.2 + phase);
        const flap = 0.55 * Math.sin(elapsed * 8.5 + phase);
        leftW.rotation.x = flap;
        rightW.rotation.x = -flap;
      });
    }
    renderer.render(scene, camera);
    if (!state.ready) { state.ready = true; opts.onReady?.(); }
  }

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  if (opts.focus) ro.observe(opts.focus);
  resize();

  const io = new IntersectionObserver((entries) => { state.visible = entries[0].isIntersecting; });
  io.observe(container);

  if (!reducedMotion) {
    const loop = (t) => {
      state.raf = requestAnimationFrame(loop);
      if (state.visible) {
        render(t);
      }
    };
    state.raf = requestAnimationFrame(loop);
  }

  return {
    setView(v) { state.view = v; resize(); },
    triggerSweep() { state.t0 = performance.now(); },
    dispose() {
      cancelAnimationFrame(state.raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerdown', onDown);
      ro.disconnect();
      io.disconnect();
      scene.traverse((obj) => {
        obj.geometry?.dispose?.();
        const m = obj.material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
