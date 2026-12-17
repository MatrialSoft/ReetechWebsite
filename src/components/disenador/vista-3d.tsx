"use client";

import { OrbitControls, useGLTF, useProgress } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useImperativeHandle, useMemo, useRef, type Ref } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { MotorEditor } from "@/lib/disenador/motor";
import type { Pieza } from "@/lib/disenador/tipos";

export type ModoVista = "conjunto" | "camiseta" | "short";
export type VistaRapida = "frente" | "espalda" | "costado";

export interface Api3D {
  vista: (v: VistaRapida) => void;
  /** Render de la vista pedida a 600×800, como PNG. */
  capturar: (v: "frente" | "espalda") => Promise<Blob | null>;
}

interface Props {
  motor: MotorEditor | null;
  modeloCamiseta: string;
  modeloShort: string;
  modeloManiqui: string;
  modo: ModoVista;
  apiRef: Ref<Api3D | null>;
}

const OBJETIVO: Record<ModoVista, { y: number; distancia: number }> = {
  conjunto: { y: 0.15, distancia: 2.6 },
  camiseta: { y: 0.36, distancia: 1.6 },
  short: { y: -0.2, distancia: 1.2 },
};

const DIRECCION: Record<VistaRapida, [number, number]> = { frente: [0, 1], espalda: [0, -1], costado: [1, 0] };

function Prenda({ url, textura, visible }: { url: string; textura: THREE.Texture; visible: boolean }) {
  const { scene } = useGLTF(url);
  const objeto = useMemo(() => {
    const clon = scene.clone(true);
    const material = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
    clon.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = material;
    });
    return clon;
  }, [scene, textura]);
  return <primitive object={objeto} visible={visible} />;
}

function Maniqui({ url, visible }: { url: string; visible: boolean }) {
  const { scene } = useGLTF(url);
  const objeto = useMemo(() => {
    const clon = scene.clone(true);
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 });
    clon.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = material;
    });
    return clon;
  }, [scene]);
  return <primitive object={objeto} visible={visible} />;
}

function Escena({ motor, modeloCamiseta, modeloShort, modeloManiqui, modo, apiRef }: Props) {
  const { camera, gl, scene, invalidate } = useThree();
  const controles = useRef<OrbitControlsImpl>(null);

  const texturas = useMemo(() => {
    if (!motor) return null;
    const crear = (p: Pieza) => {
      const t = new THREE.CanvasTexture(motor.texturas[p]);
      t.flipY = false; // las UV de glTF tienen el origen arriba a la izquierda
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    return { camiseta: crear("camiseta"), short: crear("short") };
  }, [motor]);

  useEffect(() => {
    if (!motor || !texturas) return;
    // Motor (Fabric) y texturas (Three) son objetos imperativos externos a React.
    /* eslint-disable react-hooks/immutability */
    motor.onTextura = (p) => {
      texturas[p].needsUpdate = true;
      invalidate();
    };
    texturas.camiseta.needsUpdate = true;
    texturas.short.needsUpdate = true;
    /* eslint-enable react-hooks/immutability */
    invalidate();
    return () => {
      motor.onTextura = undefined;
    };
  }, [motor, texturas, invalidate]);

  const ubicar = (v: VistaRapida, m: ModoVista = modo) => {
    const { y, distancia } = OBJETIVO[m];
    const [dx, dz] = DIRECCION[v];
    camera.position.set(dx * distancia, y + 0.05, dz * distancia);
    controles.current?.target.set(0, y, 0);
    controles.current?.update();
    invalidate();
  };

  useEffect(() => {
    ubicar("frente", modo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo]);

  useImperativeHandle(apiRef, () => ({
    vista: (v) => ubicar(v),
    capturar: async (v) => {
      const posicion = camera.position.clone();
      const objetivo = controles.current?.target.clone();
      const tamano = gl.getSize(new THREE.Vector2());
      const cam = camera as THREE.PerspectiveCamera;
      const aspecto = cam.aspect;
      gl.setSize(600, 800, false);
      cam.aspect = 600 / 800;
      cam.updateProjectionMatrix();
      ubicar(v, "conjunto");
      gl.render(scene, camera);
      const blob = await new Promise<Blob | null>((ok) => gl.domElement.toBlob(ok, "image/png"));
      gl.setSize(tamano.x, tamano.y, false);
      cam.aspect = aspecto;
      cam.updateProjectionMatrix();
      camera.position.copy(posicion);
      if (objetivo) controles.current?.target.copy(objetivo);
      controles.current?.update();
      invalidate();
      return blob;
    },
  }));

  if (!texturas) return null;
  return (
    <>
      <hemisphereLight args={["#ffffff", "#94a3b8", 1.2]} />
      <directionalLight position={[2, 3, 3]} intensity={1.6} />
      <directionalLight position={[-2, 2, -3]} intensity={0.9} />
      <Suspense fallback={null}>
        <Maniqui url={modeloManiqui} visible={modo === "conjunto"} />
        <Prenda url={modeloCamiseta} textura={texturas.camiseta} visible={modo !== "short"} />
        <Prenda url={modeloShort} textura={texturas.short} visible={modo !== "camiseta"} />
      </Suspense>
      <OrbitControls ref={controles} enablePan={false} minDistance={0.6} maxDistance={4} enableDamping={false} makeDefault />
    </>
  );
}

function Progreso() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-600">
      Cargando modelo 3D… {Math.round(progress)}%
    </div>
  );
}

export function soportaWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function Vista3D(props: Props) {
  return (
    <div className="protegido relative h-full w-full" onContextMenu={(e) => e.preventDefault()}>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ fov: 35, near: 0.05, far: 20, position: [0, 0.2, 2.6] }}
        gl={{ preserveDrawingBuffer: true, antialias: true }}
        className="touch-none"
      >
        <Escena {...props} />
      </Canvas>
      <Progreso />
    </div>
  );
}
