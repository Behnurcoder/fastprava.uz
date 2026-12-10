// Real 3D iPhone Pro Max style device for the home page hero, built with
// React Three Fiber. One physical model: a bevelled titanium body, a front
// display that carries the FastPrava app as a texture, and a back with matte
// glass, a raised camera plateau and three protruding lenses.
//
// Units: 1 = 10 mm (body 77.6 x 163.4 x 8.75 mm).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { paintScreen, type ScreenLanguage } from './screenTexture';

const W = 7.76;
const H = 16.34;
const D = 0.875;
const R = 1.22; // corner radius of the outline
const BEVEL = 0.3; // rounded front/back edges of the frame
const GLASS_INSET = 0.28;
const BEZEL = 0.14;
const SCREEN_W = W - 2 * (GLASS_INSET + BEZEL);
const SCREEN_H = H - 2 * (GLASS_INSET + BEZEL);
const PLATEAU_H = 4.6;

// Optional logo for the rear glass. Put a logo file you are licensed to use
// at this path: an SVG is turned into real 3D relief (polished metal), a PNG
// is used as a metal mask. Without the file the glass stays clean.
const BACK_LOGO_URL = '/device/back-logo.svg';
const LOGO_HEIGHT = 1.75; // ~17.5 mm, centred in the glass below the plateau
const LOGO_Y = -2.3;

function roundedRect(w: number, h: number, rTop: number, rBottom = rTop): THREE.Shape {
  const x = -w / 2;
  const y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + rBottom, y);
  s.lineTo(x + w - rBottom, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rBottom);
  s.lineTo(x + w, y + h - rTop);
  s.quadraticCurveTo(x + w, y + h, x + w - rTop, y + h);
  s.lineTo(x + rTop, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rTop);
  s.lineTo(x, y + rBottom);
  s.quadraticCurveTo(x, y, x + rBottom, y);
  return s;
}

/** Flat rounded rectangle with UVs spanning 0..1 over its bounds. */
function roundedPlane(w: number, h: number, r: number): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(roundedRect(w, h, r), 48);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  }
  uv.needsUpdate = true;
  return geo;
}

type LogoAsset =
  | { kind: 'relief'; geometry: THREE.ExtrudeGeometry }
  | { kind: 'mask'; texture: THREE.Texture; aspect: number };

/** Load the optional rear logo. SVG -> extruded relief, other image -> mask. */
async function loadBackLogo(): Promise<LogoAsset | null> {
  try {
    const res = await fetch(BACK_LOGO_URL, { cache: 'force-cache' });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.startsWith('image/')) return null;

    if (type.includes('svg')) {
      const { SVGLoader } = await import('three/examples/jsm/loaders/SVGLoader.js');
      const data = new SVGLoader().parse(await res.text());
      const shapes = data.paths.flatMap((path) => path.toShapes());
      if (!shapes.length) return null;
      const geometry = new THREE.ExtrudeGeometry(shapes, {
        depth: 1, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.35, bevelSegments: 4, curveSegments: 48,
      });
      // SVG y points down: flip, then centre and scale to the target height
      geometry.scale(1, -1, 1);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      geometry.translate(-center.x, -center.y, -box.min.z);
      const k = LOGO_HEIGHT / size.y;
      geometry.scale(k, k, 0.012 / size.z);
      geometry.computeVertexNormals();
      return { kind: 'relief', geometry };
    }

    const url = URL.createObjectURL(await res.blob());
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('logo'));
      img.src = url;
    });
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    return { kind: 'mask', texture: new THREE.CanvasTexture(c), aspect: img.width / img.height };
  } catch {
    return null;
  }
}

function BackLogo({ m }: { m: Materials }) {
  const [asset, setAsset] = useState<LogoAsset | null>(null);
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => {
    let alive = true;
    loadBackLogo().then((a) => {
      if (alive) { setAsset(a); invalidate(); }
    });
    return () => { alive = false; };
  }, [invalidate]);
  useEffect(() => () => {
    if (asset?.kind === 'relief') asset.geometry.dispose();
    if (asset?.kind === 'mask') asset.texture.dispose();
  }, [asset]);
  const maskMaterial = useMemo(
    () => (asset?.kind === 'mask'
      ? new THREE.MeshPhysicalMaterial({ color: '#b4b4bc', metalness: 1, roughness: 0.16, alphaMap: asset.texture, transparent: true })
      : null),
    [asset],
  );
  useEffect(() => () => maskMaterial?.dispose(), [maskMaterial]);

  if (!asset) return null;
  if (asset.kind === 'relief') {
    return <mesh geometry={asset.geometry} material={m.logoMetal} position={[0, LOGO_Y, 0.004]} />;
  }
  return (
    <mesh material={maskMaterial!} position={[0, LOGO_Y, 0.006]}>
      <planeGeometry args={[LOGO_HEIGHT * asset.aspect, LOGO_HEIGHT]} />
    </mesh>
  );
}

function useMaterials() {
  return useMemo(() => {
    const titanium = new THREE.MeshPhysicalMaterial({
      color: '#6a6a72', metalness: 1, roughness: 0.34, clearcoat: 0.25, clearcoatRoughness: 0.4,
    });
    const polished = new THREE.MeshPhysicalMaterial({ color: '#c4c4cc', metalness: 1, roughness: 0.2 });
    const blackGlass = new THREE.MeshPhysicalMaterial({
      color: '#050506', metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03,
    });
    const backGlass = new THREE.MeshPhysicalMaterial({
      color: '#2e2e33', metalness: 0.1, roughness: 0.48, clearcoat: 0.4, clearcoatRoughness: 0.5,
    });
    const plateau = new THREE.MeshPhysicalMaterial({ color: '#5c5c64', metalness: 0.85, roughness: 0.42, clearcoat: 0.2 });
    const lensGlass = new THREE.MeshPhysicalMaterial({
      color: '#07070c', metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02,
      iridescence: 0.6, iridescenceIOR: 1.6,
    });
    const lensHousing = new THREE.MeshStandardMaterial({ color: '#141417', metalness: 0.6, roughness: 0.35 });
    const coating = new THREE.MeshBasicMaterial({ color: '#2b2f7a', transparent: true, opacity: 0.55 });
    const flash = new THREE.MeshStandardMaterial({
      color: '#efe6c8', emissive: '#6b6040', emissiveIntensity: 0.5, roughness: 0.35,
    });
    const hole = new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.9 });
    const antenna = new THREE.MeshStandardMaterial({ color: '#25252a', roughness: 0.6 });
    const cameraControl = new THREE.MeshPhysicalMaterial({
      color: '#15171c', metalness: 0.3, roughness: 0.08, clearcoat: 1,
    });
    const logoMetal = new THREE.MeshPhysicalMaterial({
      color: '#c8c8d0', metalness: 1, roughness: 0.14, clearcoat: 0.6, clearcoatRoughness: 0.08,
    });
    return {
      logoMetal, titanium, polished, blackGlass, backGlass, plateau, lensGlass, lensHousing, coating, flash, hole,
      antenna, cameraControl,
    };
  }, []);
}

type Materials = ReturnType<typeof useMaterials>;

function Lens({ x, y, z, m }: { x: number; y: number; z: number; m: Materials }) {
  return (
    <group position={[x, y, z]} rotation={[Math.PI / 2, 0, 0]}>
      {/* polished metal ring standing out of the plateau */}
      <mesh material={m.polished} position={[0, 0.11, 0]}>
        <cylinderGeometry args={[0.9, 0.92, 0.22, 64]} />
      </mesh>
      <mesh material={m.lensHousing} position={[0, 0.222, 0]}>
        <cylinderGeometry args={[0.8, 0.8, 0.01, 64]} />
      </mesh>
      {/* coated glass with concentric elements */}
      <mesh material={m.lensGlass} position={[0, 0.23, 0]}>
        <cylinderGeometry args={[0.62, 0.62, 0.02, 64]} />
      </mesh>
      <mesh material={m.coating} position={[0, 0.242, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.36, 0.4, 64]} />
      </mesh>
      <mesh material={m.coating} position={[0, 0.242, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.16, 0.2, 48]} />
      </mesh>
    </group>
  );
}

function SideButton({ x, y, len, m }: { x: number; y: number; len: number; m: Materials }) {
  return (
    <RoundedBox args={[0.18, len, 0.36]} radius={0.07} smoothness={4} position={[x, y, 0]} material={m.polished} />
  );
}

function Phone({ language, reducedMotion }: { language: ScreenLanguage; reducedMotion: boolean }) {
  const m = useMaterials();
  const group = useRef<THREE.Group>(null);
  const { gl, invalidate } = useThree();
  const state = useRef({ dragging: false, lastX: 0, manual: 0, tiltX: 0, tiltY: 0, px: 0, py: 0 });

  const geo = useMemo(() => {
    const depth = D - 2 * BEVEL;
    const body = new THREE.ExtrudeGeometry(roundedRect(W - 2 * BEVEL, H - 2 * BEVEL, R - BEVEL), {
      depth, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 10, curveSegments: 40,
    });
    body.translate(0, 0, -depth / 2);
    const glassW = W - 2 * GLASS_INSET;
    const glassH = H - 2 * GLASS_INSET;
    const plateauGeo = new THREE.ExtrudeGeometry(roundedRect(glassW, PLATEAU_H, R - GLASS_INSET, 0.85), {
      depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 4, curveSegments: 32,
    });
    return {
      body,
      glass: roundedPlane(glassW, glassH, R - GLASS_INSET),
      screen: roundedPlane(SCREEN_W, SCREEN_H, R - GLASS_INSET - BEZEL),
      plateau: plateauGeo,
    };
  }, []);

  // display texture: the FastPrava app
  const screen = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 1792;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const material = new THREE.MeshStandardMaterial({
      color: '#000000', emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: 1,
      roughness: 0.12, metalness: 0, toneMapped: false,
    });
    return { canvas, texture, material };
  }, [gl]);

  useEffect(() => {
    let alive = true;
    paintScreen(screen.canvas, language, () => {
      if (!alive) return;
      screen.texture.needsUpdate = true;
      invalidate();
    });
    return () => { alive = false; };
  }, [language, screen, invalidate]);

  useEffect(() => () => {
    Object.values(geo).forEach((g) => g.dispose());
    Object.values(m).forEach((mat) => mat.dispose());
    screen.texture.dispose();
    screen.material.dispose();
  }, [geo, m, screen]);

  // pointer: drag to spin, mouse position tilts the phone
  useEffect(() => {
    const el = gl.domElement;
    const s = state.current;
    const down = (e: PointerEvent) => {
      s.dragging = true;
      s.lastX = e.clientX;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (s.dragging) {
        s.manual += (e.clientX - s.lastX) * 0.012;
        s.lastX = e.clientX;
        invalidate();
      }
    };
    const up = () => { s.dragging = false; };
    const look = (e: MouseEvent) => {
      s.px = (e.clientX / window.innerWidth) * 2 - 1;
      s.py = (e.clientY / window.innerHeight) * 2 - 1;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    if (!reducedMotion) window.addEventListener('mousemove', look, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      window.removeEventListener('mousemove', look);
    };
  }, [gl, invalidate, reducedMotion]);

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const s = state.current;
    if (reducedMotion) {
      g.rotation.set(0.04, -0.38 + s.manual, 0);
      return;
    }
    const t = clock.getElapsedTime();
    const TAU = Math.PI * 2;
    const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
    // front (5 s) -> turn past the side to the back (4 s) -> back (4 s)
    // -> turn on to the front (4 s) -> short pause
    const CYCLE = 18;
    const c = t % CYCLE;
    let a: number;
    if (c < 5) a = 0;
    else if (c < 9) a = Math.PI * ease((c - 5) / 4);
    else if (c < 13) a = Math.PI;
    else if (c < 17) a = Math.PI + Math.PI * ease((c - 13) / 4);
    else a = TAU;
    const sway = Math.sin(t * 0.55) * 0.16 - 0.12;

    if (!s.dragging) {
      // after a drag, ease the manual offset to the nearest full turn
      const target = Math.round(s.manual / TAU) * TAU;
      s.manual += (target - s.manual) * 0.025;
    }
    s.tiltX += (s.py * 0.12 - s.tiltX) * 0.05;
    s.tiltY += (s.px * 0.22 - s.tiltY) * 0.05;

    g.rotation.y = a + sway + s.tiltY + s.manual;
    g.rotation.x = 0.05 + s.tiltX + Math.sin(t * 0.7) * 0.025;
    g.position.y = Math.sin(t * 0.9) * 0.18;
  });

  const half = D / 2;
  const buttonX = W / 2 + 0.02;
  const ySpeaker = -H / 2 - 0.004;

  return (
    <group ref={group}>
      {/* titanium body */}
      <mesh geometry={geo.body} material={m.titanium} castShadow />

      {/* antenna lines */}
      {[-1, 1].map((sx) => [-1, 1].map((sy) => (
        <mesh key={`${sx}${sy}`} material={m.antenna} position={[sx * (W / 2 - 1.55), sy * (H / 2 + 0.001), 0]}>
          <boxGeometry args={[0.07, 0.01, D * 0.62]} />
        </mesh>
      )))}

      {/* side keys: Action, volume up/down (left); side button (right) */}
      <SideButton x={-buttonX} y={4.5} len={0.8} m={m} />
      <SideButton x={-buttonX} y={2.74} len={1.44} m={m} />
      <SideButton x={-buttonX} y={0.98} len={1.44} m={m} />
      <SideButton x={buttonX} y={1.78} len={2.3} m={m} />
      {/* Camera Control: sapphire crystal flush with a metal surround */}
      <RoundedBox args={[0.06, 1.34, 0.46]} radius={0.025} position={[W / 2 - 0.005, -2.93, 0]} material={m.polished} />
      <RoundedBox args={[0.07, 1.2, 0.36]} radius={0.03} position={[W / 2 + 0.0, -2.93, 0]} material={m.cameraControl} />

      {/* bottom edge: USB-C between speaker and microphone holes */}
      <RoundedBox args={[0.92, 0.04, 0.3]} radius={0.015} position={[0, -H / 2, 0]} material={m.hole} />
      {[-1, 1].map((side) => Array.from({ length: 6 }, (_, i) => (
        <mesh key={`${side}-${i}`} material={m.hole} position={[side * (1.05 + i * 0.2), ySpeaker, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.02, 12]} />
        </mesh>
      )))}

      {/* FRONT: black glass with the display */}
      <mesh geometry={geo.glass} material={m.blackGlass} position={[0, 0, half + 0.002]} />
      <mesh geometry={geo.screen} material={screen.material} position={[0, 0, half + 0.004]} />

      {/* BACK: everything in this group faces outwards from the rear */}
      <group position={[0, 0, -half]} rotation={[0, Math.PI, 0]}>
        <mesh geometry={geo.glass} material={m.backGlass} position={[0, 0, 0.002]} />
        <mesh
          geometry={geo.plateau}
          material={m.plateau}
          position={[0, H / 2 - GLASS_INSET - PLATEAU_H / 2, 0.045]}
          castShadow
        />
        {/* triple camera, flash, microphone, LiDAR */}
        <Lens x={-2.35} y={6.85} z={0.185} m={m} />
        <Lens x={-2.35} y={4.35} z={0.185} m={m} />
        <Lens x={-0.55} y={5.6} z={0.185} m={m} />
        <mesh material={m.flash} position={[2.55, 6.95, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.32, 0.32, 0.04, 40]} />
        </mesh>
        <mesh material={m.hole} position={[2.55, 5.65, 0.19]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.02, 16]} />
        </mesh>
        <mesh material={m.lensGlass} position={[2.55, 4.3, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.32, 0.32, 0.04, 40]} />
        </mesh>
        {/* optional logo, centred in the glass below the plateau */}
        <BackLogo m={m} />
      </group>
    </group>
  );
}

function Studio() {
  // Procedural studio lighting: no HDR download, soft reflections on metal.
  return (
    <Environment resolution={256} frames={1} environmentIntensity={1.15}>
      {/* large soft panels around the camera so faces turned to the viewer
          (front or back) always have something to reflect */}
      <Lightformer form="rect" intensity={0.55} color="#f1f5f9" position={[0, 0, 14]} scale={[26, 22, 1]} />
      <Lightformer form="rect" intensity={0.45} color="#e2e8f0" position={[0, 0, -14]} rotation={[0, Math.PI, 0]} scale={[26, 22, 1]} />
      <Lightformer form="rect" intensity={3} color="#ffffff" position={[-5, 4, 10]} rotation={[0, 0.35, 0]} scale={[1.2, 16, 1]} />
      <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[0, 6, 8]} scale={[14, 4, 1]} />
      <Lightformer form="rect" intensity={1.6} color="#dbeafe" position={[-9, 1, 3]} rotation={[0, Math.PI / 2, 0]} scale={[3, 18, 1]} />
      <Lightformer form="rect" intensity={1.3} color="#ffffff" position={[9, 0, -2]} rotation={[0, -Math.PI / 2, 0]} scale={[3, 18, 1]} />
      <Lightformer form="rect" intensity={1.0} color="#93c5fd" position={[0, -2, -9]} rotation={[0, Math.PI, 0]} scale={[16, 6, 1]} />
      <Lightformer form="circle" intensity={2.5} color="#ffffff" position={[4, 7, 4]} scale={2} />
    </Environment>
  );
}

export default function IPhone3D({ language }: { language: ScreenLanguage }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  );

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq?.addEventListener('change', onChange);
    return () => mq?.removeEventListener('change', onChange);
  }, []);

  // stop rendering while the hero is scrolled out of view
  useEffect(() => {
    const el = wrapper.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '100px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const frameloop = !visible ? 'never' : reducedMotion ? 'demand' : 'always';

  return (
    <div ref={wrapper} className="h-full w-full cursor-grab active:cursor-grabbing" style={{ touchAction: 'pan-y' }}>
      <Canvas
        frameloop={frameloop}
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 40], fov: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[-6, 6, -8]} intensity={0.8} />
        <directionalLight position={[6, 10, 8]} intensity={1.1} />
        <Studio />
        <Phone language={language} reducedMotion={reducedMotion} />
        <ContactShadows
          position={[0, -H / 2 - 1.3, 0]}
          opacity={0.32}
          scale={16}
          blur={2.6}
          far={4}
          resolution={256}
          color="#0f172a"
        />
      </Canvas>
    </div>
  );
}
