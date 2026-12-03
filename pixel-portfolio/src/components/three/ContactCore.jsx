import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { useCursor } from '../../context/CursorContext.jsx';
import { useSound } from '../../context/SoundContext.jsx';

function Core({ reduced }) {
  const outer = useRef();
  const inner = useRef();
  const setCursor = useCursor();
  const { play } = useSound();
  const [hovered, setHovered] = useState(false);
  const speed = useRef(0.25);

  useFrame((state, delta) => {
    if (reduced) return;
    const goal = hovered ? 2.2 : 0.25;
    speed.current += (goal - speed.current) * Math.min(1, delta * 2.5);
    if (outer.current) {
      outer.current.rotation.y += delta * speed.current;
      outer.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.25) * 0.2;
    }
    if (inner.current) {
      inner.current.rotation.y -= delta * speed.current * 1.6;
      inner.current.rotation.z += delta * 0.3;
    }
  });

  return (
    <group>
      <mesh
        ref={outer}
        onClick={() => {
          play('click');
          window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
        }}
        onPointerOver={() => {
          setHovered(true);
          setCursor('button');
          play('hover');
        }}
        onPointerOut={() => {
          setHovered(false);
          setCursor('default');
        }}
      >
        <octahedronGeometry args={[1.55, 0]} />
        <meshStandardMaterial color="#171410" roughness={0.5} metalness={0.4} flatShading transparent opacity={0.9} />
        <Edges color={hovered ? '#FFB627' : '#FF7A1A'} lineWidth={1.2} />
      </mesh>
      <mesh ref={inner}>
        <torusGeometry args={[0.92, 0.05, 8, 42]} />
        <meshBasicMaterial color={hovered ? '#FFB627' : '#7ACB4E'} toneMapped={false} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.34, 0]} />
        <meshStandardMaterial color="#FF7A1A" emissive="#7a2c04" emissiveIntensity={1.4} roughness={0.3} />
      </mesh>
    </group>
  );
}

function Motes({ count = 40 }) {
  const ref = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = ((i * 4507 + 8191) % 65521) / 65521;
        return {
          x: (r - 0.5) * 7,
          y: ((i / count) - 0.5) * 5,
          z: (((i * 13) % 10) / 10 - 0.5) * 4,
          s: 0.02 + r * 0.05,
          sp: 0.2 + r * 0.8,
          c: new THREE.Color(['#FF7A1A', '#F2D024', '#7ACB4E', '#EAE2D4'][i % 4]),
        };
      }),
    [count]
  );

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((it, i) => mesh.setColorAt(i, it.c));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items]);

  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y + Math.sin(clock.elapsedTime * it.sp + i) * 0.35, it.z);
      dummy.scale.setScalar(it.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/**
 * Small "reactor core" for the connection screen: spinning it = scrolling home.
 * Deliberately cheap (3 meshes + one instanced cloud) and paused when off-screen.
 */
export default function ContactCore({ reduced = false, inView = true, quality = 'high' }) {
  const low = quality === 'low';

  return (
    <div className="relative h-full w-full">
      <Canvas
        frameloop={inView ? (reduced ? 'never' : 'always') : 'never'}
        dpr={low ? [1, 1.15] : [1, 1.5]}
        camera={{ position: [0, 0, 4.4], fov: 40 }}
        gl={{ alpha: true, antialias: !low, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.7} color="#F5EEE0" />
        <pointLight position={[2.5, 2, 3]} intensity={12} color="#FF7A1A" decay={2} distance={12} />
        <pointLight position={[-2.5, -2, 2]} intensity={7} color="#7ACB4E" decay={2} distance={12} />
        <Core reduced={reduced} />
        <Motes count={reduced || low ? 0 : 34} />
      </Canvas>
      <span className="pointer-events-none absolute bottom-2 right-3 font-pixel text-[7px] uppercase tracking-[0.16em] text-smoke">
        CLICK CORE → TOP
      </span>
    </div>
  );
}
