"use client";

import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, MeshReflectorMaterial, useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { gsap } from "gsap";
import { editions } from "@/data/editions";

const MODEL = "/models/xtreme/can.glb";
const CAN_H = 1; // metres, as modelled
const cssAccent = (hex: string) => new THREE.Color(hex);

type Props = { selected: number; onSelect: (i: number) => void; onReady: () => void; reduced: boolean };

class Boundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && c.getContext("webgl2")) || !!(window.WebGLRenderingContext && c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** All six cans share one geometry; each gets its own printed-body material (its own supplied art). */
function useCans() {
  const gltf = useGLTF(MODEL);
  const maps = useTexture(editions.map((e) => e.texture));
  return useMemo(() => {
    const gl = (maps as THREE.Texture[]).map((t) => {
      t.flipY = false;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      return t;
    });
    return editions.map((_, i) => {
      const root = gltf.scene.clone(true);
      const printed: THREE.MeshPhysicalMaterial[] = [];
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        if (m.name === "CAN_BODY") {
          const p = new THREE.MeshPhysicalMaterial({
            map: gl[i],
            metalness: 0.5,
            roughness: 0.36,
            clearcoat: 1,
            clearcoatRoughness: 0.1,
            envMapIntensity: 1.1,
          });
          printed.push(p);
          m.material = p;
        } else {
          // lid, tongue, tab and rivet: bare aluminium (the GLB carries geometry only for these)
          m.material = new THREE.MeshStandardMaterial({ color: "#b9c0cb", metalness: 1, roughness: 0.26, envMapIntensity: 1.25 });
        }
      });
      return { root, printed };
    });
  }, [gltf, maps]);
}

function Rig({ selected, onSelect, onReady, reduced }: Props) {
  const cans = useCans();
  const invalidate = useThree((st) => st.invalidate);
  const focus = useRef({ v: selected });
  const enter = useRef({ v: 1 });
  const groups = useRef<(THREE.Group | null)[]>([]);
  const glow = useRef<THREE.PointLight>(null);
  const pool = useRef<THREE.Mesh>(null);
  const accent = useRef(cssAccent(editions[selected].accent));
  const pointer = useRef({ x: 0, y: 0 });
  const ready = useRef(false);
  const pools = useRef<THREE.MeshBasicMaterial>(null);

  // selection -> a smooth continuous focus value (never a snap), accent colour eased alongside
  useEffect(() => {
    const dur = reduced ? 0 : 0.7;
    const t1 = gsap.to(focus.current, { v: selected, duration: dur, ease: "power3.inOut", onUpdate: invalidate });
    const target = cssAccent(editions[selected].accent);
    const t2 = gsap.to(accent.current, { r: target.r, g: target.g, b: target.b, duration: reduced ? 0 : 0.6, ease: "power2.out", onUpdate: invalidate });
    invalidate();
    return () => {
      t1.kill();
      t2.kill();
    };
  }, [selected, reduced, invalidate]);

  useEffect(() => {
    const move = (ev: PointerEvent) => {
      pointer.current.x = (ev.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (ev.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    if (!reduced) window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [reduced, invalidate]);

  const smooth = useRef({ x: 0, y: 0, cam: 0 });

  useFrame((state) => {
    const f = focus.current.v;
    const aspect = state.size.width / state.size.height;
    const portrait = aspect < 0.95;
    // visible width at the can plane
    const cam = state.camera as THREE.PerspectiveCamera;
    const dist = cam.position.z;
    const vh = 2 * Math.tan((cam.fov * Math.PI) / 360) * dist;
    const vw = vh * aspect;
    // featured can is sized from the stage height; neighbours are spaced from its width and the whole lineup is kept inside the stage
    const base = Math.min((vh * (portrait ? 0.5 : 0.58)) / CAN_H, (vw * (portrait ? 0.3 : 0.17)) / (0.389));
    const unit = 0.389 * base;
    const e = enter.current.v;
    // ease the pointer
    smooth.current.x += (pointer.current.x - smooth.current.x) * 0.08;
    smooth.current.y += (pointer.current.y - smooth.current.y) * 0.08;
    const pointerBusy = Math.abs(pointer.current.x - smooth.current.x) > 0.002 || Math.abs(pointer.current.y - smooth.current.y) > 0.002;

    cans.forEach((c, i) => {
      const g = groups.current[i];
      if (!g) return;
      const d = i - f;
      const a = Math.abs(d);
      // featured can on the centre line; the rest recede to both sides, spacing compressing with distance so all six stay in view
      const off = Math.sign(d) * 2.7 * (1 - Math.exp(-a * 0.52));
      const lead = Math.max(0, 1 - a);
      const s = base * (0.6 + 0.4 * Math.exp(-a * 1.5)) * (0.92 + 0.08 * e);
      g.position.set(off * unit, 0, -a * 0.28 + 0.9 * lead - (1 - e) * 0.6);
      g.scale.setScalar(s);
      const sway = lead * smooth.current.x * 0.3;
      g.rotation.y = THREE.MathUtils.clamp(-d * 0.16, -0.38, 0.38) + sway + (1 - e) * 0.5;
      g.rotation.x = lead * smooth.current.y * 0.02;
      const dim = 0.5 + 0.5 * Math.exp(-a * 1.2);
      c.printed.forEach((m) => m.color.setScalar(dim));
    });

    cam.position.x = smooth.current.x * 0.12;
    cam.position.y = vh * 0.3 - smooth.current.y * 0.04;
    cam.lookAt(0, vh * 0.25, 0);

    // accent pool + light under/behind the featured can
    const fx = 0;
    if (glow.current) {
      glow.current.color.copy(accent.current);
      glow.current.position.set(fx, 0.6, -1.2);
      glow.current.intensity = 9 * (0.4 + 0.6 * e);
    }
    if (pool.current && pools.current) {
      pool.current.position.set(fx, 0.003, 0.5);
      pool.current.scale.setScalar(vh * 0.5);
      pools.current.color.copy(accent.current);
    }
    if (!ready.current) {
      ready.current = true;
      requestAnimationFrame(onReady);
    }
    if (pointerBusy || Math.abs(focus.current.v - selected) > 0.001) invalidate();
  });

  const poolTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "rgba(255,255,255,0.55)");
    grd.addColorStop(0.45, "rgba(255,255,255,0.14)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  return (
    <>
      <color attach="background" args={["#030914"]} />
      <fog attach="fog" args={["#030914", 10, 22]} />
      {cans.map((c, i) => (
        <group key={editions[i].id} ref={(el) => void (groups.current[i] = el)} onClick={(ev) => (ev.stopPropagation(), onSelect(i))} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
          <primitive object={c.root} />
        </group>
      ))}
      <mesh ref={pool} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2, 2]} />
        <meshBasicMaterial ref={pools} map={poolTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[60, 30]} />
        <MeshReflectorMaterial
          resolution={512}
          mirror={0.55}
          mixBlur={4}
          mixStrength={0.9}
          blur={[260, 80]}
          roughness={0.9}
          depthScale={0.6}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.2}
          color="#050d1a"
          metalness={0.6}
        />
      </mesh>
      <ContactShadows position={[0, 0.002, 0]} opacity={0.65} scale={14} blur={2.4} far={2} resolution={512} frames={1} />
      <pointLight ref={glow} distance={9} decay={1.6} />
      <Environment resolution={256} frames={1} environmentIntensity={1.5}>
        <Lightformer form="rect" intensity={5} color="#cfe3ff" position={[-3, 3.2, 3.2]} scale={[5, 1.2, 1]} rotation-y={0.5} />
        <Lightformer form="rect" intensity={3.6} color="#9db7ff" position={[4, 2.2, -1.5]} scale={[1.2, 5, 1]} rotation-y={-1.3} />
        <Lightformer form="rect" intensity={3.8} color="#aee0ff" position={[-4.5, 1.6, -1.5]} scale={[1.2, 5, 1]} rotation-y={1.3} />
        <Lightformer form="ring" intensity={0.8} color="#ffffff" position={[0, 6, 0]} scale={4} rotation-x={Math.PI / 2} />
      </Environment>
    </>
  );
}

export default function EditionStage(props: Props & { onFail: () => void }) {
  const { onFail, ...rest } = props;
  return (
    <Boundary onError={onFail}>
      <Canvas
        frameloop="demand"
        dpr={[1, 1.75]}
        camera={{ fov: 24, position: [0, 0.75, 8.4], near: 0.1, far: 40 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        shadows={false}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.4;
        }}
        style={{ touchAction: "pan-y" }}
      >
        <Suspense fallback={null}>
          <Rig {...rest} />
        </Suspense>
      </Canvas>
    </Boundary>
  );
}

useGLTF.preload(MODEL);
