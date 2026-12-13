import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import {
  CAMERA_PRESETS,
  SEAT_COLORS,
  clampCameraToHall,
} from '../lib/auditorium3DLayout.js';
import {
  createAcousticWoodPBR,
  createCreamPlasterPBR,
  createMarbleFloorPBR,
  createVelvetCarpetPBR,
  createSeatFabricPBR,
  createAcousticCeilingPBR,
} from '../lib/auditoriumTextures.js';

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function createDynamicLedTexture(stageConfig) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const preset = stageConfig?.event_preset || 'awards';
  const paletteMap = {
    awards: ['#1a0730', '#481466', '#e6b85c'],
    dance: ['#12062e', '#3e1678', '#ec4899'],
    singing: ['#091334', '#1a3f9e', '#38bdf8'],
    cultural: ['#2f0d16', '#69240f', '#f59e0b'],
    college: ['#0e1f33', '#1a368a', '#facc15'],
    ceremony: ['#20092d', '#581c87', '#e6b85c'],
    public: ['#162230', '#0c3f4d', '#facc15'],
  };
  const [c1, c2, accent] = paletteMap[preset] || paletteMap.awards;

  const grad = ctx.createLinearGradient(0, 0, 1024, 512);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.52, c2);
  grad.addColorStop(1, c1);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle LED pixel matrix scanlines for realism
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 1024, 1);
  }

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 26, 26, 972, 460, 20);
  ctx.stroke();

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  drawRoundedRect(ctx, 232, 58, 560, 44, 22);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('MAA MAJHIGARIANI ENTERTAINMENT TRUST PRESENTS', 512, 87);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText((stageConfig?.event_title || 'RAYAGADA TALENTED AWARDS').slice(0, 44), 512, 224, 910);

  ctx.fillStyle = '#e2d7f0';
  ctx.font = '23px sans-serif';
  ctx.fillText((stageConfig?.event_subtitle || 'Biju Patnaik Auditorium, Rayagada, Odisha').slice(0, 68), 512, 294, 890);

  ctx.fillStyle = accent;
  drawRoundedRect(ctx, 322, 355, 380, 54, 27);
  ctx.fill();
  ctx.fillStyle = '#180726';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(stageConfig?.event_date_label || 'LIVE STAGE EVENT', 512, 390);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoundedBoxGeo(width, height, depth, radius = 0.03) {
  const shape = new THREE.Shape();
  const hw = width / 2 - radius;
  const hh = height / 2 - radius;
  shape.moveTo(-hw, -hh - radius);
  shape.lineTo(hw, -hh - radius);
  shape.quadraticCurveTo(hw + radius, -hh - radius, hw + radius, -hh);
  shape.lineTo(hw + radius, hh);
  shape.quadraticCurveTo(hw + radius, hh + radius, hw, hh + radius);
  shape.lineTo(-hw, hh + radius);
  shape.quadraticCurveTo(-hw - radius, hh + radius, -hw - radius, hh);
  shape.lineTo(-hw - radius, -hh);
  shape.quadraticCurveTo(-hw - radius, -hh - radius, -hw, -hh - radius);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, depth - radius * 2),
    bevelEnabled: true,
    bevelThickness: radius,
    bevelSize: radius,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

function normalizeExtrudeUVs(geo, axisU = 'x', axisV = 'y') {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const spanU = Math.max(1e-4, bb.max[axisU] - bb.min[axisU]);
  const spanV = Math.max(1e-4, bb.max[axisV] - bb.min[axisV]);
  const idxU = axisU === 'x' ? 0 : axisU === 'y' ? 1 : 2;
  const idxV = axisV === 'x' ? 0 : axisV === 'y' ? 1 : 2;
  for (let i = 0; i < pos.count; i++) {
    const valU = idxU === 0 ? pos.getX(i) : idxU === 1 ? pos.getY(i) : pos.getZ(i);
    const valV = idxV === 0 ? pos.getX(i) : idxV === 1 ? pos.getY(i) : pos.getZ(i);
    uv.setXY(i, (valU - bb.min[axisU]) / spanU, (valV - bb.min[axisV]) / spanV);
  }
  uv.needsUpdate = true;
}

function createErgonomicBackGeo(width = 0.38, height = 0.54, depth = 0.075, bevel = 0.018) {
  const hw = width / 2 - bevel;
  const hh = height / 2 - bevel;
  const waist = hw * 0.9;
  const crown = hh + 0.022;
  const shape = new THREE.Shape();
  shape.moveTo(-waist, -hh);
  shape.quadraticCurveTo(0, -hh - 0.008, waist, -hh);
  shape.quadraticCurveTo(hw + bevel * 0.2, 0, hw, hh - 0.04);
  shape.quadraticCurveTo(hw, hh, hw * 0.62, crown * 0.98);
  shape.quadraticCurveTo(0, crown + 0.014, -hw * 0.62, crown * 0.98);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - 0.04);
  shape.quadraticCurveTo(-hw - bevel * 0.2, 0, -waist, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.016, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geo.center();
  normalizeExtrudeUVs(geo, 'x', 'y');
  return geo;
}

function createRearShellGeo(width = 0.405, height = 0.56, depth = 0.024, bevel = 0.008) {
  return createErgonomicBackGeo(width, height, depth, bevel);
}

function createWaterfallSeatGeo(width = 0.39, height = 0.092, depth = 0.4, bevel = 0.016) {
  // Draw ZY side profile in XY (+x_shape maps to front -Z after rotateY(PI/2))
  const hd = depth / 2 - bevel;
  const hh = height / 2 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-hd, -hh + 0.008);
  shape.lineTo(hd - 0.055, -hh);
  shape.quadraticCurveTo(hd, -hh, hd, -hh + 0.025);
  shape.quadraticCurveTo(hd, hh + 0.004, hd - 0.06, hh + 0.012);
  shape.quadraticCurveTo(0, hh - 0.006, -hd + 0.02, hh + 0.01);
  shape.quadraticCurveTo(-hd, hh + 0.008, -hd, -hh + 0.008);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.04, width - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geo.rotateY(Math.PI / 2);
  geo.center();
  normalizeExtrudeUVs(geo, 'x', 'z');
  return geo;
}

function StageLedScreen({ stageConfig, accentColor }) {
  const [posterTex, setPosterTex] = useState(null);
  const fallbackTex = useMemo(() => createDynamicLedTexture(stageConfig), [
    stageConfig?.event_preset,
    stageConfig?.event_title,
    stageConfig?.event_subtitle,
    stageConfig?.event_date_label,
  ]);

  useEffect(() => {
    const url = String(stageConfig?.led_poster_url || '').trim();
    if (!url) {
      setPosterTex(null);
      return undefined;
    }
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      url,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        setPosterTex(tex);
      },
      undefined,
      () => {
        if (!cancelled) setPosterTex(null);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [stageConfig?.led_poster_url]);

  const activeTex = posterTex || fallbackTex;

  return (
    <group position={[0, 4.15, -19.22]}>
      {/* Recessed Dark Steel Truss Frame */}
      <mesh position={[0, 0, -0.09]}>
        <boxGeometry args={[8.2, 4.42, 0.16]} />
        <meshStandardMaterial color="#181920" metalness={0.68} roughness={0.34} />
      </mesh>
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[7.9, 4.14, 0.04]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.28} metalness={0.4} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[7.64, 3.9]} />
        <meshStandardMaterial
          map={activeTex}
          emissive="#ffffff"
          emissiveMap={activeTex}
          emissiveIntensity={0.42}
          roughness={0.35}
        />
      </mesh>
    </group>
  );
}

function FramedWallWindow({ position, rotY = 0, width = 1.75, height = 2.45, tint = '#1c3b63' }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* Dark Powder-Coated Aluminum Outer Frame */}
      <mesh position={[0, 0, 0.01]}>
        <boxGeometry args={[width + 0.14, height + 0.14, 0.08]} />
        <meshStandardMaterial color="#1e242d" metalness={0.65} roughness={0.32} />
      </mesh>
      {/* Reflective Tinted Glass Pane */}
      <mesh position={[0, 0, 0.055]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial
          color={tint}
          emissive="#0f294a"
          emissiveIntensity={0.18}
          metalness={0.78}
          roughness={0.12}
        />
      </mesh>
      {/* Horizontal & Vertical Mullion Bars */}
      <mesh position={[0, 0, 0.065]}>
        <boxGeometry args={[width + 0.02, 0.045, 0.03]} />
        <meshStandardMaterial color="#1c222b" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, height * 0.25, 0.065]}>
        <boxGeometry args={[width + 0.02, 0.035, 0.025]} />
        <meshStandardMaterial color="#1c222b" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.065]}>
        <boxGeometry args={[0.045, height + 0.02, 0.03]} />
        <meshStandardMaterial color="#1c222b" metalness={0.6} roughness={0.35} />
      </mesh>
    </group>
  );
}

function WallSpeaker({ position, rotY = 0 }) {
  return (
    <group position={position} rotation={[0.26, rotY, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.42, 0.66, 0.36]} />
        <meshStandardMaterial color="#16171c" roughness={0.48} metalness={0.28} />
      </mesh>
      {/* Front Acoustic Grille */}
      <mesh position={[0, 0, 0.188]}>
        <boxGeometry args={[0.36, 0.56, 0.02]} />
        <meshStandardMaterial color="#272932" metalness={0.55} roughness={0.55} />
      </mesh>
      {/* Wall Mounting Bracket */}
      <mesh position={[0, 0.12, -0.22]}>
        <boxGeometry args={[0.12, 0.28, 0.12]} />
        <meshStandardMaterial color="#333640" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  );
}

function WallFan({ position, rotY = 0 }) {
  const bladesRef = useRef(null);
  useFrame((_state, delta) => {
    if (bladesRef.current) bladesRef.current.rotation.z += delta * 5.0;
  });
  return (
    <group position={position} rotation={[0.18, rotY, 0]}>
      <mesh>
        <cylinderGeometry args={[0.035, 0.045, 0.24]} />
        <meshStandardMaterial color="#3f434d" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.08, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.24, 0.012, 10, 28]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.25} />
      </mesh>
      <group ref={bladesRef} position={[0, 0.08, 0.14]}>
        <mesh>
          <boxGeometry args={[0.41, 0.055, 0.008]} />
          <meshStandardMaterial color="#d1d5db" metalness={0.35} roughness={0.4} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <boxGeometry args={[0.41, 0.055, 0.008]} />
          <meshStandardMaterial color="#d1d5db" metalness={0.35} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

function StageDecorations({ accentColor, carpetColor, carpetPBR, woodPBR }) {
  return (
    <group>
      {/* Textured Velvet Carpet Center Stage Surface */}
      <mesh position={[0, 1.165, -16.8]} receiveShadow>
        <boxGeometry args={[21.4, 0.03, 6.25]} />
        <meshStandardMaterial
          map={carpetPBR.map}
          bumpMap={carpetPBR.bumpMap}
          bumpScale={0.018}
          color={carpetColor}
          roughness={0.92}
        />
      </mesh>

      {/* Subtle Gold Carpet Edge Trim Along Stage Front Lip */}
      <mesh position={[0, 1.18, -13.68]}>
        <boxGeometry args={[21.4, 0.02, 0.08]} />
        <meshStandardMaterial color={accentColor} metalness={0.45} roughness={0.35} />
      </mesh>

      {/* Floral Garland Along Front Stage Lip */}
      {Array.from({ length: 28 }).map((_, idx) => {
        const gx = -9.6 + idx * 0.71;
        return (
          <mesh key={idx} position={[gx, 1.24, -13.68]}>
            <sphereGeometry args={[0.11, 10, 10]} />
            <meshStandardMaterial color={idx % 2 === 0 ? accentColor : '#d97706'} roughness={0.78} />
          </mesh>
        );
      })}

      {/* 4 Stage Floor Monitor Wedge Speakers */}
      {[-5.5, -1.9, 1.9, 5.5].map((mx, i) => (
        <group key={i} position={[mx, 1.31, -14.2]} rotation={[0.42, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.72, 0.3, 0.46]} />
            <meshStandardMaterial color="#18191f" roughness={0.55} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.64, 0.36]} />
            <meshStandardMaterial color="#272930" metalness={0.5} roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Wooden Speaker Podium on Stage Right */}
      <group position={[6.8, 1.16, -15.0]}>
        <mesh position={[0, 0.62, 0]} castShadow>
          <boxGeometry args={[0.68, 1.24, 0.56]} />
          <meshStandardMaterial map={woodPBR.map} bumpMap={woodPBR.bumpMap} bumpScale={0.02} roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.28, 0.05]} rotation={[-0.2, 0, 0]}>
          <boxGeometry args={[0.76, 0.06, 0.62]} />
          <meshStandardMaterial color="#784b22" roughness={0.42} />
        </mesh>
        <mesh position={[0, 0.92, 0.3]}>
          <boxGeometry args={[0.64, 0.12, 0.07]} />
          <meshStandardMaterial color={accentColor} roughness={0.72} />
        </mesh>
        <mesh position={[0, 1.44, 0.02]}>
          <cylinderGeometry args={[0.012, 0.012, 0.3]} />
          <meshStandardMaterial color="#27272a" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>

      {/* Center Performance Mic Stand */}
      <group position={[0, 1.16, -15.4]}>
        <mesh position={[0, 0.025, 0]}>
          <cylinderGeometry args={[0.16, 0.18, 0.04]} />
          <meshStandardMaterial color="#18181c" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <cylinderGeometry args={[0.014, 0.018, 1.5]} />
          <meshStandardMaterial color="#d4d4d8" metalness={0.88} roughness={0.18} />
        </mesh>
        <mesh position={[0, 1.54, 0]}>
          <sphereGeometry args={[0.038, 12, 12]} />
          <meshStandardMaterial color="#27272a" metalness={0.75} roughness={0.3} />
        </mesh>
      </group>

      {/* Main Front PA Speaker Stacks */}
      {[-9.8, 9.8].map((sx, idx) => (
        <group key={idx} position={[sx, 1.16, -15.2]}>
          <mesh position={[0, 0.75, 0]} castShadow>
            <boxGeometry args={[0.92, 1.5, 0.75]} />
            <meshStandardMaterial color="#16171c" roughness={0.55} metalness={0.25} />
          </mesh>
          <mesh position={[0, 1.95, 0]} castShadow>
            <boxGeometry args={[0.8, 0.85, 0.65]} />
            <meshStandardMaterial color="#1e2028" roughness={0.5} metalness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Decorative Side Event Standees Flanking LED Wall */}
      {[-5.1, -4.35, 4.35, 5.1].map((bx, i) => (
        <mesh key={i} position={[bx, 2.3, -18.5]} castShadow>
          <boxGeometry args={[0.66, 2.25, 0.06]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? accentColor : '#6d28d9'}
            emissive={accentColor}
            emissiveIntensity={0.14}
            roughness={0.45}
          />
        </mesh>
      ))}

      {/* Front VIP Guest Tables with White Tablecloths */}
      {[-2.8, 0, 2.8].map((tx, i) => (
        <group key={i} position={[tx, 0.0, -13.0]}>
          <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.45, 0.84, 0.62]} />
            <meshStandardMaterial color="#e8eaed" roughness={0.85} />
          </mesh>
          <mesh position={[-0.3, 0.92, 0]}>
            <cylinderGeometry args={[0.036, 0.036, 0.16]} />
            <meshStandardMaterial color="#7dd3fc" transparent opacity={0.65} roughness={0.1} metalness={0.2} />
          </mesh>
          <mesh position={[0.3, 0.92, 0]}>
            <cylinderGeometry args={[0.036, 0.036, 0.16]} />
            <meshStandardMaterial color="#7dd3fc" transparent opacity={0.65} roughness={0.1} metalness={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function BijuPatnaikArchitecture({ stageConfig }) {
  const woodPBR = useMemo(() => createAcousticWoodPBR(), []);
  const plasterPBR = useMemo(() => createCreamPlasterPBR(), []);
  const floorPBR = useMemo(() => createMarbleFloorPBR(), []);
  const carpetPBR = useMemo(() => createVelvetCarpetPBR(), []);
  const ceilingPBR = useMemo(() => createAcousticCeilingPBR(), []);

  const themePalette = {
    royal_gold: { accent: '#e6b85c', carpet: '#881322' },
    neon_purple: { accent: '#c084fc', carpet: '#701a32' },
    crimson_classic: { accent: '#dc2626', carpet: '#881322' },
    tribal_heritage: { accent: '#d97706', carpet: '#7c1229' },
  }[stageConfig?.decoration_theme || 'royal_gold'] || { accent: '#e6b85c', carpet: '#881322' };

  const mood = stageConfig?.lighting_mood || 'awards_night';
  const ambientIntensity = mood === 'daylight' ? 0.62 : mood === 'warm_hall' ? 0.48 : mood === 'concert' ? 0.28 : 0.38;
  const keyIntensity = mood === 'daylight' ? 1.55 : mood === 'warm_hall' ? 1.3 : mood === 'concert' ? 0.85 : 1.15;
  const spotColor = mood === 'concert' ? '#d8b4fe' : '#fff0d4';

  return (
    <group>
      {/* Local Procedural Reflections (zero external HDR CDN requests) */}
      <Environment resolution={256} frames={1} environmentIntensity={0.42}>
        <Lightformer form="rect" intensity={2.2} color="#fff5e0" scale={[18, 28, 1]} position={[0, 10, -2]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={0.9} color="#ffe3ba" scale={[28, 5, 1]} position={[-11, 5, -2]} rotation={[0, Math.PI / 2, 0]} />
        <Lightformer form="rect" intensity={0.9} color="#ffe3ba" scale={[28, 5, 1]} position={[11, 5, -2]} rotation={[0, -Math.PI / 2, 0]} />
        <Lightformer form="rect" intensity={0.8} color="#93c5fd" scale={[8, 4, 1]} position={[0, 4, -18]} />
      </Environment>

      {/* Architectural Hemisphere & Realistic Three-Point Hall Illumination */}
      <hemisphereLight args={['#fff5e4', '#5c4b3b', ambientIntensity]} />
      <directionalLight
        position={[4.5, 10.2, 5.5]}
        intensity={keyIntensity}
        color="#fff3dc"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      />
      <pointLight position={[0, 9.5, 2]} intensity={keyIntensity * 14} distance={26} decay={1.6} color="#fff1d6" />
      <pointLight position={[0, 9.4, -11]} intensity={keyIntensity * 18} distance={28} decay={1.6} color={spotColor} />
      <pointLight position={[-6, 6.2, -14]} intensity={11} distance={18} decay={1.7} color={themePalette.accent} />
      <pointLight position={[6, 6.2, -14]} intensity={11} distance={18} decay={1.7} color={themePalette.accent} />
      <pointLight position={[0, 8.6, 12.2]} intensity={keyIntensity * 11} distance={20} decay={1.6} color="#fff3db" />
      {/* Balcony Underside Soffit Downlights */}
      {[-7.5, -2.5, 2.5, 7.5].map((lx, idx) => (
        <pointLight key={idx} position={[lx, 3.4, 10.6]} intensity={2.4} distance={7.5} decay={2} color="#ffdfad" />
      ))}

      {/* Polished Vitrified Cream Marble Hall Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[24.2, 36.8]} />
        <meshStandardMaterial
          map={floorPBR.map}
          roughnessMap={floorPBR.roughnessMap}
          roughness={0.82}
          metalness={0.04}
        />
      </mesh>

      {/* Main Audience Stepped Concrete Tier Platforms (Plaster/Marble Textured) */}
      <mesh position={[0, 0.35, 2.2]} receiveShadow>
        <boxGeometry args={[21.4, 0.7, 13.8]} />
        <meshStandardMaterial map={plasterPBR.map} bumpMap={plasterPBR.bumpMap} bumpScale={0.01} color="#cfc4b6" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.9, 6.0]} receiveShadow>
        <boxGeometry args={[21.4, 1.8, 7.6]} />
        <meshStandardMaterial map={plasterPBR.map} bumpMap={plasterPBR.bumpMap} bumpScale={0.01} color="#c7bcad" roughness={0.8} />
      </mesh>

      {/* Front Stage Apron Slab & Dark Skirting Trim */}
      <mesh position={[0, 0.58, -16.8]} receiveShadow>
        <boxGeometry args={[23.8, 1.16, 6.6]} />
        <meshStandardMaterial map={floorPBR.map} roughnessMap={floorPBR.roughnessMap} roughness={0.65} color="#ebe4d9" />
      </mesh>
      <mesh position={[0, 0.08, -13.48]}>
        <boxGeometry args={[23.8, 0.16, 0.08]} />
        <meshStandardMaterial color="#332b24" roughness={0.6} />
      </mesh>

      {/* Front Center & Side Stage Stairs + Stainless Handrails */}
      {[-1.5, 0, 1.5].map((sx, i) => (
        <mesh key={i} position={[sx, 0.55 - i * 0.16, -13.2 - i * 0.25]}>
          <boxGeometry args={[4.4, 0.28, 0.5]} />
          <meshStandardMaterial map={floorPBR.map} color="#e5ded4" roughness={0.55} />
        </mesh>
      ))}
      {[-10.6, 10.6].map((rx, idx) => (
        <group key={idx} position={[rx, 0.58, -13.1]}>
          <mesh>
            <boxGeometry args={[1.6, 1.12, 1.4]} />
            <meshStandardMaterial map={plasterPBR.map} color="#dcd3c6" roughness={0.65} />
          </mesh>
          <mesh position={[idx === 0 ? -0.7 : 0.7, 0.92, -0.1]} rotation={[0.45, 0, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 1.9]} />
            <meshStandardMaterial color="#d4d4d8" metalness={0.88} roughness={0.16} />
          </mesh>
        </group>
      ))}

      {/* Back Stage Acoustic Wood Wall & Dual Blue Upper Clerestory Windows */}
      <mesh position={[0, 5.4, -20.0]}>
        <boxGeometry args={[24.2, 10.8, 0.2]} />
        <meshStandardMaterial map={plasterPBR.map} bumpMap={plasterPBR.bumpMap} bumpScale={0.015} roughness={0.85} />
      </mesh>
      <mesh position={[0, 4.4, -19.86]}>
        <boxGeometry args={[12.8, 8.6, 0.12]} />
        <meshStandardMaterial map={woodPBR.map} bumpMap={woodPBR.bumpMap} bumpScale={0.032} roughness={0.55} />
      </mesh>
      {[-6.2, 6.2].map((wx, idx) => (
        <FramedWallWindow key={idx} position={[wx, 7.6, -19.86]} width={2.35} height={2.95} tint="#1e40af" />
      ))}

      <StageLedScreen stageConfig={stageConfig} accentColor={themePalette.accent} />
      <StageDecorations
        accentColor={themePalette.accent}
        carpetColor={themePalette.carpet}
        carpetPBR={carpetPBR}
        woodPBR={woodPBR}
      />

      {/* LEFT & RIGHT AUDITORIUM WALLS */}
      {[-12.0, 12.0].map((wallX, sideIdx) => {
        const inward = sideIdx === 0 ? 1 : -1;
        const rotY = sideIdx === 0 ? Math.PI / 2 : -Math.PI / 2;
        return (
          <group key={sideIdx}>
            {/* Full Cream Textured Plaster Wall */}
            <mesh position={[wallX, 5.4, -2.0]} rotation={[0, rotY, 0]} receiveShadow>
              <planeGeometry args={[36.8, 10.8]} />
              <meshStandardMaterial map={plasterPBR.map} bumpMap={plasterPBR.bumpMap} bumpScale={0.016} roughness={0.86} />
            </mesh>
            {/* Warm Ribbed Teak Acoustic Lower Paneling */}
            <mesh position={[wallX + inward * 0.05, 2.0, -2.0]} rotation={[0, rotY, 0]} receiveShadow>
              <planeGeometry args={[36.6, 4.0]} />
              <meshStandardMaterial map={woodPBR.map} bumpMap={woodPBR.bumpMap} bumpScale={0.034} roughness={0.56} />
            </mesh>
            {/* Wooden Wainscot Top Cap Trim */}
            <mesh position={[wallX + inward * 0.09, 4.02, -2.0]}>
              <boxGeometry args={[0.14, 0.1, 36.6]} />
              <meshStandardMaterial color="#71441c" roughness={0.48} />
            </mesh>
            {/* Cantilevered Upper Side Gallery Shelf & Blue-Grey Cornice Trim */}
            <mesh position={[wallX + inward * 0.8, 4.25, -2.0]} castShadow receiveShadow>
              <boxGeometry args={[1.6, 0.38, 24.5]} />
              <meshStandardMaterial map={plasterPBR.map} bumpMap={plasterPBR.bumpMap} bumpScale={0.012} roughness={0.82} />
            </mesh>
            <mesh position={[wallX + inward * 1.56, 4.42, -2.0]}>
              <boxGeometry args={[0.14, 0.14, 24.5]} />
              <meshStandardMaterial color="#475569" metalness={0.45} roughness={0.4} />
            </mesh>
            {/* Upper Gallery Stainless Top Rail & Glass Balustrade */}
            <mesh position={[wallX + inward * 1.54, 4.9, -2.0]}>
              <boxGeometry args={[0.04, 0.86, 24.5]} />
              <meshStandardMaterial color="#94a3b8" transparent opacity={0.22} metalness={0.7} roughness={0.12} />
            </mesh>
            <mesh position={[wallX + inward * 1.54, 5.34, -2.0]}>
              <boxGeometry args={[0.06, 0.05, 24.5]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.18} />
            </mesh>
            {/* Tall Framed Rectangular Lower Windows */}
            {[-9.5, -4.5, 0.5, 5.5].map((wz, wi) => (
              <FramedWallWindow
                key={wi}
                position={[wallX + inward * 0.08, 2.35, wz]}
                rotY={rotY}
                width={1.65}
                height={2.38}
                tint="#173252"
              />
            ))}
            {/* Side Access Exit Doors with Steel Hardware */}
            <group position={[wallX + inward * 0.08, 1.4, -14.2]} rotation={[0, rotY, 0]}>
              <mesh>
                <boxGeometry args={[2.08, 2.88, 0.08]} />
                <meshStandardMaterial color="#1f2937" roughness={0.45} metalness={0.35} />
              </mesh>
              <mesh position={[0, 0.45, 0.05]}>
                <planeGeometry args={[1.35, 0.9]} />
                <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.15} />
              </mesh>
              <mesh position={[0, -0.1, 0.06]}>
                <boxGeometry args={[1.5, 0.06, 0.05]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
              </mesh>
            </group>
            {/* Wall-Mounted Trapezoidal PA Speakers & Oscillating Fans */}
            {[-12.5, -5.5, 1.5].map((sz, si) => (
              <group key={si}>
                <WallSpeaker position={[wallX + inward * 0.3, 3.65, sz]} rotY={rotY} />
                <WallFan position={[wallX + inward * 0.26, 3.35, sz + 1.2]} rotY={rotY} />
              </group>
            ))}
            {/* Architectural Plaster Pilaster Columns & Warm Wall Uplight Sconces */}
            {[-11.0, -4.0, 3.0].map((px, pi) => (
              <group key={pi} position={[wallX + inward * 0.35, 7.2, px]}>
                <mesh castShadow>
                  <boxGeometry args={[0.62, 4.6, 0.92]} />
                  <meshStandardMaterial map={plasterPBR.map} bumpMap={plasterPBR.bumpMap} bumpScale={0.014} color="#dfd0ba" roughness={0.84} />
                </mesh>
                <pointLight position={[inward * 0.72, 0.25, 0]} intensity={3.2} distance={7.5} decay={2} color="#ffcc85" />
              </group>
            ))}
          </group>
        );
      })}

      {/* ELEVATED REAR BALCONY STRUCTURE */}
      <group>
        <mesh position={[0, 4.18, 12.7]} castShadow receiveShadow>
          <boxGeometry args={[23.8, 0.44, 7.0]} />
          <meshStandardMaterial map={plasterPBR.map} bumpMap={plasterPBR.bumpMap} bumpScale={0.014} roughness={0.82} />
        </mesh>
        <mesh position={[0, 3.72, 9.4]}>
          <boxGeometry args={[23.8, 0.56, 0.46]} />
          <meshStandardMaterial map={plasterPBR.map} color="#efe6d5" roughness={0.78} />
        </mesh>
        {/* Cream Concrete Pillars + Horizontal Brushed Stainless Steel Rails + Smoked Glass */}
        {[-10.2, -6.8, -3.4, 0, 3.4, 6.8, 10.2].map((px, pi) => (
          <mesh key={pi} position={[px, 4.78, 9.3]} castShadow>
            <boxGeometry args={[0.45, 0.88, 0.24]} />
            <meshStandardMaterial map={plasterPBR.map} color="#ede4d3" roughness={0.78} />
          </mesh>
        ))}
        {[4.55, 4.82, 5.1].map((ry, ri) => (
          <mesh key={ri} position={[0, ry, 9.3]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.025, 0.025, 23.4]} />
            <meshStandardMaterial color="#d4d4d8" metalness={0.88} roughness={0.18} />
          </mesh>
        ))}
        <mesh position={[0, 4.78, 9.32]}>
          <boxGeometry args={[23.4, 0.65, 0.03]} />
          <meshStandardMaterial color="#94a3b8" transparent opacity={0.16} metalness={0.75} roughness={0.12} />
        </mesh>
        <mesh position={[0, 4.55, 12.6]} receiveShadow>
          <boxGeometry args={[23.4, 0.42, 3.1]} />
          <meshStandardMaterial map={plasterPBR.map} color="#d2c7b7" roughness={0.8} />
        </mesh>
        {/* Rear Wall & Framed Control/Projection Booth */}
        <mesh position={[0, 5.4, 16.2]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[24.2, 10.8]} />
          <meshStandardMaterial map={plasterPBR.map} bumpMap={plasterPBR.bumpMap} bumpScale={0.015} roughness={0.86} />
        </mesh>
        <FramedWallWindow position={[0, 7.4, 16.12]} rotY={Math.PI} width={2.85} height={1.4} tint="#111827" />
      </group>

      {/* PERFORATED SUSPENDED GRID CEILING WITH RECESSED WARM LED LIGHTS */}
      <mesh position={[0, 10.65, -2.0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[24.2, 36.8]} />
        <meshStandardMaterial
          map={ceilingPBR.map}
          emissive="#fff7e2"
          emissiveMap={ceilingPBR.emissiveMap}
          emissiveIntensity={0.65}
          roughness={0.85}
        />
      </mesh>
    </group>
  );
}

function InstancedAuditoriumSeats({
  seats3D,
  selectedCodes,
  hoveredCode,
  onHoverSeat,
  onSelectSeat,
}) {
  const cushionRef = useRef(null);
  const panRef = useRef(null);
  const backRef = useRef(null);
  const shellRef = useRef(null);
  const armLeftRef = useRef(null);
  const armRightRef = useRef(null);
  const legLeftRef = useRef(null);
  const legRightRef = useRef(null);

  const fabricPBR = useMemo(() => createSeatFabricPBR(), []);
  const cushionGeo = useMemo(() => createWaterfallSeatGeo(0.39, 0.095, 0.4, 0.016), []);
  const panGeo = useMemo(() => createRoundedBoxGeo(0.395, 0.026, 0.37, 0.008), []);
  const backGeo = useMemo(() => createErgonomicBackGeo(0.38, 0.54, 0.075, 0.018), []);
  const shellGeo = useMemo(() => createRearShellGeo(0.405, 0.56, 0.024, 0.008), []);
  const armGeo = useMemo(() => createRoundedBoxGeo(0.044, 0.045, 0.34, 0.014), []);
  const legGeo = useMemo(() => createRoundedBoxGeo(0.036, 0.5, 0.055, 0.008), []);

  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorTmp = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const cMesh = cushionRef.current;
    const pMesh = panRef.current;
    const bMesh = backRef.current;
    const sMesh = shellRef.current;
    const aL = armLeftRef.current;
    const aR = armRightRef.current;
    const lL = legLeftRef.current;
    const lR = legRightRef.current;
    if (!cMesh || !pMesh || !bMesh || !sMesh || !aL || !aR || !lL || !lR) return;

    dummy.rotation.order = 'YXZ';

    seats3D.forEach((seat, i) => {
      const [x, y, z] = seat.position3D;
      const yaw = seat.yaw || 0;
      const scaleW = seat.isSofa ? 1.32 : 1.0;
      const armOffset = 0.214 * scaleW;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      const placePart = (mesh, lx, ly, lz, pitch = 0, sx = 1, sy = 1, sz = 1) => {
        dummy.position.set(
          x + lx * cosY + lz * sinY,
          y + ly,
          z - lx * sinY + lz * cosY
        );
        dummy.rotation.set(pitch, yaw, 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      };

      // Sculpted Waterfall Cushion & Dark Molded Seat Pan
      placePart(cMesh, 0, 0.375, -0.015, 0.045, scaleW, 1, 1);
      placePart(pMesh, 0, 0.322, 0.005, 0.045, scaleW, 1, 1);

      // Ergonomic Contoured Velvet Backrest & Satin-Black Molded ABS Rear Shell
      const backScaleY = seat.isSofa ? 1.06 : 1.0;
      placePart(bMesh, 0, 0.685, 0.162, 0.16, scaleW, backScaleY, 1);
      placePart(sMesh, 0, 0.692, 0.205, 0.16, scaleW, backScaleY, 1);

      // Left & Right Padded Armrests + Dual Steel Floor Stanchion Legs
      placePart(aL, -armOffset, 0.505, 0.01, 0.02, 1, 1, 1);
      placePart(aR, armOffset, 0.505, 0.01, 0.02, 1, 1, 1);
      placePart(lL, -armOffset, 0.25, 0.03, 0, 1, 1, 1);
      placePart(lR, armOffset, 0.25, 0.03, 0, 1, 1, 1);

      let hex = SEAT_COLORS.available;
      if (seat.effective_status === 'unavailable') hex = SEAT_COLORS.unavailable;
      else if (seat.effective_status === 'booked') hex = SEAT_COLORS.booked;
      else if (selectedSet.has(seat.seat_code)) hex = SEAT_COLORS.selected;
      else if (seat.effective_status === 'reserved') hex = SEAT_COLORS.reserved;

      if (hoveredCode === seat.seat_code && hex === SEAT_COLORS.available) {
        hex = '#249452';
      }

      colorTmp.set(hex);
      cMesh.setColorAt(i, colorTmp);
      bMesh.setColorAt(i, colorTmp);
    });

    [cMesh, pMesh, bMesh, sMesh, aL, aR, lL, lR].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });
    if (cMesh.instanceColor) cMesh.instanceColor.needsUpdate = true;
    if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
  }, [seats3D, selectedSet, hoveredCode, dummy, colorTmp]);

  const handlePointerClick = (e) => {
    e.stopPropagation();
    const id = e.instanceId;
    if (id !== undefined && seats3D[id]) {
      onSelectSeat?.(seats3D[id]);
    }
  };

  const handlePointerMove = (e) => {
    e.stopPropagation();
    const id = e.instanceId;
    if (id !== undefined && seats3D[id]) {
      document.body.style.cursor = 'pointer';
      onHoverSeat?.(seats3D[id]);
    }
  };

  const handlePointerOut = () => {
    document.body.style.cursor = 'auto';
    onHoverSeat?.(null);
  };

  if (!seats3D.length) return null;

  return (
    <group>
      {/* Velvet Sculpted Seat Cushions */}
      <instancedMesh
        ref={cushionRef}
        args={[cushionGeo, null, seats3D.length]}
        onClick={handlePointerClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          map={fabricPBR.map}
          bumpMap={fabricPBR.bumpMap}
          bumpScale={0.022}
          roughness={0.9}
          metalness={0.0}
          sheen={0.55}
          sheenRoughness={0.78}
          sheenColor="#ffffff"
        />
      </instancedMesh>

      {/* Dark Under-Seat Molded Pans */}
      <instancedMesh ref={panRef} args={[panGeo, null, seats3D.length]} castShadow>
        <meshStandardMaterial color="#14151b" roughness={0.48} metalness={0.22} />
      </instancedMesh>

      {/* Velvet Ergonomic Contoured Backrests */}
      <instancedMesh
        ref={backRef}
        args={[backGeo, null, seats3D.length]}
        onClick={handlePointerClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          map={fabricPBR.map}
          bumpMap={fabricPBR.bumpMap}
          bumpScale={0.022}
          roughness={0.9}
          metalness={0.0}
          sheen={0.55}
          sheenRoughness={0.78}
          sheenColor="#ffffff"
        />
      </instancedMesh>

      {/* Satin-Black ABS Molded Rear Outer Back-Shells */}
      <instancedMesh
        ref={shellRef}
        args={[shellGeo, null, seats3D.length]}
        onClick={handlePointerClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#13141a" roughness={0.36} metalness={0.18} />
      </instancedMesh>

      {/* Left & Right Matte Armrest Pads */}
      <instancedMesh ref={armLeftRef} args={[armGeo, null, seats3D.length]} castShadow>
        <meshStandardMaterial color="#181920" roughness={0.42} metalness={0.22} />
      </instancedMesh>
      <instancedMesh ref={armRightRef} args={[armGeo, null, seats3D.length]} castShadow>
        <meshStandardMaterial color="#181920" roughness={0.42} metalness={0.22} />
      </instancedMesh>

      {/* Dual Dark Steel Side Floor Stanchion Legs */}
      <instancedMesh ref={legLeftRef} args={[legGeo, null, seats3D.length]} castShadow>
        <meshStandardMaterial color="#20222b" metalness={0.72} roughness={0.34} />
      </instancedMesh>
      <instancedMesh ref={legRightRef} args={[legGeo, null, seats3D.length]} castShadow>
        <meshStandardMaterial color="#20222b" metalness={0.72} roughness={0.34} />
      </instancedMesh>

      {/* Warm Gold Selection Floor Halo Rings */}
      {seats3D
        .filter((s) => selectedSet.has(s.seat_code))
        .map((s) => (
          <mesh
            key={s.seat_code}
            position={[s.position3D[0], s.position3D[1] + 0.04, s.position3D[2]]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.24, 0.3, 24]} />
            <meshBasicMaterial color="#fde047" />
          </mesh>
        ))}
    </group>
  );
}

function CameraController({
  presetKey,
  presetTrigger,
  viewSeat,
  isAndroid,
}) {
  const controlsRef = useRef(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.position));
  const desiredTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.target));
  const animating = useRef(true);

  useEffect(() => {
    if (viewSeat) {
      const eye = new THREE.Vector3(...viewSeat.eyePos);
      const stageTarget = new THREE.Vector3(...viewSeat.lookAt);
      const dir = stageTarget.clone().sub(eye).normalize();
      desiredPos.current.copy(eye);
      desiredTarget.current.copy(eye).addScaledVector(dir, 0.25);
      animating.current = true;
    } else {
      const p = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.overview;
      desiredPos.current.set(...p.position);
      desiredTarget.current.set(...p.target);
      animating.current = true;
    }
  }, [presetKey, presetTrigger, viewSeat]);

  useFrame((_state, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;

    if (animating.current) {
      const k = 5.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredPos.current.x, k, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredPos.current.y, k, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredPos.current.z, k, delta);
      ctrl.target.x = THREE.MathUtils.damp(ctrl.target.x, desiredTarget.current.x, k, delta);
      ctrl.target.y = THREE.MathUtils.damp(ctrl.target.y, desiredTarget.current.y, k, delta);
      ctrl.target.z = THREE.MathUtils.damp(ctrl.target.z, desiredTarget.current.z, k, delta);

      if (camera.position.distanceTo(desiredPos.current) < 0.04) {
        camera.position.copy(desiredPos.current);
        ctrl.target.copy(desiredTarget.current);
        animating.current = false;
      }
      ctrl.update();
    } else if (!viewSeat) {
      clampCameraToHall(camera.position);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={!viewSeat}
      enableZoom={!viewSeat}
      rotateSpeed={isAndroid ? 0.65 : 0.75}
      minDistance={viewSeat ? 0.22 : 2.5}
      maxDistance={viewSeat ? 0.28 : 28.0}
      minPolarAngle={viewSeat ? Math.PI * 0.28 : 0.12}
      maxPolarAngle={viewSeat ? Math.PI * 0.66 : Math.PI * 0.49}
      onStart={() => {
        animating.current = false;
      }}
    />
  );
}

export default function AuditoriumScene3D({
  seats3D,
  selectedCodes,
  hoveredCode,
  onHoverSeat,
  onSelectSeat,
  stageConfig,
  presetKey,
  presetTrigger,
  viewSeat,
  isAndroid,
}) {
  return (
    <>
      <color attach="background" args={['#140d1b']} />
      <fog attach="fog" args={['#1c1424', 34, 62]} />

      <BijuPatnaikArchitecture stageConfig={stageConfig} />

      <InstancedAuditoriumSeats
        seats3D={seats3D}
        selectedCodes={selectedCodes}
        hoveredCode={hoveredCode}
        onHoverSeat={onHoverSeat}
        onSelectSeat={onSelectSeat}
      />

      <CameraController
        presetKey={presetKey}
        presetTrigger={presetTrigger}
        viewSeat={viewSeat}
        isAndroid={isAndroid}
      />
    </>
  );
}
