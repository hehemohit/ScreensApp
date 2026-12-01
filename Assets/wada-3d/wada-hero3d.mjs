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
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }

  const maxDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
  if (!isMobile) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const canvas = renderer.domElement;
  canvas.style.cssText = `position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;outline:none;cursor:${reducedMotion ? 'default' : 'grab'};`;
  container.replaceChildren(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1e1e1e);
  scene.fog = new THREE.Fog(0x1e1e1e, 60, 120);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 300);
  const root = new THREE.Group();
  scene.add(root);

  const grid = new THREE.GridHelper(240, 120, 0x3a3a3a, 0x2a2a2a);
  grid.material.transparent = true;
  grid.material.opacity = 0.55;
  root.add(grid);

  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x202020, 1.15));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.3);
  keyLight.position.set(-14, 20, 20);
  if (renderer.shadowMap.enabled) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    const sc = keyLight.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -12; sc.near = 1; sc.far = 90;
    keyLight.shadow.bias = -6e-4;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const warmLight = new THREE.DirectionalLight(0xffd08a, 1.2);
  warmLight.position.set(16, 8, -18);
  scene.add(warmLight);

  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.ShadowMaterial({ opacity: 0.5 }));
  shadowPlane.rotation.x = -Math.PI / 2;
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

  window.addEventListener('pointermove', onMove, { passive: true });
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  const targetVec = new THREE.Vector3();
  const dirVec = new THREE.Vector3();

  const resize = () => {
    const v = WADA_VIEWS[state.view] ?? WADA_VIEWS.low;
    targetVec.fromArray(v.target);
    dirVec.fromArray(v.dir).normalize();
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    state.width = w; state.height = h;
    renderer.setPixelRatio(Math.max(1, Math.min(maxDpr, Math.sqrt(45e5 / (w * h)))));
    renderer.setSize(w, h, false);
    const box = opts.focus ? boxWithin(opts.focus, container) : { x: 0, y: 0, width: w, height: h };
    const bw = Math.max(1, box.width), bh = Math.max(1, box.height);
    const tan = Math.tan((34 * Math.PI) / 360);
    const dist = Math.max(v.width / ((bw / bh) * tan), v.height / tan);
    camera.position.copy(targetVec).addScaledVector(dirVec, dist);
    camera.lookAt(targetVec);
    const cx = box.x + bw / 2, cy = box.y + bh / 2;
    const fw = 2 * Math.max(cx, w - cx), fh = 2 * Math.max(cy, h - cy);
    camera.fov = Math.min(170, 2 * Math.atan((fh / bh) * tan) * (180 / Math.PI));
    camera.aspect = fw / fh;
    camera.setViewOffset(fw, fh, fw / 2 - cx, fh / 2 - cy, w, h);
    camera.far = dist + 140;
    camera.updateProjectionMatrix();
    scene.fog = new THREE.Fog(0x1e1e1e, dist + 14, dist + 80);
    if (reducedMotion || !state.raf) render(performance.now());
  };

  function render(now) {
    if (opts.isHeld?.()) state.t0 = now;
    const elapsed = (now - state.t0) / 1000;
    const dt = Math.min(0.05, (now - state.last) / 1000);
    state.last = now;
    layers.forEach((grp) => {
      const p = reducedMotion ? 1 : clamp01((elapsed - 0.2 - 1.4 * grp.userData.depth) / 0.85);
      grp.visible = p > 0;
      grp.position.y = (1 - easeBack(p)) * 18;
    });
    const cp = reducedMotion ? 1 : clamp01((elapsed - 1.6) / 0.9);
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
      root.rotation.y = state.rot + 0.2 * state.tx + 0.04 * Math.sin(0.25 * elapsed);
      root.rotation.x = 0.0018 * state.ty;
      bgClouds.forEach((c) => {
        c.position.x += c.userData.speed * dt;
        if (c.position.x > 110) c.position.x = -110;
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
      if (state.visible && (t - state.t0 < 5000 || state.dragging || Math.abs(state.vel) > 1e-4 || t - state.lastDrag < 3000 || t - lastMove < 1500 || frameCount++ % 2 === 0)) {
        render(t);
      }
    };
    state.raf = requestAnimationFrame(loop);
  }

  return {
    setView(v) { state.view = v; resize(); },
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
