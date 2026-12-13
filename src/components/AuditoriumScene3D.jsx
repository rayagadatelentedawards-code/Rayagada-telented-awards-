import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import {
  CAMERA_PRESETS,
  SEAT_COLORS,
  clampCameraToHall,
} from '../lib/auditorium3DLayout.js';

function createWoodPanelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c89b66';
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 24) {
    ctx.fillStyle = x % 48 === 0 ? '#be8f59' : '#cea36f';
    ctx.fillRect(x, 0, 22, 512);
    ctx.fillStyle = 'rgba(78, 48, 20, 0.22)';
    ctx.fillRect(x + 21, 0, 3, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCeilingGridTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eef1f4';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#cbd2da';
  ctx.lineWidth = 3;
  const step = 64;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  // Recessed warm LED ceiling fixtures on alternating tiles
  for (let gx = 32; gx < 512; gx += 128) {
    for (let gy = 32; gy < 512; gy += 128) {
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, 18);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, '#fff6d8');
      grad.addColorStop(1, 'rgba(255, 240, 200, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, 18, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMarbleFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#dfd5c8';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(130, 114, 96, 0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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
    awards: ['#240a42', '#5b1b7c', '#f7d277'],
    dance: ['#14083a', '#4c1d95', '#f472b6'],
    singing: ['#0b163c', '#1d4ed8', '#38bdf8'],
    cultural: ['#38101c', '#7c2d12', '#fbbf24'],
    college: ['#11253a', '#1e40af', '#fde047'],
    ceremony: ['#2a0b38', '#6b21a8', '#f7d277'],
    public: ['#1c2838', '#0f4c5c', '#fcd34d'],
  };
  const [c1, c2, accent] = paletteMap[preset] || paletteMap.awards;

  const grad = ctx.createLinearGradient(0, 0, 1024, 512);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.55, c2);
  grad.addColorStop(1, c1);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle geometric stage beams
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.moveTo(120, 512);
  ctx.lineTo(390, 0);
  ctx.lineTo(480, 0);
  ctx.lineTo(250, 512);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(900, 512);
  ctx.lineTo(630, 0);
  ctx.lineTo(540, 0);
  ctx.lineTo(770, 512);
  ctx.fill();

  // Outer gold frame
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  drawRoundedRect(ctx, 24, 24, 976, 464, 24);
  ctx.stroke();

  // Top organizer pill
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  drawRoundedRect(ctx, 220, 56, 584, 48, 24);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('MAA MAJHIGARIANI ENTERTAINMENT TRUST PRESENTS', 512, 87);

  // Title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px Georgia, serif';
  const title = (stageConfig?.event_title || 'RAYAGADA TALENTED AWARDS').slice(0, 44);
  ctx.fillText(title, 512, 225, 920);

  // Subtitle
  ctx.fillStyle = '#ede3f7';
  ctx.font = '24px sans-serif';
  const sub = (stageConfig?.event_subtitle || 'Biju Patnaik Auditorium, Rayagada, Odisha').slice(0, 68);
  ctx.fillText(sub, 512, 295, 900);

  // Date & status badge
  ctx.fillStyle = accent;
  drawRoundedRect(ctx, 312, 355, 400, 58, 29);
  ctx.fill();
  ctx.fillStyle = '#19062a';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(stageConfig?.event_date_label || 'LIVE STAGE EVENT', 512, 392);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
    <group position={[0, 4.15, -19.2]}>
      {/* LED Outer Metal Cabinet */}
      <mesh position={[0, 0, -0.09]}>
        <boxGeometry args={[8.1, 4.35, 0.16]} />
        <meshStandardMaterial color="#18181f" metalness={0.55} roughness={0.4} />
      </mesh>
      {/* LED Accent Glow Frame */}
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[7.86, 4.12, 0.05]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.45} />
      </mesh>
      {/* LED Video Wall Surface */}
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[7.6, 3.88]} />
        <meshStandardMaterial
          map={activeTex}
          emissive="#ffffff"
          emissiveMap={activeTex}
          emissiveIntensity={0.55}
          roughness={0.28}
        />
      </mesh>
    </group>
  );
}

function WallSpeaker({ position, rotY = 0 }) {
  return (
    <group position={position} rotation={[0.25, rotY, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.42, 0.64, 0.36]} />
        <meshStandardMaterial color="#18181c" roughness={0.55} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0, 0.19]}>
        <planeGeometry args={[0.35, 0.54]} />
        <meshStandardMaterial color="#27272f" roughness={0.7} />
      </mesh>
    </group>
  );
}

function WallFan({ position, rotY = 0 }) {
  const bladesRef = useRef(null);
  useFrame((_state, delta) => {
    if (bladesRef.current) bladesRef.current.rotation.z += delta * 5.2;
  });
  return (
    <group position={position} rotation={[0.18, rotY, 0]}>
      <mesh>
        <cylinderGeometry args={[0.04, 0.05, 0.25]} />
        <meshStandardMaterial color="#52525b" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.08, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.24, 0.015, 8, 24]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
      </mesh>
      <group ref={bladesRef} position={[0, 0.08, 0.14]}>
        <mesh>
          <boxGeometry args={[0.42, 0.06, 0.01]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <boxGeometry args={[0.42, 0.06, 0.01]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
      </group>
    </group>
  );
}

function StageDecorations({ accentColor, carpetColor }) {
  return (
    <group>
      {/* Red Carpet Center Stage Surface */}
      <mesh position={[0, 1.16, -16.8]} receiveShadow>
        <boxGeometry args={[21.2, 0.03, 6.2]} />
        <meshStandardMaterial color={carpetColor} roughness={0.88} />
      </mesh>

      {/* Floral Garland Along Front Stage Lip */}
      {Array.from({ length: 24 }).map((_, idx) => {
        const gx = -9.4 + idx * 0.81;
        return (
          <mesh key={idx} position={[gx, 1.24, -13.68]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial color={idx % 2 === 0 ? accentColor : '#f97316'} roughness={0.6} />
          </mesh>
        );
      })}

      {/* 4 Stage Floor Monitor Wedge Speakers (matching photos) */}
      {[-5.5, -1.9, 1.9, 5.5].map((mx, i) => (
        <mesh key={i} position={[mx, 1.32, -14.2]} rotation={[0.45, 0, 0]} castShadow>
          <boxGeometry args={[0.72, 0.34, 0.48]} />
          <meshStandardMaterial color="#16161b" roughness={0.5} metalness={0.25} />
        </mesh>
      ))}

      {/* Wooden Speaker Podium on Stage Right */}
      <group position={[6.8, 1.16, -15.0]}>
        <mesh position={[0, 0.62, 0]} castShadow>
          <boxGeometry args={[0.68, 1.24, 0.56]} />
          <meshStandardMaterial color="#8b5a2b" roughness={0.55} />
        </mesh>
        <mesh position={[0, 1.28, 0.05]} rotation={[-0.2, 0, 0]}>
          <boxGeometry args={[0.76, 0.06, 0.62]} />
          <meshStandardMaterial color="#a16227" roughness={0.45} />
        </mesh>
        {/* Podium Floral Garland */}
        <mesh position={[0, 0.92, 0.3]}>
          <boxGeometry args={[0.64, 0.14, 0.08]} />
          <meshStandardMaterial color={accentColor} roughness={0.6} />
        </mesh>
        {/* Podium Mic Gooseneck */}
        <mesh position={[0, 1.44, 0.02]}>
          <cylinderGeometry args={[0.015, 0.015, 0.3]} />
          <meshStandardMaterial color="#1e1e24" metalness={0.7} />
        </mesh>
      </group>

      {/* Center Performance Mic Stand */}
      <group position={[0, 1.16, -15.4]}>
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.18, 0.2, 0.05]} />
          <meshStandardMaterial color="#18181c" metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <cylinderGeometry args={[0.018, 0.022, 1.5]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.54, 0]}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshStandardMaterial color="#27272a" metalness={0.7} />
        </mesh>
      </group>

      {/* Main Front PA Speaker Stacks (Left & Right stage corners) */}
      {[-9.8, 9.8].map((sx, idx) => (
        <group key={idx} position={[sx, 1.16, -15.2]}>
          <mesh position={[0, 0.75, 0]} castShadow>
            <boxGeometry args={[0.92, 1.5, 0.75]} />
            <meshStandardMaterial color="#15151a" roughness={0.55} />
          </mesh>
          <mesh position={[0, 1.95, 0]} castShadow>
            <boxGeometry args={[0.8, 0.85, 0.65]} />
            <meshStandardMaterial color="#1d1d24" roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Decorative Side Event Standees Flanking LED Wall */}
      {[-5.1, -4.3, 4.3, 5.1].map((bx, i) => (
        <mesh key={i} position={[bx, 2.3, -18.5]} castShadow>
          <boxGeometry args={[0.68, 2.25, 0.08]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? accentColor : '#7c3aed'}
            emissive={accentColor}
            emissiveIntensity={0.2}
            roughness={0.4}
          />
        </mesh>
      ))}

      {/* Front VIP Guest Tables with White Tablecloths (foreground reference photo) */}
      {[-2.8, 0, 2.8].map((tx, i) => (
        <group key={i} position={[tx, 0.0, -13.0]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[1.45, 0.84, 0.62]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.85} />
          </mesh>
          <mesh position={[-0.3, 0.92, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.16]} />
            <meshStandardMaterial color="#38bdf8" transparent opacity={0.75} />
          </mesh>
          <mesh position={[0.3, 0.92, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.16]} />
            <meshStandardMaterial color="#38bdf8" transparent opacity={0.75} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function BijuPatnaikArchitecture({ stageConfig }) {
  const woodTex = useMemo(() => createWoodPanelTexture(), []);
  const ceilingTex = useMemo(() => createCeilingGridTexture(), []);
  const floorTex = useMemo(() => createMarbleFloorTexture(), []);

  const themePalette = {
    royal_gold: { accent: '#f7d277', carpet: '#991b2b' },
    neon_purple: { accent: '#c084fc', carpet: '#7f1d32' },
    crimson_classic: { accent: '#ef4444', carpet: '#991b1b' },
    tribal_heritage: { accent: '#f59e0b', carpet: '#881337' },
  }[stageConfig?.decoration_theme || 'royal_gold'] || { accent: '#f7d277', carpet: '#991b2b' };

  const mood = stageConfig?.lighting_mood || 'awards_night';
  const ambientIntensity = mood === 'daylight' ? 1.15 : mood === 'warm_hall' ? 0.95 : mood === 'concert' ? 0.55 : 0.78;
  const ceilingLightIntensity = mood === 'daylight' ? 2.2 : mood === 'warm_hall' ? 1.7 : mood === 'concert' ? 0.85 : 1.35;
  const spotColor = mood === 'concert' ? '#d8b4fe' : '#fff3d6';

  return (
    <group>
      {/* Architectural & Event Lighting */}
      <ambientLight intensity={ambientIntensity} color="#fff7eb" />
      <directionalLight position={[4, 10, 6]} intensity={ceilingLightIntensity * 0.55} color="#fff3dc" castShadow />
      <pointLight position={[0, 9.6, 2]} intensity={ceilingLightIntensity * 18} distance={28} color="#fff1d6" />
      <pointLight position={[0, 9.6, -11]} intensity={ceilingLightIntensity * 22} distance={28} color={spotColor} />
      <pointLight position={[-6, 6.2, -14]} intensity={14} distance={18} color={themePalette.accent} />
      <pointLight position={[6, 6.2, -14]} intensity={14} distance={18} color={themePalette.accent} />
      <pointLight position={[0, 8.6, 12.2]} intensity={ceilingLightIntensity * 14} distance={20} color="#fff3db" />

      {/* Main Cream Marble Hall Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[24.2, 36.8]} />
        <meshStandardMaterial map={floorTex} roughness={0.35} />
      </mesh>

      {/* Main Audience Stepped Tier Platforms (Lower -> Mid Arena -> Top Arena -> Artists Terraces) */}
      <mesh position={[0, 0.35, 2.2]} receiveShadow>
        <boxGeometry args={[21.4, 0.7, 13.8]} />
        <meshStandardMaterial color="#cfc4b4" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.9, 6.0]} receiveShadow>
        <boxGeometry args={[21.4, 1.8, 7.6]} />
        <meshStandardMaterial color="#c9bdac" roughness={0.6} />
      </mesh>
      {/* Front Stage Apron Slab */}
      <mesh position={[0, 0.58, -16.8]} receiveShadow>
        <boxGeometry args={[23.8, 1.16, 6.6]} />
        <meshStandardMaterial color="#e5ded4" roughness={0.4} />
      </mesh>
      {/* Front Center & Side Stage Stairs */}
      {[-1.5, 0, 1.5].map((sx, i) => (
        <mesh key={i} position={[sx, 0.55 - i * 0.16, -13.2 - i * 0.25]}>
          <boxGeometry args={[4.4, 0.28, 0.5]} />
          <meshStandardMaterial color="#e7e0d6" roughness={0.45} />
        </mesh>
      ))}
      {[-10.6, 10.6].map((rx, idx) => (
        <group key={idx} position={[rx, 0.58, -13.1]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[1.6, 1.12, 1.4]} />
            <meshStandardMaterial color="#dcd3c6" roughness={0.5} />
          </mesh>
          <mesh position={[idx === 0 ? -0.7 : 0.7, 0.92, -0.1]} rotation={[0.45, 0, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 1.9]} />
            <meshStandardMaterial color="#d4d4d8" metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Back Stage Acoustic Wood Wall & Dual Blue Upper Clerestory Windows */}
      <mesh position={[0, 5.4, -20.0]}>
        <boxGeometry args={[24.2, 10.8, 0.2]} />
        <meshStandardMaterial color="#e8dcc8" roughness={0.8} />
      </mesh>
      <mesh position={[0, 4.4, -19.86]}>
        <boxGeometry args={[12.8, 8.6, 0.12]} />
        <meshStandardMaterial map={woodTex} roughness={0.55} />
      </mesh>
      {[-6.2, 6.2].map((wx, idx) => (
        <group key={idx} position={[wx, 7.6, -19.8]}>
          <mesh>
            <boxGeometry args={[2.3, 2.9, 0.12]} />
            <meshStandardMaterial color="#1d4ed8" emissive="#2563eb" emissiveIntensity={0.25} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.07]}>
            <boxGeometry args={[2.42, 0.08, 0.04]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0, 0, 0.07]}>
            <boxGeometry args={[0.08, 2.95, 0.04]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        </group>
      ))}

      <StageLedScreen stageConfig={stageConfig} accentColor={themePalette.accent} />
      <StageDecorations accentColor={themePalette.accent} carpetColor={themePalette.carpet} />

      {/* LEFT & RIGHT AUDITORIUM WALLS (Wood Lower Paneling, Cream Plaster, Rectangular Windows, Speakers, Fans, Upper Galleries) */}
      {[-12.0, 12.0].map((wallX, sideIdx) => {
        const inward = sideIdx === 0 ? 1 : -1;
        const rotY = sideIdx === 0 ? Math.PI / 2 : -Math.PI / 2;
        return (
          <group key={sideIdx}>
            {/* Full Cream Wall Plane */}
            <mesh position={[wallX, 5.4, -2.0]} rotation={[0, rotY, 0]} receiveShadow>
              <planeGeometry args={[36.8, 10.8]} />
              <meshStandardMaterial color="#e9decb" roughness={0.82} />
            </mesh>
            {/* Warm Wood Lower Acoustic Wall Paneling */}
            <mesh position={[wallX + inward * 0.06, 2.0, -2.0]} rotation={[0, rotY, 0]}>
              <planeGeometry args={[36.6, 4.0]} />
              <meshStandardMaterial map={woodTex} roughness={0.62} />
            </mesh>
            {/* Cantilevered Upper Side Gallery Shelf & Blue Trim Strip */}
            <mesh position={[wallX + inward * 0.8, 4.25, -2.0]} castShadow receiveShadow>
              <boxGeometry args={[1.6, 0.38, 24.5]} />
              <meshStandardMaterial color="#e5dac7" roughness={0.65} />
            </mesh>
            <mesh position={[wallX + inward * 1.55, 4.42, -2.0]}>
              <boxGeometry args={[0.14, 0.14, 24.5]} />
              <meshStandardMaterial color="#64748b" />
            </mesh>
            {/* Upper Gallery Glass & Metal Balustrade */}
            <mesh position={[wallX + inward * 1.54, 4.9, -2.0]}>
              <boxGeometry args={[0.05, 0.9, 24.5]} />
              <meshStandardMaterial color="#94a3b8" transparent opacity={0.28} />
            </mesh>
            {/* Tall Rectangular Blue-Tinted Side Windows */}
            {[-9.5, -4.5, 0.5, 5.5].map((wz, wi) => (
              <group key={wi} position={[wallX + inward * 0.09, 2.35, wz]}>
                <mesh rotation={[0, rotY, 0]}>
                  <planeGeometry args={[1.6, 2.35]} />
                  <meshStandardMaterial color="#1e3a5f" roughness={0.18} metalness={0.35} />
                </mesh>
              </group>
            ))}
            {/* Front Side Access Door */}
            <mesh position={[wallX + inward * 0.09, 1.4, -14.2]} rotation={[0, rotY, 0]}>
              <planeGeometry args={[2.0, 2.8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.4} />
            </mesh>
            {/* Wall-Mounted Black PA Speakers & Oscillating Fans */}
            {[-12.5, -5.5, 1.5].map((sz, si) => (
              <group key={si}>
                <WallSpeaker position={[wallX + inward * 0.28, 3.65, sz]} rotY={rotY} />
                <WallFan position={[wallX + inward * 0.25, 3.35, sz + 1.2]} rotY={rotY} />
              </group>
            ))}
            {/* Upper Architectural Pilaster Columns & Warm Wall Uplight Sconces */}
            {[-11.0, -4.0, 3.0].map((px, pi) => (
              <group key={pi} position={[wallX + inward * 0.35, 7.2, px]}>
                <mesh>
                  <boxGeometry args={[0.6, 4.6, 0.9]} />
                  <meshStandardMaterial color="#dfcbad" roughness={0.75} />
                </mesh>
                <pointLight position={[inward * 0.7, 0.2, 0]} intensity={2.6} distance={7.5} color="#ffcf8b" />
              </group>
            ))}
          </group>
        );
      })}

      {/* ELEVATED REAR BALCONY STRUCTURE (Spanning Full Auditorium Width) */}
      <group>
        {/* Main Balcony Deck Slab */}
        <mesh position={[0, 4.18, 12.7]} castShadow receiveShadow>
          <boxGeometry args={[23.8, 0.44, 7.0]} />
          <meshStandardMaterial color="#e5dac7" roughness={0.62} />
        </mesh>
        {/* Lower Balcony Apron / Soffit Beam */}
        <mesh position={[0, 3.72, 9.4]}>
          <boxGeometry args={[23.8, 0.56, 0.46]} />
          <meshStandardMaterial color="#efe6d5" roughness={0.55} />
        </mesh>
        {/* Balcony Front Cream Balustrade + Stainless Steel Rails (matches reference photo!) */}
        {[-10.2, -6.8, -3.4, 0, 3.4, 6.8, 10.2].map((px, pi) => (
          <mesh key={pi} position={[px, 4.78, 9.3]} castShadow>
            <boxGeometry args={[0.45, 0.85, 0.22]} />
            <meshStandardMaterial color="#ede4d3" roughness={0.55} />
          </mesh>
        ))}
        {[4.55, 4.82, 5.1].map((ry, ri) => (
          <mesh key={ri} position={[0, ry, 9.3]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.025, 0.025, 23.4]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
          </mesh>
        ))}
        {/* Balcony Step Tiers (Row A/C front, Row B/D rear) */}
        <mesh position={[0, 4.55, 12.6]} receiveShadow>
          <boxGeometry args={[23.4, 0.42, 3.1]} />
          <meshStandardMaterial color="#d2c7b7" roughness={0.62} />
        </mesh>
        {/* Rear Auditorium Wall & Sound/Control Booth Window */}
        <mesh position={[0, 5.4, 16.2]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[24.2, 10.8]} />
          <meshStandardMaterial color="#e6dac6" roughness={0.8} />
        </mesh>
        <mesh position={[0, 7.4, 16.08]}>
          <boxGeometry args={[2.8, 1.35, 0.14]} />
          <meshStandardMaterial color="#1e293b" roughness={0.25} />
        </mesh>
      </group>

      {/* HIGH SUSPENDED GRID TILE CEILING */}
      <mesh position={[0, 10.65, -2.0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[24.2, 36.8]} />
        <meshStandardMaterial map={ceilingTex} emissive="#fff7e2" emissiveIntensity={0.22} roughness={0.65} />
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
  const backRef = useRef(null);
  const frameRef = useRef(null);

  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorTmp = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const cMesh = cushionRef.current;
    const bMesh = backRef.current;
    const fMesh = frameRef.current;
    if (!cMesh || !bMesh || !fMesh) return;

    seats3D.forEach((seat, i) => {
      const [x, y, z] = seat.position3D;
      const yaw = seat.yaw || 0;
      const scaleW = seat.isSofa ? 1.35 : 1.0;

      // Seat Cushion
      dummy.position.set(x, y + 0.34, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(scaleW, 1, 1);
      dummy.updateMatrix();
      cMesh.setMatrixAt(i, dummy.matrix);

      // Seat Backrest (angled slightly backward)
      dummy.position.set(x - Math.sin(yaw) * 0.16, y + 0.64, z + Math.cos(yaw) * 0.16);
      dummy.rotation.set(0.14, yaw, 0);
      dummy.scale.set(scaleW, seat.isSofa ? 1.08 : 1.0, 1);
      dummy.updateMatrix();
      bMesh.setMatrixAt(i, dummy.matrix);

      // Black Armrest / Frame Base Block
      dummy.position.set(x, y + 0.24, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(scaleW, 1, 1);
      dummy.updateMatrix();
      fMesh.setMatrixAt(i, dummy.matrix);

      // Status Color Determination (GREEN / RED / YELLOW / ORANGE / GREY)
      let hex = SEAT_COLORS.available;
      if (seat.effective_status === 'unavailable') hex = SEAT_COLORS.unavailable;
      else if (seat.effective_status === 'booked') hex = SEAT_COLORS.booked;
      else if (selectedSet.has(seat.seat_code)) hex = SEAT_COLORS.selected;
      else if (seat.effective_status === 'reserved') hex = SEAT_COLORS.reserved;

      if (hoveredCode === seat.seat_code && hex === SEAT_COLORS.available) {
        hex = '#4ade80';
      }

      colorTmp.set(hex);
      cMesh.setColorAt(i, colorTmp);
      bMesh.setColorAt(i, colorTmp);
    });

    cMesh.instanceMatrix.needsUpdate = true;
    bMesh.instanceMatrix.needsUpdate = true;
    fMesh.instanceMatrix.needsUpdate = true;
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
      {/* Seat Cushions */}
      <instancedMesh
        ref={cushionRef}
        args={[null, null, seats3D.length]}
        onClick={handlePointerClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.42, 0.11, 0.42]} />
        <meshStandardMaterial roughness={0.62} metalness={0.05} />
      </instancedMesh>

      {/* Seat Backrests */}
      <instancedMesh
        ref={backRef}
        args={[null, null, seats3D.length]}
        onClick={handlePointerClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        castShadow
      >
        <boxGeometry args={[0.42, 0.54, 0.09]} />
        <meshStandardMaterial roughness={0.65} metalness={0.05} />
      </instancedMesh>

      {/* Black Armrest / Pedestal Base */}
      <instancedMesh ref={frameRef} args={[null, null, seats3D.length]}>
        <boxGeometry args={[0.47, 0.32, 0.36]} />
        <meshStandardMaterial color="#18181f" roughness={0.45} metalness={0.3} />
      </instancedMesh>

      {/* Yellow Selection Highlight Rings for Selected Seats */}
      {seats3D
        .filter((s) => selectedSet.has(s.seat_code))
        .map((s) => (
          <mesh
            key={s.seat_code}
            position={[s.position3D[0], s.position3D[1] + 0.04, s.position3D[2]]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.26, 0.34, 24]} />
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
      // Place OrbitControls target cleanly 0.25m in front of the seat eye point so drag rotates head left/right naturally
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
      // Prevent camera from passing outside side/rear walls, floor, or ceiling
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
        // Yield control back to user immediately if user grabs mouse/touch mid-transition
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
      <color attach="background" args={['#140b22']} />
      <fog attach="fog" args={['#140b22', 30, 58]} />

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
