// Dedicated transparent 3D low-poly Blue Cloud layer positioned above the Wada scene
// and below the centered branding, matching the exact Wada 3D cloud geometry.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

type CloudSpot = { xPct: number; yPct: number; scale: number; drift: number; bobAmp: number; bobFreq: number; phase: number };

function generateClouds(count = 8): CloudSpot[] {
  const spots: CloudSpot[] = [];
  for (let i = 0; i < count; i++) {
    let xPct = Math.random();
    let yPct = 0.1 + Math.random() * 0.56;
    // Keep clear of the centered logo band when in the middle horizontally
    for (let tries = 0; tries < 12; tries++) {
      if (!(xPct > 0.2 && xPct < 0.8 && yPct > 0.32 && yPct < 0.64)) break;
      xPct = Math.random();
      yPct = 0.1 + Math.random() * 0.56;
    }
    spots.push({
      xPct,
      yPct,
      scale: 0.72 + Math.random() * 0.95,
      drift: (0.28 + Math.random() * 0.55) * (Math.random() > 0.2 ? 1 : -1),
      bobAmp: 0.18 + Math.random() * 0.25,
      bobFreq: 0.45 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return spots;
}

function makeWadaCloud(scale: number) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x4285f4, flatShading: true, roughness: 0.58, transparent: true, opacity: 0.88 });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xf0f0f0, transparent: true, opacity: 0.85 });
  [
    [0, 0, 0, 1.1],
    [1.15, -0.25, 0.1, 0.8],
    [-1.1, -0.3, 0, 0.78],
    [0.5, 0.5, -0.1, 0.82],
    [-0.5, 0.42, 0.25, 0.7],
  ].forEach(([x, y, z, r]) => {
    const geo = new THREE.IcosahedronGeometry(r, 1);
    geo.translate(x, y, z);
    g.add(new THREE.Mesh(geo, mat), new THREE.LineSegments(new THREE.EdgesGeometry(geo, 15), edgeMat));
  });
  g.scale.setScalar(scale);
  return g;
}

export function CloudLayer3D() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let renderer: any;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    el.replaceChildren(canvas);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x202020, 1.3));
    const dir = new THREE.DirectionalLight(0xffffff, 2.0);
    dir.position.set(-10, 16, 20);
    scene.add(dir);

    const camera = new THREE.OrthographicCamera(-10, 10, 5, -5, 0.1, 100);
    camera.position.set(0, 0, 20);
    camera.lookAt(0, 0, 0);

    const clouds = generateClouds(8).map((s) => {
      const c = makeWadaCloud(s.scale);
      c.userData = { ...s, offsetX: 0 };
      scene.add(c);
      return c;
    });

    let viewW = 20, viewH = 10;
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      viewH = 14;
      viewW = viewH * (w / h);
      camera.left = -viewW / 2;
      camera.right = viewW / 2;
      camera.top = viewH / 2;
      camera.bottom = -viewH / 2;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    let last = t0;
    let raf = 0;

    const render = (now: number) => {
      const t = (now - t0) / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const margin = 4;
      clouds.forEach((c) => {
        const d = c.userData as CloudSpot & { offsetX: number };
        if (!reduced) d.offsetX += d.drift * dt;
        let x = (d.xPct - 0.5) * viewW + d.offsetX;
        const limit = viewW / 2 + margin;
        if (x > limit) d.offsetX -= limit * 2;
        if (x < -limit) d.offsetX += limit * 2;
        x = (d.xPct - 0.5) * viewW + d.offsetX;
        const baseY = (0.5 - d.yPct) * viewH;
        c.position.set(
          x,
          baseY + (reduced ? 0 : Math.sin(t * d.bobFreq + d.phase) * d.bobAmp),
          0,
        );
        c.rotation.y = reduced ? 0.2 : 0.28 * Math.sin(t * 0.35 + d.phase);
        c.rotation.x = reduced ? 0.05 : 0.1 * Math.cos(t * 0.28 + d.phase);
      });
      renderer.render(scene, camera);
    };

    if (reduced) {
      render(performance.now());
    } else {
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        render(now);
      };
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((obj: { geometry?: { dispose?: () => void }; material?: unknown }) => {
        obj.geometry?.dispose?.();
        const m = obj.material as { dispose?: () => void } | { dispose?: () => void }[] | undefined;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose?.());
      });
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  return <div ref={hostRef} className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 2 }} />;
}
