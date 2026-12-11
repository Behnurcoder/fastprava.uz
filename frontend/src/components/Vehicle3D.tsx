import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { RotatingVehicle } from './RotatingVehicle';
import { ProceduralMotorcycle } from './vehicle3d/ProceduralMotorcycle';

type Props = {
  model: string;
  src: string;
  alt: string;
  fallback: string;
};

const PROCEDURAL = 'procedural';

class VehicleErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function Model({ url, dragging }: { url: string; dragging: React.MutableRefObject<boolean> }) {
  const { scene } = useGLTF(url);
  const group = useRef<THREE.Group>(null);
  const prepared = useMemo(() => {
    const object = scene.clone(true);
    object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const max = Math.max(size.x, size.y, size.z) || 1;
    const scale = 3.6 / max;
    return { object, center, scale };
  }, [scene]);

  useFrame((_, delta) => {
    if (!group.current || dragging.current) return;
    group.current.rotation.y += delta * 0.55;
  });

  return (
    <group ref={group} scale={prepared.scale} position={[-prepared.center.x * prepared.scale, -prepared.center.y * prepared.scale, -prepared.center.z * prepared.scale]}>
      <primitive object={prepared.object} />
    </group>
  );
}

function Scene({ url, dragging, dragDelta }: {
  url: string;
  dragging: React.MutableRefObject<boolean>;
  dragDelta: React.MutableRefObject<number>;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (!ref.current) return;
    if (dragDelta.current !== 0) {
      ref.current.rotation.y += dragDelta.current * 0.01;
      dragDelta.current = 0;
    }
    if (url === PROCEDURAL && !dragging.current) ref.current.rotation.y += delta * 0.55;
  });
  return (
    <group ref={ref}>
      {url === PROCEDURAL ? <ProceduralMotorcycle /> : <Model url={url} dragging={dragging} />}
    </group>
  );
}

/** Only treat the URL as a model when the response really is a .glb file. */
async function isRealGlb(url: string): Promise<boolean> {
  try {
    const response = await fetch(url);
    if (!response.ok) return false;
    const type = response.headers.get('content-type') || '';
    if (type.includes('text/html') || type.includes('text/plain')) return false;
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength < 4) return false;
    const magic = new TextDecoder().decode(new Uint8Array(buffer, 0, 4));
    return magic === 'glTF';
  } catch {
    return false;
  }
}

/**
 * Real WebGL vehicle model when a .glb file is available; otherwise the
 * lightweight image showcase (RotatingVehicle).
 */
export const Vehicle3D: React.FC<Props> = ({ model, src, alt, fallback }) => {
  const [available, setAvailable] = useState<boolean | null>(null);
  const dragging = useRef(false);
  const lastX = useRef(0);
  const dragDelta = useRef(0);
  const imageFallback = <RotatingVehicle src={src} alt={alt} fallback={fallback} />;

  useEffect(() => {
    let active = true;
    if (model === PROCEDURAL) {
      setAvailable(true);
      return;
    }
    if (!hasWebGL()) {
      setAvailable(false);
      return;
    }
    isRealGlb(model).then((ok) => { if (active) setAvailable(ok); });
    return () => { active = false; };
  }, [model]);

  useEffect(() => {
    const up = () => { dragging.current = false; };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);

  if (available === false) return imageFallback;
  if (available === null) {
    return <div className="h-28 w-36 shrink-0 animate-pulse rounded-2xl bg-slate-200/60 dark:bg-slate-800/60" />;
  }

  return (
    <VehicleErrorBoundary fallback={imageFallback}>
      <div
        className="relative h-28 w-36 shrink-0 cursor-grab touch-none active:cursor-grabbing"
        title={`${alt} — 3D`}
        onPointerDown={(e) => { dragging.current = true; lastX.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          if (!dragging.current) return;
          dragDelta.current += e.clientX - lastX.current;
          lastX.current = e.clientX;
        }}
      >
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400/25 blur-2xl" aria-hidden="true" />
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 1.4, 5], fov: 42 }}
          gl={{ antialias: true, alpha: true }}
          style={{ background: 'transparent' }}
        >
          <ambientLight intensity={0.9} />
          <directionalLight position={[4, 6, 5]} intensity={2.2} />
          <directionalLight position={[-5, 2, -4]} intensity={0.8} color="#8ec5ff" />
          <Suspense fallback={null}>
            <Scene url={model} dragging={dragging} dragDelta={dragDelta} />
          </Suspense>
          <Environment resolution={128}>
            <Lightformer intensity={2} form="rect" position={[0, 4, 2]} scale={[8, 3, 1]} />
            <Lightformer intensity={1} form="rect" position={[-4, 1, -3]} scale={[5, 3, 1]} color="#b9d8ff" />
          </Environment>
        </Canvas>
      </div>
    </VehicleErrorBoundary>
  );
};
