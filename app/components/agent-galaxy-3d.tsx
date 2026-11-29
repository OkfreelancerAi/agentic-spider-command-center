"use client";

import { Canvas } from "@react-three/fiber";
import { Line, OrbitControls, Stars } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";

const nodes = [
  { id: "spider", label: "SPIDER", position: [-2.4, 0.6, 0] as [number, number, number], color: "#00ff66" },
  { id: "research", label: "RESEARCH", position: [-1.1, 1.3, -0.5] as [number, number, number], color: "#00ccff" },
  { id: "risk", label: "RISK", position: [0.2, 0.6, 0.3] as [number, number, number], color: "#facc15" },
  { id: "approval", label: "APPROVAL", position: [1.5, 1.1, -0.4] as [number, number, number], color: "#a78bfa" },
  { id: "audit", label: "AUDIT", position: [2.4, -0.1, 0.3] as [number, number, number], color: "#00ccff" },
  { id: "vault", label: "VAULT", position: [0.3, -1.1, -0.3] as [number, number, number], color: "#00ff66" },
  { id: "base", label: "BASE", position: [-2.2, -1.1, -0.4] as [number, number, number], color: "#60a5fa" },
  { id: "solana", label: "SOLANA", position: [2.2, 1.7, 0.6] as [number, number, number], color: "#c084fc" },
] as const;

const edges = [["spider","research"],["research","risk"],["risk","approval"],["approval","audit"],["audit","vault"],["base","risk"],["solana","risk"]] as const;

function AgentOrb({ position, color, label }: { position: [number,number,number]; color: string; label: string }) {
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[0.19, 32, 32]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} roughness={0.25} metalness={0.3} />
      </mesh>
      <mesh scale={1.65}>
        <sphereGeometry args={[0.19, 24, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.12} />
      </mesh>
      <pointLight color={color} intensity={0.7} distance={2.2} />
    </group>
  );
}

function Galaxy() {
  const links = useMemo(() => edges.map(([a,b]) => {
    const start = nodes.find(n => n.id === a)!.position;
    const end = nodes.find(n => n.id === b)!.position;
    return [start, end] as [[number,number,number],[number,number,number]];
  }), []);

  return (
    <>
      <ambientLight intensity={0.55} />
      <Stars radius={45} depth={35} count={1400} factor={2.5} saturation={0.2} fade speed={0.35} />
      {nodes.map(node => <AgentOrb key={node.id} position={[...node.position]} color={node.color} label={node.label} />)}
      {links.map((points, index) => <Line key={index} points={points} color="#00ff66" transparent opacity={0.5} lineWidth={1} />)}
      <OrbitControls enablePan={false} minDistance={4} maxDistance={11} autoRotate autoRotateSpeed={0.35} />
    </>
  );
}

export default function AgentGalaxy3D() {
  return (
    <div className="relative h-[310px] overflow-hidden rounded-xl border border-emerald-300/15 bg-[#020705]">
      <Canvas camera={{ position: [0, 0, 7], fov: 48 }} dpr={[1, 1.5]}>
        <Galaxy />
      </Canvas>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-emerald-300/20 bg-black/70 px-2 py-1 text-[9px] tracking-widest text-emerald-200">LIVE 3D TOPOLOGY · VISUAL MODEL</div>
    </div>
  );
}
