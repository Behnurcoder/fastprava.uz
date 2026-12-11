import React from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

/** Lightweight low-poly motorcycle built from real 3D geometry (no asset file). */
export const ProceduralMotorcycle: React.FC = () => (
  <group scale={0.95}>
    {/* wheels */}
    {[-1.25, 1.25].map((z, i) => (
      <group key={i} position={[0, -0.35, z]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.55, 0.55, 0.22, 32]} />
          <meshStandardMaterial color="#111827" roughness={0.85} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0, 0.12]} castShadow>
          <cylinderGeometry args={[0.29, 0.29, 0.24, 24]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
        </mesh>
      </group>
    ))}

    {/* frame / body */}
    <RoundedBox args={[0.8, 0.42, 2.1]} radius={0.18} smoothness={4} position={[0, 0.15, 0]} castShadow>
      <meshStandardMaterial color="#1e3a8a" metalness={0.5} roughness={0.4} />
    </RoundedBox>

    {/* fuel tank */}
    <RoundedBox args={[0.78, 0.46, 0.95]} radius={0.22} smoothness={4} position={[0, 0.55, 0.15]} castShadow>
      <meshStandardMaterial color="#2563eb" metalness={0.6} roughness={0.3} />
    </RoundedBox>

    {/* seat */}
    <RoundedBox args={[0.66, 0.16, 0.8]} radius={0.08} position={[0, 0.62, -0.85]} castShadow>
      <meshStandardMaterial color="#0f172a" roughness={0.9} />
    </RoundedBox>

    {/* front fairing */}
    <RoundedBox args={[0.72, 0.55, 0.42]} radius={0.16} position={[0, 0.55, 1.12]} castShadow>
      <meshStandardMaterial color="#2563eb" metalness={0.55} roughness={0.3} />
    </RoundedBox>

    {/* windscreen */}
    <mesh position={[0, 0.95, 1.16]} rotation={[-0.35, 0, 0]}>
      <planeGeometry args={[0.6, 0.48]} />
      <meshStandardMaterial color="#93c5fd" transparent opacity={0.55} side={THREE.DoubleSide} />
    </mesh>

    {/* handlebar */}
    <mesh position={[0, 1, 0.9]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.05, 0.05, 1, 12]} />
      <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.4} />
    </mesh>

    {/* headlight */}
    <mesh position={[0, 0.6, 1.34]}>
      <sphereGeometry args={[0.14, 16, 16]} />
      <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.6} />
    </mesh>
  </group>
);
