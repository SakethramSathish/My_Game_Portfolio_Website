import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Edges, Float } from '@react-three/drei';
import { createCartridgeTexture, createScreenTexture } from './textures.js';
import { useCursor } from '../../context/CursorContext.jsx';
import { useSound } from '../../context/SoundContext.jsx';
import { lerp } from '../../utils/helpers.js';

/* -------------------------------------------------------------------- grid */

function FloorGrid() {
  const ref = useRef();
  useEffect(() => {
    const m = ref.current?.material;
    if (!m) return;
    m.transparent = true;
    m.opacity = 0.28;
    m.depthWrite = false;
  }, []);
  return <gridHelper ref={ref} args={[26, 26, '#C24A12', '#221D17']} position={[0, -2.15, 0]} />;
}

/* ------------------------------------------------------------------- cubes */

function PixelSwarm({ count = 28, reduced = false }) {
  const ref = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const items = useMemo(() => {
    const palette = ['#FF7A1A', '#FFB627', '#F2D024', '#7ACB4E', '#C24A12'];
    return Array.from({ length: count }, (_, i) => {
      const r = ((i * 9301 + 49297) % 233280) / 233280; // stable pseudo-random
      return {
        angle: (i / count) * Math.PI * 2,
        radius: 2.4 + r * 2.6,
        y: (r - 0.5) * 2.8,
        scale: 0.5 + r * 1.2,
        speed: 0.08 + r * 0.2,
        spin: r * 2,
        color: new THREE.Color(palette[i % palette.length]),
      };
    });
  }, [count]);

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((it, i) => mesh.setColorAt(i, it.color));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items]);

  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = reduced ? 0 : clock.elapsedTime;
    items.forEach((it, i) => {
      const a = it.angle + t * it.speed;
      dummy.position.set(
        Math.cos(a) * it.radius,
        it.y + (reduced ? 0 : Math.sin(t * 0.6 + i) * 0.18),
        Math.sin(a) * it.radius * 0.45
      );
      dummy.rotation.set(t * it.spin * 0.4, a, 0);
      dummy.scale.setScalar(it.scale * 0.1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.35} metalness={0.25} emissive="#1a0d03" emissiveIntensity={0.6} />
    </instancedMesh>
  );
}

/* --------------------------------------------------------------- cartridge */

function Cartridge({ project, texture, onOpen, reduced }) {
  const group = useRef();
  const [hovered, setHovered] = useState(false);
  const setCursor = useCursor();
  const { play } = useSound();

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const k = Math.min(1, delta * 9);
    g.scale.setScalar(lerp(g.scale.x, hovered ? 1.13 : 1, k));
    if (!reduced) g.rotation.y = lerp(g.rotation.y, hovered ? 0.4 : -0.24, Math.min(1, delta * 5));
  });

  return (
    /*
     * Float stays at a constant, gentle amplitude. Animating the intensity on
     * hover makes drei snap the object back to its base position, which yanks
     * it out from under the cursor between pointerdown and pointerup and eats
     * the click. A deliberately oversized hitbox (below) keeps it grabbable.
     */
    <Float
      speed={reduced ? 0.0001 : 1.35}
      rotationIntensity={reduced ? 0 : 0.22}
      floatIntensity={reduced ? 0 : 0.5}
    >
      <group
        ref={group}
        position={[2.1, 0.32, 0.5]}
        rotation={[-0.06, -0.24, 0.06]}
        onClick={(e) => {
          e.stopPropagation();
          onOpen?.(project?.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          setCursor('project');
          play('hover');
          document.body.style.setProperty('--pxl-canvas-cursor', 'pointer');
        }}
        onPointerOut={() => {
          setHovered(false);
          setCursor('default');
          document.body.style.removeProperty('--pxl-canvas-cursor');
        }}
      >
        {/* padded hit target — far easier to land on than the shell itself */}
        <mesh renderOrder={-1}>
          <boxGeometry args={[2.2, 2.9, 1.3]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
        <mesh>
          <boxGeometry args={[1.18, 1.6, 0.16]} />
          <meshStandardMaterial color="#171410" roughness={0.62} metalness={0.28} />
          <Edges color={hovered ? '#FFB627' : '#4A423A'} lineWidth={1} threshold={20} />
        </mesh>
        <mesh position={[0, 0.12, 0.086]}>
          <planeGeometry args={[1.0, 1.3]} />
          {/* `key`: the label texture lands after first paint, and swapping `map` on an
              existing material leaves the compiled program untextured (flat white card) */}
          <meshBasicMaterial
            key={texture ? 'cart-textured' : 'cart-flat'}
            map={texture ?? null}
            color={texture ? '#FFFFFF' : '#241F18'}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, -0.66, 0.1]}>
          <boxGeometry args={[0.82, 0.14, 0.06]} />
          <meshStandardMaterial color={hovered ? '#FF7A1A' : '#C24A12'} roughness={0.4} />
        </mesh>
        {hovered ? (
          <mesh position={[0, 0, -0.3]}>
            <planeGeometry args={[2.3, 2.7]} />
            <meshBasicMaterial color="#FF7A1A" transparent opacity={0.18} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        ) : null}
      </group>
    </Float>
  );
}

/* -------------------------------------------------------------------- scene */

function SceneContents({ project, onOpen, scrollProgress, reduced, quality }) {
  const rig = useRef();
  const monitor = useRef();
  const knot = useRef();
  const [assets, setAssets] = useState(null);
  const redraw = useRef(0);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const viewport = useThree((s) => s.viewport);
  // frame the whole desk on narrow aspects instead of cropping the monitor
  const fit = Math.min(1, Math.max(0.6, viewport.width / 7.4));

  useEffect(() => {
    if (gl) gl.outputColorSpace = THREE.SRGBColorSpace;
  }, [gl]);

  useEffect(() => {
    let screen = null;
    let cart = null;
    try {
      screen = createScreenTexture();
      if (project) cart = createCartridgeTexture(project);
      setAssets({ screen, cart });
    } catch (err) {
      console.debug('[pxl] 3D textures unavailable:', err?.message);
      setAssets(null);
    }
    if (!screen || !cart) console.debug('[pxl] running without canvas textures (2d context blocked)');
    return () => {
      screen?.dispose?.();
      cart?.dispose?.();
    };
  }, [project]);

  // The loop can be paused (off-screen, hidden tab, reduced motion) exactly when
  // the canvas textures land, which would freeze the scene on its pre-texture
  // frame — so always ask for one repaint after assets or mode change.
  useEffect(() => {
    invalidate?.(2);
  }, [reduced, assets, invalidate]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    if (!reduced && assets?.screen) {
      redraw.current += delta;
      if (redraw.current > 0.045) {
        assets.screen.draw(redraw.current);
        redraw.current = 0;
      }
    }

    const target = scrollProgress?.current ?? 0;
    if (rig.current) {
      const px = reduced ? 0 : state.pointer.x;
      const py = reduced ? 0 : state.pointer.y;
      rig.current.rotation.y = lerp(rig.current.rotation.y, px * 0.3 - target * 0.22, 0.07);
      rig.current.rotation.x = lerp(rig.current.rotation.x, -py * 0.16 + target * 0.09, 0.07);
      rig.current.position.y = lerp(rig.current.position.y, 0.05 - target * 1.35, 0.08);
    }
    if (monitor.current && !reduced) monitor.current.position.y = Math.sin(t * 0.7) * 0.055;
    if (knot.current && !reduced) {
      knot.current.rotation.x = t * 0.16;
      knot.current.rotation.y = t * 0.1;
    }
  });

  // read once, so `map` and `color` can never disagree about whether a texture exists
  const screenTex = assets?.screen?.texture ?? null;

  return (
    <>
      <fog attach="fog" args={['#0A0908', 7.2, 15.5]} />
      <ambientLight intensity={0.6} color="#F5EEE0" />
      <pointLight position={[3.4, 2.2, 3.2]} intensity={20} color="#FF7A1A" distance={16} decay={2} />
      <pointLight position={[-3.6, -1.4, 2.4]} intensity={10} color="#F2D024" distance={14} decay={2} />
      <pointLight position={[-1.2, 2.6, -3]} intensity={8} color="#7ACB4E" distance={14} decay={2} />

      <group ref={rig} scale={fit}>
        <group ref={monitor} position={[-0.6, 0.05, 0]}>
          <mesh>
            <boxGeometry args={[3.05, 2.35, 1.65]} />
            <meshStandardMaterial color="#211C15" roughness={0.72} metalness={0.22} />
            <Edges color="#4A423A" lineWidth={1} threshold={20} />
          </mesh>
          <mesh position={[0, 0.07, 0.84]}>
            <planeGeometry args={[2.42, 1.72]} />
            {/* A CanvasTexture landing after first paint flips `map` from null to a
                texture, which is a shader-program change. Without a *new* material the
                plane keeps its untextured program and renders flat `color` — which is
                how the hero ended up with two blank white rectangles. The `key` forces
                the swap; `color` only goes white once there is something to sample. */}
            <meshBasicMaterial
              key={screenTex ? 'screen-textured' : 'screen-flat'}
              map={screenTex}
              color={screenTex ? '#FFFFFF' : '#0B0A08'}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0.07, 0.852]}>
            <planeGeometry args={[2.5, 1.8]} />
            <meshBasicMaterial color="#FF7A1A" transparent opacity={0.07} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh position={[0, -1.02, 0.72]}>
            <boxGeometry args={[2.7, 0.2, 0.24]} />
            <meshStandardMaterial color="#3A3229" roughness={0.85} />
          </mesh>
          {[
            ['#E0362B', -1.05],
            ['#FFB627', -0.92],
            ['#7ACB4E', -0.79],
          ].map(([c, x]) => (
            <mesh key={c} position={[x, -1.02, 0.85]}>
              <boxGeometry args={[0.07, 0.07, 0.04]} />
              <meshBasicMaterial color={c} toneMapped={false} />
            </mesh>
          ))}
          <mesh position={[0, -1.42, -0.1]}>
            <boxGeometry args={[0.78, 0.42, 0.6]} />
            <meshStandardMaterial color="#1B1712" roughness={0.8} />
          </mesh>
          <mesh position={[0, -1.66, -0.05]}>
            <boxGeometry args={[2.1, 0.14, 1.15]} />
            <meshStandardMaterial color="#241F19" roughness={0.75} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.1, -1.15]}>
            <planeGeometry args={[5.6, 4.1]} />
            <meshBasicMaterial color="#FF7A1A" transparent opacity={0.11} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>

        <Cartridge project={project} texture={assets?.cart?.texture ?? null} onOpen={onOpen} reduced={reduced} />

        <group position={[1.1, -0.3, -2.6]}>
          <mesh ref={knot}>
            <icosahedronGeometry args={[1.75, quality === 'low' ? 0 : 1]} />
            <meshBasicMaterial color="#42502A" wireframe transparent opacity={0.6} />
          </mesh>
        </group>

        <PixelSwarm count={quality === 'low' ? 12 : 30} reduced={reduced} />
      </group>

      <FloorGrid />
    </>
  );
}

/* ------------------------------------------------------------------- canvas */

export default function HeroScene({ project, onOpen, scrollProgress, reduced = false, quality = 'high', inView = true }) {
  const running = inView;
  return (
    <Canvas
      frameloop={running ? (reduced ? 'never' : 'always') : 'never'}
      dpr={quality === 'low' ? [1, 1.2] : [1, 1.7]}
      camera={{ position: [0, 0.3, 6.5], fov: 34 }}
      gl={{ antialias: quality === 'high', alpha: true, powerPreference: 'high-performance', stencil: false }}
    >
      <SceneContents
        project={project}
        onOpen={onOpen}
        scrollProgress={scrollProgress}
        reduced={reduced}
        quality={quality}
      />
    </Canvas>
  );
}
