"use client";

import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, useGLTF } from "@react-three/drei";
import * as THREE from "three";

type Props = { section: RefObject<HTMLElement | null>; reduced: boolean; open: boolean; rotation: number; onReady: () => void; onFail: () => void };

class Boundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function Can({ section, reduced, open, rotation, onReady }: Props) {
  const { scene } = useGLTF("/models/xtreme/can.glb");
  const model = useMemo(() => scene.clone(true), [scene]);
  const group = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const progress = useRef(0);
  const ready = useRef(false);
  useEffect(() => {
    const update = () => {
      const el = section.current;
      if (el) progress.current = THREE.MathUtils.clamp(-el.getBoundingClientRect().top / window.innerHeight, 0, 2.8);
      invalidate();
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [section, invalidate]);
  useEffect(() => { invalidate(); }, [rotation, open, reduced, invalidate]);
  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const tab = g.getObjectByName("TAB");
    const panel = g.getObjectByName("SCORE_PANEL");
    const p = reduced ? 0 : progress.current;
    const mobile = state.size.width < 760;
    const targetY = rotation * Math.PI / 180 + (p < 1 ? p * 0.65 : 0.65 - (p - 1) * 0.5);
    const targetX = (open ? 0.55 : 0.08) + Math.min(p, 1) * 0.08;
    const factor = reduced ? 1 : 1 - Math.exp(-Math.min(delta, 0.05) * 10);
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, targetX, factor);
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, targetY, factor);
    g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, -0.16 + Math.min(p, 1) * 0.25, factor);
    g.position.x = mobile ? 0 : 0.68;
    g.position.y = mobile ? -0.15 : 0;
    g.scale.setScalar(mobile ? 2.1 : 2.65);
    const angle = open ? 0.9076 : 0;
    if (tab) tab.rotation.x = THREE.MathUtils.lerp(tab.rotation.x, angle, factor);
    if (panel) panel.rotation.x = THREE.MathUtils.lerp(panel.rotation.x, open ? 1.125 : 0, factor);
    if (!ready.current) { ready.current = true; requestAnimationFrame(onReady); }
    if (Math.abs(g.rotation.y - targetY) + Math.abs(g.rotation.x - targetX) + Math.abs(g.rotation.z - (-0.16 + Math.min(p, 1) * 0.25)) + Math.abs((tab?.rotation.x ?? angle) - angle) > 0.0005) invalidate();
  });
  return <group ref={group}><primitive object={model} position={[0, -0.5, 0]} /></group>;
}

export default function ProductStudio(props: Props) {
  return <Boundary onFail={props.onFail}><Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ position: [0, 0.25, 6], fov: 36 }} gl={{ alpha: true, antialias: true }} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15; gl.domElement.addEventListener("webglcontextlost", props.onFail, { once: true }); }}><ambientLight intensity={0.7} /><directionalLight position={[2, 3, 4]} intensity={3} /><Suspense fallback={null}><Can {...props} /><Environment resolution={128} frames={1}><Lightformer intensity={5} position={[-3, 2, 4]} scale={[2, 5, 1]} /><Lightformer intensity={4} color="#849eff" position={[3, 1, 2]} scale={[1, 4, 1]} /><Lightformer intensity={3} position={[0, 4, -2]} scale={[4, 2, 1]} /></Environment></Suspense></Canvas></Boundary>;
}
