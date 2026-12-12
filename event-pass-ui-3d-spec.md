# Global Event Pass — UI Color Audit, Design System & 3D Specification

## 1. UI Color Audit & Foundation Guidelines

A UI color audit ensures visual consistency, WCAG accessibility compliance, and clear visual hierarchy across mobile and desktop screens.

### Audit Checklist & Standards
* **Inventory & Tokenization:** Consolidate near-duplicate hex codes into named semantic design tokens.
* **Semantic Roles:** Map colors strictly to Surfaces (`#F4F5F7`, `#FFFFFF`), Primary Actions (`#181A1F`), and Dynamic Event Accents.
* **Contrast & Accessibility:** Maintain a minimum **4.5:1** contrast ratio for normal body text and **3:1** for large headings and UI icons (WCAG AA/AAA).
* **60-30-10 Balance:**
  * **60% Neutral Canvas:** Soft off-white background (`#F4F5F7`)
  * **30% Secondary Surfaces:** Pure white cards (`#FFFFFF`) and frosted glass (`rgba(255, 255, 255, 0.65)`)
  * **10% Accent & CTA:** High-contrast charcoal buttons (`#181A1F`) paired with subtle event-specific 3D rim lighting

---

## 2. Base Monochrome UI Tokens

| Token Name | Hex / Value | Functional Role & WCAG Contrast |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F4F5F7` | Main application canvas background |
| `--bg-surface` | `#FFFFFF` | Cards, input fields, and navigation panels |
| `--bg-glass` | `rgba(255, 255, 255, 0.65)` | Frosted 3D containers (`backdrop-filter: blur(16px)`) |
| `--text-primary` | `#181A1F` | Headings & primary labels (**16.8:1** on white — AAA) |
| `--text-secondary` | `#5E6472` | Dates, venues, and subtitles (**5.8:1** on white — AA) |
| `--btn-primary` | `#181A1F` | Solid charcoal pill CTAs (`#FFFFFF` label) |
| `--border-subtle` | `#E2E5EC` | 1px card strokes, dividers, and input outlines |

---

## 3. Event-Specific 3D Accent Palettes

To keep the interface refined and scannable, keep UI surfaces monochrome and apply dynamic color strictly to **3D rim lighting, frosted glass refraction, and category badge pills**:

### NVIDIA GTC (AI & Deep Learning)
* **3D Rim Light & Glow:** `#76B900` (NVIDIA Signal Green at 25% opacity)
* **Category Badge Pill:** `#EEF7E0` background with `#3B5E00` text (**7.4:1** contrast)

### Q2B Quantum Computing Conference
* **3D Rim Light & Glow:** `#3B82F6` (Cryogenic Electric Blue) + `#D97706` (Gold dilution-refrigerator coil accents)
* **Category Badge Pill:** `#EFF6FF` background with `#1D4ED8` text (**6.7:1** contrast)

### NeurIPS AI Conference
* **3D Rim Light & Glow:** `#7C3AED` (Neural Violet)
* **Category Badge Pill:** `#F3E8FF` background with `#5B21B6` text (**8.2:1** contrast)

### IEEE Quantum Week (QCE)
* **3D Rim Light & Glow:** `#0EA5E9` (Quantum Cyan)
* **Category Badge Pill:** `#E0F2FE` background with `#0369A1` text (**6.1:1** contrast)

---

## 4. Recommended 3D & Animation Libraries

### Mobile Tech Stack
| Framework | Recommended 3D Library | UI Micro-Animation Library |
| :--- | :--- | :--- |
| **React Native / Expo** | `@splinetool/react-native` or React Three Fiber (`expo-gl`) | React Native Reanimated + Rive |
| **Flutter** | `spline_flutter` or `flutter_cube` (`.glb`) | Rive (`rive` package) |
| **Native iOS (Swift)** | Spline iOS Runtime (Metal) or RealityKit | Rive iOS / Lottie |
| **Native Android (Kotlin)** | Google Filament / SceneView | Rive Android / Lottie |

### Desktop / Web Tech Stack
* **3D Rendering:** **React Three Fiber** (`@react-three/fiber` + `@react-three/drei`) or **Spline** (`@splinetool/react-spline`).
* **UI Transitions:** **Framer Motion** (`framer-motion`) for smooth shared-element tab transitions (`layoutId`) and card hover states.

---

## 5. Screen-by-Screen 3D Model & Motion Spec

1. **Login & Sign Up Screens:**
   * **3D Object:** Brushed-aluminum ticket ring / floating frosted-glass ID pass.
   * **Animation:** Continuous slow Y-axis rotation (`0.2 rad/s`) with subtle cursor/gyroscope parallax.
2. **Home / Discover Screen:**
   * **3D Object:** Interactive GPU / Quantum dilution-refrigerator pedestal inside the hero banner.
   * **Animation:** Smooth mouse-follow tilt (`MathUtils.lerp`) and dynamic rim-light color transitions when switching featured events.
3. **Event Details & Booking Screen:**
   * **3D Object:** Central conference stage/qubit monument + floating metallic ticket tier icon.
   * **Animation:** Subtle vertical float (`Float` amplitude `0.4`) and interactive tier highlight on selection.
4. **My Tickets / Digital Pass Screen:**
   * **3D Object:** Interactive frosted-glass VIP lanyard pass (`MeshPhysicalMaterial` with `transmission: 0.85`, `roughness: 0.15`, `ior: 1.45`).
   * **Animation:** 3D card tilt on pointer hover/drag with dynamic specular sheen.

---

## 6. Sample Implementation (React Three Fiber)

```tsx
import React from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Float, ContactShadows } from '@react-three/drei';

type EventKey = 'nvidia' | 'quantum' | 'neurips';

const EVENT_ACCENTS: Record<EventKey, string> = {
  nvidia: '#76B900',
  quantum: '#3B82F6',
  neurips: '#7C3AED',
};

interface EventHero3DProps {
  eventKey?: EventKey;
  children: React.ReactNode;
}

export function EventHero3D({ eventKey = 'quantum', children }: EventHero3DProps) {
  const accentColor = EVENT_ACCENTS[eventKey];

  return (
    <Canvas camera={{ position: [0, 0, 5], fov: 40 }}>
      <ambientLight intensity={0.7} color="#ffffff" />
      {/* Dynamic rim light matching the active AI or Quantum conference */}
      <spotLight position={[4, 5, 3]} intensity={2.5} color={accentColor} />
      <Float speed={1.8} rotationIntensity={0.3} floatIntensity={0.4}>
        {children}
      </Float>
      <ContactShadows position={[0, -1.4, 0]} opacity={0.25} blur={2.4} />
      <Environment preset="studio" />
    </Canvas>
  );
}
```
