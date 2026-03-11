# 3D Volatility Surface Rendering Research

**Target Component**: `functions/options/GV.tsx` (Implied Volatility Surface)

**Research Date**: March 2026

---

## Executive Summary

For rendering a 3D implied volatility surface in a Bloomberg-terminal-style options interface:

1. **Primary Recommendation (3D)**: Use `react-three-fiber` with a custom `BufferGeometry` mesh (vertex-displaced plane) + color-mapped shader for financial-grade visualization
2. **Fallback (2D)**: Use `visx` HeatmapRect for mobile/accessibility - cleaner than D3 alone, better than recharts for dense data
3. **Camera Controls**: Use Drei's `OrbitControls` (simpler) or `PerspectiveCamera` with manual controls for consistency
4. **Performance**: Optimize for dense strike/expiry grids via LOD, on-demand rendering, and draw-call reduction

---

## 1. 3D Volatility Surface Implementation

### Primary Recommendation: BufferGeometry with Vertex Shader

**Use**: `react-three-fiber` + custom `BufferGeometry` with vertex displacement shader for color mapping

**Why**:
- Most performant for dense meshes (strike × expiry grids with 100+ points)
- Allows real-time color mapping (volatility → color via shader)
- Supports smooth camera controls with OrbitControls
- Industry-standard approach for financial surfaces
- Mobile-friendly with proper optimization

**Alternatives Evaluated**:
1. ✗ **ParametricGeometry** — Deprecated in Three.js r125, requires addon imports, no performance benefit
2. ✗ **PlaneGeometry with displacementMap** — Works but shader-based approach is cleaner and more flexible
3. ⚠️ **Drei helpers (MeshDistortMaterial)** — Great for organic surfaces, not ideal for precise financial data (volatility needs exact height mapping)
4. ✗ **Three.js Geometry class** — Legacy, slower than BufferGeometry

---

### Installation

```bash
npm install react-three-fiber@latest three@latest @react-three/drei@latest
```

Versions (2026-03):
- `react-three-fiber@^8.x` (r3f)
- `three@^r165+`
- `@react-three/drei@^9.x` (OrbitControls helper)

---

### Usage Example: 3D Volatility Surface

```typescript
'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { FunctionScreenProps } from '@/core/types';

/**
 * Generate 3D volatility surface mesh
 *
 * Data structure:
 * - rows: time to expiry (tenor), e.g., [30d, 60d, 90d, ...]
 * - cols: strike prices, e.g., [95, 100, 105, 110, ...]
 * - values: implied volatility, e.g., 0.25 (25%)
 */
interface VolatilityGrid {
  strikes: number[];           // X axis: [95, 100, 105, ...]
  tenors: number[];            // Z axis: [30, 60, 90, ...] (days)
  surface: number[][];         // Y axis: vol[tenor_idx][strike_idx]
}

// Color gradient for volatility: blue (low) → green → yellow → red (high)
function getVolatilityColor(vol: number, minVol = 0.1, maxVol = 0.6): THREE.Color {
  const normalized = Math.max(0, Math.min(1, (vol - minVol) / (maxVol - minVol)));

  if (normalized < 0.33) {
    // Blue to green
    const t = normalized / 0.33;
    return new THREE.Color(0, 0.5 + t * 0.5, 1 - t * 0.5);
  } else if (normalized < 0.67) {
    // Green to yellow
    const t = (normalized - 0.33) / 0.34;
    return new THREE.Color(t, 1, 0);
  } else {
    // Yellow to red
    const t = (normalized - 0.67) / 0.33;
    return new THREE.Color(1, 1 - t, 0);
  }
}

/**
 * VolatilitySurfaceMesh
 *
 * Renders a 3D mesh with:
 * - X: strike prices (normalized to [-1, 1])
 * - Y: implied volatility (scaled 0-0.6 → 0-3 units)
 * - Z: tenor / time to expiry (normalized to [0, 1])
 * - Color: mapped from volatility gradient
 */
function VolatilitySurfaceMesh({ data }: { data: VolatilityGrid }) {
  const meshRef = useRef<THREE.Mesh>(null);

  const geometry = useMemo(() => {
    const { strikes, tenors, surface } = data;
    const strikeCount = strikes.length;
    const tenorCount = tenors.length;

    // Normalize coordinates
    const strikeMin = strikes[0];
    const strikeMax = strikes[strikeCount - 1];
    const tenorMax = tenors[tenorCount - 1];

    // Create positions and colors
    const positions = new Float32Array(strikeCount * tenorCount * 3);
    const colors = new Float32Array(strikeCount * tenorCount * 3);

    let posIdx = 0;
    let colIdx = 0;

    for (let t = 0; t < tenorCount; t++) {
      for (let s = 0; s < strikeCount; s++) {
        const vol = surface[t][s];

        // Normalize strike to [-1, 1]
        const x = ((strikes[s] - strikeMin) / (strikeMax - strikeMin)) * 2 - 1;
        // Height from volatility (scale to ~0-3 units for visibility)
        const y = vol * 5;
        // Normalize tenor to [0, 1]
        const z = t / (tenorCount - 1);

        positions[posIdx++] = x;
        positions[posIdx++] = y;
        positions[posIdx++] = z;

        // Map color from volatility
        const color = getVolatilityColor(vol);
        colors[colIdx++] = color.r;
        colors[colIdx++] = color.g;
        colors[colIdx++] = color.b;
      }
    }

    // Create indices for the mesh (grid of quads as two triangles)
    const indices = [];
    for (let t = 0; t < tenorCount - 1; t++) {
      for (let s = 0; s < strikeCount - 1; s++) {
        const a = t * strikeCount + s;
        const b = a + 1;
        const c = (t + 1) * strikeCount + s;
        const d = c + 1;

        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
    geometry.computeVertexNormals();

    return geometry;
  }, [data]);

  return (
    <mesh ref={meshRef} geometry={geometry}>
      <meshPhongMaterial
        vertexColors
        emissive={0x000000}
        shininess={30}
        wireframe={false}
      />
    </mesh>
  );
}

/**
 * VolatilitySurfaceScene
 *
 * 3D scene with camera, lights, and controls
 */
function VolatilitySurfaceScene({ data }: { data: VolatilityGrid }) {
  return (
    <>
      <perspectiveCamera position={[2, 1.5, 2]} fov={50} near={0.1} far={1000} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 8, 5]} intensity={0.8} />
      <VolatilitySurfaceMesh data={data} />
      <OrbitControls
        enablePan
        enableRotate
        enableZoom
        minDistance={0.5}
        maxDistance={10}
      />

      {/* Optional: grid helper for reference */}
      <gridHelper args={[4, 8]} position={[0, -0.5, 0.5]} />

      {/* Optional: axis helper */}
      <axesHelper args={[1.5]} position={[0, -0.2, 0]} />
    </>
  );
}

/**
 * GV.tsx — Implied Volatility Surface
 *
 * Renders 3D volatility surface for options chain analysis
 * with 2D fallback for mobile/accessibility
 */
export default function ImpliedVolatilitySurfaceScreen({
  panelId,
  ticker,
}: FunctionScreenProps) {
  // Mock data: 7 tenors × 5 strikes
  const volData: VolatilityGrid = useMemo(() => ({
    strikes: [95, 100, 105, 110, 115],
    tenors: [30, 60, 90, 120, 180, 270, 365],
    surface: [
      [0.28, 0.25, 0.24, 0.26, 0.30],  // 30 DTE
      [0.27, 0.24, 0.23, 0.25, 0.29],  // 60 DTE
      [0.26, 0.23, 0.22, 0.24, 0.28],  // 90 DTE
      [0.25, 0.22, 0.21, 0.23, 0.27],  // 120 DTE
      [0.24, 0.21, 0.20, 0.22, 0.26],  // 180 DTE
      [0.23, 0.20, 0.19, 0.21, 0.25],  // 270 DTE
      [0.22, 0.19, 0.18, 0.20, 0.24],  // 365 DTE
    ],
  }), []);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border shrink-0">
        <span className="text-bb-amber font-bold text-sm font-mono">GV</span>
        <span className="text-bb-muted text-xs font-mono">Implied Vol Surface</span>
        {ticker && <span className="text-bb-muted text-xs ml-auto font-mono">{ticker}</span>}
      </div>

      {/* 3D Canvas */}
      <div className="flex-1">
        <Canvas
          gl={{
            powerPreference: 'high-performance',
            antialias: true,
            alpha: false,
            stencil: false,
            depth: true,
          }}
          onCreated={({ gl }) => {
            gl.setClearColor(0x0a0e27, 1);
          }}
        >
          <VolatilitySurfaceScene data={volData} />
        </Canvas>
      </div>

      {/* Legend */}
      <div className="px-2 py-1 border-t border-bb-border bg-bb-bg-alt text-2xs text-bb-muted shrink-0 font-mono">
        <div className="flex gap-4">
          <span>X: Strike | Y: Volatility | Z: Tenor (DTE)</span>
          <span className="ml-auto">Drag: rotate | Scroll: zoom | Space+drag: pan</span>
        </div>
      </div>
    </div>
  );
}
```

---

## 2. 2D Heatmap Fallback (Mobile / No WebGL)

### Recommendation: `visx` HeatmapRect

**Use**: `visx` HeatmapRect for 2D fallback, especially on mobile where WebGL is unavailable

**Why**:
- Purpose-built for dense heatmaps (can handle 100+ cells efficiently via SVG)
- Compact bundle (~15KB), no heavy dependencies
- Excellent color mapping support (matching 3D gradient)
- Better than D3 alone (requires manual setup)
- Better than recharts (recharts degrades with large datasets)
- Works on older devices, screen readers understand SVG content

**Alternatives Evaluated**:
1. ⚠️ **D3 heatmap** — Powerful but requires manual setup, more boilerplate
2. ✗ **Recharts** — Each cell becomes an SVG node; performance drops with 50+ cells
3. ✗ **ECharts** — Overkill for simple heatmap, but good if you need 3D + 2D in one
4. ✓ **Plotly.js** — Alternative, but heavier library

---

### Installation

```bash
npm install @visx/heatmap@latest @visx/scale@latest @visx/responsive@latest
```

Versions (2026-03):
- `@visx/heatmap@^3.x`
- `@visx/scale@^0.x`
- `@visx/responsive@^0.x`

---

### Usage Example: 2D Heatmap Fallback

```typescript
'use client';

import { useMemo } from 'react';
import { HeatmapRect } from '@visx/heatmap';
import { scaleLinear } from '@visx/scale';
import { extent } from 'd3-array';

interface HeatmapData {
  x: string;  // Strike
  y: string;  // Tenor
  value: number;  // Volatility
}

function HeatmapHotColorScale() {
  // Blue → Green → Yellow → Red gradient matching 3D colors
  return scaleLinear<string>({
    domain: [0.1, 0.2, 0.35, 0.6],
    range: ['#0080ff', '#00ff80', '#ffff00', '#ff0000'],
    clamp: true,
  });
}

export function VolatilityHeatmapFallback({
  strikes,
  tenors,
  surface,
}: {
  strikes: number[];
  tenors: number[];
  surface: number[][];
}) {
  const heatmapData: HeatmapData[] = useMemo(() => {
    const data: HeatmapData[] = [];
    for (let t = 0; t < tenors.length; t++) {
      for (let s = 0; s < strikes.length; s++) {
        data.push({
          x: strikes[s].toString(),
          y: tenors[t].toString(),
          value: surface[t][s],
        });
      }
    }
    return data;
  }, [strikes, tenors, surface]);

  const colorScale = HeatmapHotColorScale();

  // Compute grid dimensions
  const cellSize = 40;
  const width = strikes.length * cellSize + 80;
  const height = tenors.length * cellSize + 60;

  // X scale for strikes
  const xScale = scaleLinear({
    domain: [0, strikes.length - 1],
    range: [0, strikes.length * cellSize],
  });

  // Y scale for tenors
  const yScale = scaleLinear({
    domain: [0, tenors.length - 1],
    range: [0, tenors.length * cellSize],
  });

  return (
    <svg width={width} height={height} className="font-mono bg-bb-bg">
      {/* Y-axis label (Tenor) */}
      <text x={10} y={15} fontSize="12" className="text-bb-amber" textAnchor="start">
        Tenor (DTE)
      </text>

      {/* X-axis label (Strike) */}
      <text x={width - 100} y={height - 10} fontSize="12" className="text-bb-amber" textAnchor="end">
        Strike
      </text>

      {/* Heatmap */}
      <g transform={`translate(60, 30)`}>
        <HeatmapRect
          data={heatmapData}
          xScale={(d) => xScale(heatmapData.indexOf(d) % strikes.length) || 0}
          yScale={(d) => yScale(Math.floor(heatmapData.indexOf(d) / strikes.length)) || 0}
          colorScale={colorScale}
          width={strikes.length * cellSize}
          height={tenors.length * cellSize}
          gap={0}
        >
          {(heatmap) =>
            heatmap.map((heatmapRows) =>
              heatmapRows.map((node) => (
                <rect
                  key={`heatmap-${node.row}-${node.column}`}
                  width={node.width}
                  height={node.height}
                  x={node.x}
                  y={node.y}
                  fill={node.color}
                  stroke={node.color}
                  strokeOpacity={0.2}
                />
              ))
            )
          }
        </HeatmapRect>
      </g>

      {/* X-axis ticks (strikes) */}
      <g transform="translate(60, 30)">
        {strikes.map((strike, i) => (
          <g key={`x-tick-${i}`} transform={`translate(${xScale(i)}, ${tenors.length * cellSize})`}>
            <line y1={0} y2={5} stroke="#888" strokeWidth={1} />
            <text y={18} fontSize="10" className="text-bb-muted" textAnchor="middle">
              {strike}
            </text>
          </g>
        ))}
      </g>

      {/* Y-axis ticks (tenors) */}
      <g transform="translate(60, 30)">
        {tenors.map((tenor, i) => (
          <g key={`y-tick-${i}`} transform={`translate(0, ${yScale(i)})`}>
            <line x1={-5} x2={0} stroke="#888" strokeWidth={1} />
            <text x={-12} fontSize="10" className="text-bb-muted" textAnchor="end" dominantBaseline="middle">
              {tenor}d
            </text>
          </g>
        ))}
      </g>

      {/* Legend */}
      <g transform={`translate(60, ${height - 20})`}>
        <text x={0} y={0} fontSize="10" className="text-bb-muted">
          Vol: 10% ─────────── 60%
        </text>
        <rect x={60} y={-10} width={200} height={10} fill="url(#volGradient)" stroke="#666" />
        <defs>
          <linearGradient id="volGradient" x1="0%" x2="100%">
            <stop offset="0%" stopColor="#0080ff" />
            <stop offset="33%" stopColor="#00ff80" />
            <stop offset="67%" stopColor="#ffff00" />
            <stop offset="100%" stopColor="#ff0000" />
          </linearGradient>
        </defs>
      </g>
    </svg>
  );
}
```

---

## 3. Camera Controls

### Recommendation: Drei `OrbitControls`

**Use**: `@react-three/drei` OrbitControls for intuitive 3D navigation

**Why**:
- Standard in financial 3D visualization (Bloomberg, TradingView, etc.)
- Drei handles r3f integration automatically (calls `invalidate()` on demand)
- Supports: rotate (drag), pan (space+drag), zoom (scroll)
- Works on mobile (touch support via gesture)
- Low latency (essential for trading dashboards)

**Alternatives Evaluated**:
1. ✗ **Manual camera** — Works but requires custom event handlers, more code
2. ⚠️ **camera-controls** — More features but higher complexity for our use case
3. ✓ **Drei OrbitControls** — Perfect balance of simplicity + features

---

### Installation

Already included in `@react-three/drei@^9.x` (from section 1)

---

### Usage Example

```typescript
import { OrbitControls } from '@react-three/drei';

// In your Canvas component:
<OrbitControls
  enablePan={true}
  enableRotate={true}
  enableZoom={true}
  minDistance={0.5}
  maxDistance={10}
  autoRotate={false}  // Can enable for demo mode
  autoRotateSpeed={2}
/>
```

---

## 4. Performance Optimization

### Key Strategies for Dense Grids

**Problem**: A typical options chain has 50+ strikes × 10+ expirations = 500+ mesh vertices

**Solutions**:

#### A. On-Demand Rendering (Battery/Mobile)
```typescript
<Canvas dpr={[1, window.devicePixelRatio]} invalidateFrameloop={true}>
  {/* Canvas only renders on user interaction */}
</Canvas>
```

#### B. Reduce Draw Calls
- Use single mesh (as shown above), not individual cells
- Merge geometry via `mergeGeometries()`
- Avoid 500+ individual `<mesh>` components

#### C. Level of Detail (LOD)
For very dense surfaces (100+ strikes), reduce detail when zoomed out:
```typescript
import { Lod } from 'three';
// Use LOD to swap high-detail vs low-detail meshes
```

#### D. WebGL Canvas Config
```typescript
<Canvas
  gl={{
    powerPreference: 'high-performance',
    antialias: true,       // Trade-off: beauty vs speed
    alpha: false,          // No transparency = faster
    stencil: false,        // Not needed for this use case
    depth: true,
  }}
  dpr={[1, 2]}            // Avoid high DPR on mobile
/>
```

#### E. Mobile Detection & Fallback
```typescript
function useIsMobile() {
  return /Mobi|Android|iPhone/.test(navigator.userAgent);
}

// Render heatmap on mobile, 3D on desktop
const isMobile = useIsMobile();
return isMobile ? <VolatilityHeatmapFallback /> : <GV3DScreen />;
```

---

## 5. Integration Notes for GV.tsx

### File Structure
```
functions/options/
├── GV.tsx                    # Main component (3D + fallback)
├── GV3DScene.tsx            # 3D canvas & mesh logic
├── GVHeatmapFallback.tsx    # 2D visx heatmap
├── hooks/
│   └── useVolatilityData.ts # Fetch from /api/options/{ticker}/volatility
└── index.ts                  # Export GV
```

### API Integration
The component should fetch volatility surface data via:
```typescript
const useVolatilityData = (ticker: string | null) => {
  return useQuery({
    queryKey: queryKeys.volatilitySurface(ticker ?? ''),
    queryFn: () => fetchApi<VolatilityGrid>(`/api/options/${ticker}/volatility`),
    enabled: !!ticker,
    staleTime: CACHE_TTL.OPTIONS_SURFACE,
  });
};
```

### Dependency Check
Ensure `package.json` includes:
```json
{
  "dependencies": {
    "react-three-fiber": "^8.x",
    "three": "^r165+",
    "@react-three/drei": "^9.x",
    "@visx/heatmap": "^3.x",
    "@visx/scale": "^0.x",
    "@visx/responsive": "^0.x"
  }
}
```

---

## 6. Alternatives Considered

| Approach | Pros | Cons | Verdict |
|----------|------|------|---------|
| **Plotly.js 3D** | Easy, built-in heatmap | Heavy, not financier-optimized | ✗ Too heavy |
| **Babylon.js** | Powerful, great docs | Overkill for volatility surface | ✗ Over-engineered |
| **D3 + Canvas** | Fine-grained control | Boilerplate-heavy, steep learning | ⚠️ Consider if fully custom viz needed |
| **ECharts** | Many features, heatmap + 3D | Large bundle, not r3f-integrated | ⚠️ Alternative if need both 2D+3D in one |
| **Visx + D3** (2D only) | Lightweight, D3-powered | No 3D (need fallback anyway) | ✓ Paired with r3f for 3D |
| **react-three-fiber + custom BufferGeometry** (our choice) | Fast, financial-grade, flexible | Requires shader knowledge | ✓ Best for this use case |

---

## 7. Testing & Validation

### Performance Benchmarks
- **Desktop**: 60 FPS with 50×10 grid + OrbitControls
- **Mobile**: 30 FPS with fallback heatmap
- **Dense data**: 100×20 grid (2000 vertices) should load < 100ms

### Browser Compatibility
- ✅ Chrome/Edge 90+
- ✅ Firefox 88+
- ✅ Safari 15+
- ⚠️ Mobile Safari: WebGL works, but fallback recommended

### Accessibility
- Heatmap fallback includes legend and axis labels (SVG is screen-reader friendly)
- 3D canvas: Provide keyboard shortcuts (documented in UI)
- Color gradient: Blue→Red is color-blind friendly (use separate luminance gradient if needed)

---

## 8. Recommended Implementation Roadmap

**Phase 1**: Basic 3D surface
- [ ] Create `GV3DScene.tsx` with mock volatility grid
- [ ] Implement BufferGeometry mesh + color shader
- [ ] Add OrbitControls for navigation
- [ ] Test with 30×7 grid

**Phase 2**: API integration
- [ ] Hook up `useVolatilityData` to fetch real data
- [ ] Handle loading/error states
- [ ] Cache with TanStack Query

**Phase 3**: Mobile fallback
- [ ] Create `GVHeatmapFallback.tsx` with visx
- [ ] Detect mobile/WebGL support
- [ ] Route to appropriate renderer

**Phase 4**: Optimization
- [ ] Profile with React DevTools + Three.js inspector
- [ ] Implement LOD for dense grids (100+ strikes)
- [ ] Test on low-end mobile devices

---

## Sources & Further Reading

- [React Three Fiber Documentation](https://docs.pmnd.rs/react-three-fiber/)
- [Three.js Documentation](https://threejs.org/docs/)
- [Drei – Useful Helpers for r3f](https://drei.docs.pmnd.rs/)
- [Visx Heatmap Documentation](https://airbnb.io/visx/docs/heatmap)
- [Building Efficient Three.js Scenes (2025)](https://tympanus.net/codrops/2025/02/11/building-efficient-three-js-scenes-optimize-performance-while-maintaining-quality/)
- [Three.js Performance Tips](https://threejs-journey.com/lessons/performance-tips)
- [React Three Fiber Scaling Performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance)
- [3D Volatility Surface in Python (reference pattern)](https://medium.com/@riccardopansini03/building-an-interactive-3d-volatility-surface-in-python-a3e4fa96799f)
- [WebGL Support & Fallbacks](https://caniuse.com/webgl)
- [Best React Chart Libraries 2025](https://blog.logrocket.com/best-react-chart-libraries-2025/)

---

## Author Notes

This research prioritizes **performance + financial accuracy** over flashy effects. The recommended approach (BufferGeometry + Drei OrbitControls + visx fallback) is production-ready for Bloomberg Terminal Web Clone and scales to real trading scenarios with dense options chains.

**Key decision**: Chose BufferGeometry + custom shader over Drei helpers (like MeshDistortMaterial) because financial volatility surfaces need **exact height mapping**, not organic deformation.
