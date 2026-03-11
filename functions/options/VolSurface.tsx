'use client';

import { useMemo, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import * as THREE from 'three';

// ============================================================
// VolSurface — 3D Implied Volatility Surface (Three.js + r3f)
// ============================================================

export interface VolatilityGrid {
  strikes: number[];           // X axis
  tenors: number[];            // Z axis (days to expiry)
  surface: number[][];         // surface[tenorIdx][strikeIdx] = IV
}

// ---------------------------------------------------------------------------
// Color mapping: blue (low vol) → green → yellow → red (high vol)
// ---------------------------------------------------------------------------

function getVolColor(vol: number, minVol: number, maxVol: number): THREE.Color {
  const range = maxVol - minVol || 0.01;
  const t = Math.max(0, Math.min(1, (vol - minVol) / range));

  if (t < 0.33) {
    const u = t / 0.33;
    return new THREE.Color(0, 0.4 + u * 0.6, 1 - u * 0.5);
  } else if (t < 0.67) {
    const u = (t - 0.33) / 0.34;
    return new THREE.Color(u, 1, 0);
  } else {
    const u = (t - 0.67) / 0.33;
    return new THREE.Color(1, 1 - u, 0);
  }
}

// ---------------------------------------------------------------------------
// SurfaceMesh — BufferGeometry mesh with vertex colors
// ---------------------------------------------------------------------------

function SurfaceMesh({
  data,
  wireframe,
}: {
  data: VolatilityGrid;
  wireframe: boolean;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  const geometry = useMemo(() => {
    const { strikes, tenors, surface } = data;
    const sCount = strikes.length;
    const tCount = tenors.length;

    if (sCount < 2 || tCount < 2) return new THREE.BufferGeometry();

    const strikeMin = strikes[0];
    const strikeMax = strikes[sCount - 1];
    const tenorMax = tenors[tCount - 1];

    // Find vol range for color mapping
    let minVol = Infinity;
    let maxVol = -Infinity;
    for (let t = 0; t < tCount; t++) {
      for (let s = 0; s < sCount; s++) {
        const v = surface[t][s];
        if (v < minVol) minVol = v;
        if (v > maxVol) maxVol = v;
      }
    }

    const positions = new Float32Array(sCount * tCount * 3);
    const colors = new Float32Array(sCount * tCount * 3);

    let pi = 0;
    let ci = 0;

    for (let t = 0; t < tCount; t++) {
      for (let s = 0; s < sCount; s++) {
        const vol = surface[t][s];

        // X: normalized strike [-1.5, 1.5]
        const x = ((strikes[s] - strikeMin) / (strikeMax - strikeMin || 1)) * 3 - 1.5;
        // Y: volatility height (scale for visibility)
        const y = vol * 6;
        // Z: normalized tenor [0, 2]
        const z = (tenors[t] / (tenorMax || 1)) * 2;

        positions[pi++] = x;
        positions[pi++] = y;
        positions[pi++] = z;

        const color = getVolColor(vol, minVol, maxVol);
        colors[ci++] = color.r;
        colors[ci++] = color.g;
        colors[ci++] = color.b;
      }
    }

    // Build triangle indices for grid quads
    const indices: number[] = [];
    for (let t = 0; t < tCount - 1; t++) {
      for (let s = 0; s < sCount - 1; s++) {
        const a = t * sCount + s;
        const b = a + 1;
        const c = (t + 1) * sCount + s;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
    geo.computeVertexNormals();
    return geo;
  }, [data]);

  return (
    <mesh ref={meshRef} geometry={geometry}>
      <meshPhongMaterial
        vertexColors
        side={THREE.DoubleSide}
        wireframe={wireframe}
        shininess={40}
        emissive={0x000000}
        transparent={wireframe}
        opacity={wireframe ? 0.9 : 1}
      />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// AxisLabels — text labels for strikes, tenors, and vol axis
// ---------------------------------------------------------------------------

function AxisLabels({ data }: { data: VolatilityGrid }) {
  const { strikes, tenors } = data;
  const sCount = strikes.length;
  const tCount = tenors.length;
  const strikeMin = strikes[0];
  const strikeMax = strikes[sCount - 1];
  const tenorMax = tenors[tCount - 1];

  // Show a subset of strike labels to avoid clutter
  const strikeStep = Math.max(1, Math.floor(sCount / 6));
  const tenorStep = Math.max(1, Math.floor(tCount / 6));

  return (
    <group>
      {/* Strike labels along X */}
      {strikes.filter((_, i) => i % strikeStep === 0).map((strike) => {
        const x = ((strike - strikeMin) / (strikeMax - strikeMin || 1)) * 3 - 1.5;
        return (
          <Text
            key={`s-${strike}`}
            position={[x, -0.15, -0.15]}
            fontSize={0.08}
            color="#888888"
            anchorX="center"
            anchorY="top"
            rotation={[-Math.PI / 2, 0, 0]}
          >
            {strike.toFixed(0)}
          </Text>
        );
      })}

      {/* Tenor labels along Z */}
      {tenors.filter((_, i) => i % tenorStep === 0).map((tenor) => {
        const z = (tenor / (tenorMax || 1)) * 2;
        return (
          <Text
            key={`t-${tenor}`}
            position={[-1.7, -0.15, z]}
            fontSize={0.08}
            color="#888888"
            anchorX="right"
            anchorY="top"
            rotation={[-Math.PI / 2, 0, 0]}
          >
            {tenor}d
          </Text>
        );
      })}

      {/* Axis titles */}
      <Text position={[0, -0.3, -0.3]} fontSize={0.1} color="#FF8C00" rotation={[-Math.PI / 2, 0, 0]}>
        Strike
      </Text>
      <Text position={[-2.0, -0.3, 1]} fontSize={0.1} color="#FF8C00" rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
        Tenor (DTE)
      </Text>
      <Text position={[-2.0, 1.0, -0.3]} fontSize={0.1} color="#FF8C00" rotation={[0, Math.PI / 2, 0]}>
        IV
      </Text>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Scene — lights, controls, grid
// ---------------------------------------------------------------------------

function Scene({
  data,
  wireframe,
}: {
  data: VolatilityGrid;
  wireframe: boolean;
}) {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 8, 5]} intensity={0.7} />
      <directionalLight position={[-3, 4, -3]} intensity={0.3} />

      <SurfaceMesh data={data} wireframe={wireframe} />
      <AxisLabels data={data} />

      {/* Grid on floor plane */}
      <gridHelper
        args={[4, 8, '#333333', '#222222']}
        position={[0, -0.15, 1]}
        rotation={[0, 0, 0]}
      />

      <OrbitControls
        enablePan
        enableRotate
        enableZoom
        minDistance={1}
        maxDistance={12}
        target={[0, 0.8, 1]}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// VolSurface — main export
// ---------------------------------------------------------------------------

export default function VolSurface({
  data,
  wireframe = false,
}: {
  data: VolatilityGrid;
  wireframe?: boolean;
}) {
  return (
    <Canvas
      camera={{ position: [3, 2.5, 3.5], fov: 45, near: 0.1, far: 100 }}
      gl={{
        powerPreference: 'high-performance',
        antialias: true,
        alpha: false,
        stencil: false,
        depth: true,
      }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x0a0a0a, 1);
      }}
      style={{ width: '100%', height: '100%' }}
    >
      <Scene data={data} wireframe={wireframe} />
    </Canvas>
  );
}
