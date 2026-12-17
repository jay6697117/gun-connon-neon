import * as THREE from 'three';
import { BiomeId } from '../game/types';

export interface SceneryPropSlot {
  group: THREE.Group;
  side: -1 | 1;
  lateralOffset: number;
  baseYOffset: number;
  zSeed: number; // 0..130 spacing offset
  spinPart?: THREE.Object3D;
  waterfallTex?: THREE.CanvasTexture;
}

export interface BiomeTexturePack {
  road: THREE.CanvasTexture;
  curb: THREE.CanvasTexture;
  terrain: THREE.CanvasTexture;
}

function makeAnisoTex(c: HTMLCanvasElement, repeatX: number, repeatY: number, maxAniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createBiomeTexturePacks(maxAniso: number): Record<BiomeId, BiomeTexturePack> {
  // 1. MEADOW: Warm sun-dappled country dirt & flagstone farm track + lush rapeseed/meadow skirt
  const meadowRoad = document.createElement('canvas');
  meadowRoad.width = 512;
  meadowRoad.height = 1024;
  {
    const ctx = meadowRoad.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, '#5a8f29');
    g.addColorStop(0.08, '#8ab43a');
    g.addColorStop(0.14, '#c49d64');
    g.addColorStop(0.32, '#d8b67d');
    g.addColorStop(0.5, '#e2c48c');
    g.addColorStop(0.68, '#d8b67d');
    g.addColorStop(0.86, '#c49d64');
    g.addColorStop(0.92, '#8ab43a');
    g.addColorStop(1, '#5a8f29');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);

    // Subtle wagon wheel tracks
    ctx.fillStyle = 'rgba(138, 96, 46, 0.22)';
    ctx.fillRect(112, 0, 38, 1024);
    ctx.fillRect(362, 0, 38, 1024);

    // Stepping flagstones along center divider for clear two-lane readability
    for (let y = 20; y < 1024; y += 128) {
      ctx.fillStyle = 'rgba(92, 69, 41, 0.35)';
      ctx.beginPath();
      ctx.roundRect(236, y + 4, 42, 72, 12);
      ctx.fill();
      ctx.fillStyle = '#ede0c8';
      ctx.beginPath();
      ctx.roundRect(239, y, 36, 66, 10);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(245, y + 6, 24, 8);
    }

    // Pebbles & sunlit wildflowers along verges
    for (let i = 0; i < 160; i++) {
      const py = (i * 73) % 1024;
      const isLeft = i % 2 === 0;
      const px = isLeft ? 8 + ((i * 29) % 52) : 452 + ((i * 29) % 52);
      ctx.fillStyle = i % 3 === 0 ? '#facc15' : i % 3 === 1 ? '#fef9c3' : '#f472b6';
      ctx.beginPath();
      ctx.arc(px, py, 3.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    // Dirt grain
    for (let i = 0; i < 240; i++) {
      const px = 76 + ((i * 89) % 360);
      const py = (i * 113) % 1024;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 82, 36, 0.16)' : 'rgba(255, 246, 224, 0.2)';
      ctx.beginPath();
      ctx.arc(px, py, 2 + (i % 4), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const meadowCurb = document.createElement('canvas');
  meadowCurb.width = 256;
  meadowCurb.height = 64;
  {
    const ctx = meadowCurb.getContext('2d')!;
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#8b5e34';
    ctx.fillRect(0, 4, 256, 16);
    ctx.fillRect(0, 34, 256, 14);
    ctx.fillStyle = '#a47148';
    ctx.fillRect(0, 6, 256, 4);
    for (let x = 0; x < 256; x += 64) {
      ctx.fillStyle = '#4a311e';
      ctx.fillRect(x, 0, 12, 64);
      ctx.fillStyle = '#7c5230';
      ctx.fillRect(x + 2, 0, 6, 64);
    }
  }

  const meadowTerrain = document.createElement('canvas');
  meadowTerrain.width = 512;
  meadowTerrain.height = 512;
  {
    const ctx = meadowTerrain.getContext('2d')!;
    // Rich sunlit emerald meadow base with organic mottled grass patches (zero candy-striping!)
    const g = ctx.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, '#4f8c26');
    g.addColorStop(0.5, '#65a332');
    g.addColorStop(1, '#4c8624');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    // Organic sunlit hills & golden rapeseed flowerbed clusters
    for (let i = 0; i < 42; i++) {
      const cx = (i * 97 + 41) % 512;
      const cy = (i * 131 + 23) % 512;
      const rx = 38 + (i % 5) * 16;
      const ry = 28 + (i % 4) * 14;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(234, 179, 8, 0.58)' : i % 3 === 1 ? 'rgba(124, 179, 50, 0.55)' : 'rgba(63, 114, 28, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, (i % 5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine wildflower blossoms & sunlit grass tufts
    for (let i = 0; i < 360; i++) {
      const px = (i * 67 + 19) % 512;
      const py = (i * 113 + 7) % 512;
      ctx.fillStyle = i % 4 === 0 ? '#facc15' : i % 4 === 1 ? '#fef08a' : i % 4 === 2 ? '#86efac' : '#3f6212';
      ctx.beginPath();
      ctx.arc(px, py, 2.2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. VILLAGE: Hand-laid Jiangnan blue-grey cobblestones + blossom creek terrain
  const villageRoad = document.createElement('canvas');
  villageRoad.width = 512;
  villageRoad.height = 1024;
  {
    const ctx = villageRoad.getContext('2d')!;
    ctx.fillStyle = '#5b6470';
    ctx.fillRect(0, 0, 512, 1024);

    // Hand-laid stone slabs in staggered masonry rows
    const rowH = 64;
    for (let row = 0; row < 16; row++) {
      const y = row * rowH;
      const offset = (row % 2) * 38;
      for (let x = -40; x < 540; x += 82) {
        const tone = ((row * 7 + Math.floor(x / 82) * 13) % 5);
        const colors = ['#98a3b0', '#8b96a3', '#a6b0bc', '#7e8997', '#9ea8b2'];
        ctx.fillStyle = colors[tone];
        ctx.beginPath();
        ctx.roundRect(x + offset + 3, y + 3, 76, rowH - 6, 8);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x + offset + 8, y + 7, 62, 6);
      }
    }

    // Carved pale stone border edges + warm moss seam
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 32, 1024);
    ctx.fillRect(480, 0, 32, 1024);
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(32, 0, 6, 1024);
    ctx.fillRect(474, 0, 6, 1024);

    // Center inlaid warm-gold stone lane markers
    for (let y = 16; y < 1024; y += 128) {
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.roundRect(246, y, 20, 74, 6);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(252, y + 10, 8, 54);
    }

    // Fallen pink cherry petals scattered softly on cobblestones
    for (let i = 0; i < 95; i++) {
      const px = 42 + ((i * 101) % 428);
      const py = (i * 137) % 1024;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(249, 168, 212, 0.78)' : 'rgba(252, 231, 243, 0.72)';
      ctx.beginPath();
      ctx.ellipse(px, py, 5, 3, (i % 6) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const villageCurb = document.createElement('canvas');
  villageCurb.width = 256;
  villageCurb.height = 64;
  {
    const ctx = villageCurb.getContext('2d')!;
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 256, 14);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 18, 256, 12);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 30, 256, 4);
    for (let x = 0; x < 256; x += 64) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(x, 34, 4, 30);
    }
  }

  const villageTerrain = document.createElement('canvas');
  villageTerrain.width = 512;
  villageTerrain.height = 512;
  {
    const ctx = villageTerrain.getContext('2d')!;
    // Lush warm courtyard moss & soft pastoral village garden lawn (no mirrored cyan stripes!)
    ctx.fillStyle = '#528035';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 48; i++) {
      const cx = (i * 89 + 31) % 512;
      const cy = (i * 127 + 17) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(101, 148, 56, 0.52)' : 'rgba(62, 102, 40, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 44 + (i % 4) * 14, 30 + (i % 3) * 12, (i % 6) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Small hand-laid stepping stones & fallen pink cherry blossom petals
    for (let i = 0; i < 34; i++) {
      const sx = (i * 107 + 20) % 512;
      const sy = (i * 149 + 15) % 512;
      ctx.fillStyle = 'rgba(203, 213, 225, 0.42)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 14, 9, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 240; i++) {
      const px = (i * 83 + 11) % 512;
      const py = (i * 117 + 29) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(249, 168, 212, 0.78)' : i % 3 === 1 ? 'rgba(252, 231, 243, 0.72)' : 'rgba(163, 230, 53, 0.35)';
      ctx.beginPath();
      ctx.arc(px, py, 3.2 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. MOUNTAIN: Carved granite alpine switchback highway + cliff/pine/cloud terrain
  const mountainRoad = document.createElement('canvas');
  mountainRoad.width = 512;
  mountainRoad.height = 1024;
  {
    const ctx = mountainRoad.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, '#334155');
    g.addColorStop(0.14, '#475569');
    g.addColorStop(0.5, '#64748b');
    g.addColorStop(0.86, '#475569');
    g.addColorStop(1, '#334155');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);

    // Granite slabs & expansion joints
    for (let y = 0; y < 1024; y += 128) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fillRect(28, y, 456, 5);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.2)';
      ctx.fillRect(28, y + 5, 456, 3);
    }

    // Crisp alpine white shoulder stripes + amber switchback dashes
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(18, 0, 12, 1024);
    ctx.fillRect(482, 0, 12, 1024);
    for (let y = 18; y < 1024; y += 128) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(247, y, 18, 74);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(252, y + 6, 8, 62);
    }

    // Weathered rock speckle
    for (let i = 0; i < 240; i++) {
      const px = 40 + ((i * 79) % 432);
      const py = (i * 127) % 1024;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(15, 23, 42, 0.22)' : 'rgba(241, 245, 249, 0.16)';
      ctx.fillRect(px, py, 4, 4);
    }
  }

  const mountainCurb = document.createElement('canvas');
  mountainCurb.width = 256;
  mountainCurb.height = 64;
  {
    const ctx = mountainCurb.getContext('2d')!;
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, 256, 12);
    for (let x = 0; x < 256; x += 64) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 8, 20, 24, 18);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 32, 20, 24, 18);
    }
  }

  const mountainTerrain = document.createElement('canvas');
  mountainTerrain.width = 512;
  mountainTerrain.height = 512;
  {
    const ctx = mountainTerrain.getContext('2d')!;
    // Organic rugged slate-granite & deep alpine pine moss (zero horizontal zebra stripes!)
    ctx.fillStyle = '#435252';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 65; i++) {
      const cx = (i * 79 + 23) % 512;
      const cy = (i * 113 + 37) % 512;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(51, 92, 62, 0.58)'
          : i % 3 === 1
            ? 'rgba(100, 116, 139, 0.55)'
            : 'rgba(30, 41, 59, 0.48)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 40 + (i % 5) * 14, 24 + (i % 4) * 12, (i % 5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Craggy rock facets & alpine heather flecks
    for (let i = 0; i < 220; i++) {
      const px = (i * 97 + 13) % 512;
      const py = (i * 139 + 5) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(203, 213, 225, 0.24)' : 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(px, py, 8 + (i % 8), 5 + (i % 5));
    }
  }

  // 4. HARBOR: Classic Royal-Tech cobalt & brushed-gold skyway
  const harborRoad = document.createElement('canvas');
  harborRoad.width = 512;
  harborRoad.height = 1024;
  {
    const ctx = harborRoad.getContext('2d')!;
    const baseGrad = ctx.createLinearGradient(0, 0, 512, 0);
    baseGrad.addColorStop(0, '#1e3a6e');
    baseGrad.addColorStop(0.18, '#284a87');
    baseGrad.addColorStop(0.5, '#335ca3');
    baseGrad.addColorStop(0.82, '#284a87');
    baseGrad.addColorStop(1, '#1e3a6e');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 512, 1024);

    for (let y = 0; y < 1024; y += 128) {
      ctx.fillStyle = 'rgba(7, 18, 43, 0.55)';
      ctx.fillRect(28, y, 456, 5);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
      ctx.fillRect(28, y + 5, 456, 3);
      const drawChevron = (cx: number, cy: number) => {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 34, cy + 16);
        ctx.lineTo(cx, cy - 12);
        ctx.lineTo(cx + 34, cy + 16);
        ctx.stroke();
      };
      drawChevron(134, y + 66);
      drawChevron(378, y + 66);
    }

    ctx.fillStyle = '#07122b';
    ctx.fillRect(0, 0, 34, 1024);
    ctx.fillRect(478, 0, 34, 1024);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(6, 0, 16, 1024);
    ctx.fillRect(490, 0, 16, 1024);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(24, 0, 6, 1024);
    ctx.fillRect(482, 0, 6, 1024);

    ctx.fillStyle = 'rgba(7, 18, 43, 0.65)';
    ctx.fillRect(244, 0, 24, 1024);
    for (let y = 18; y < 1024; y += 128) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(249, y, 14, 76);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(253, y + 6, 6, 64);
    }
  }

  const harborCurb = document.createElement('canvas');
  harborCurb.width = 256;
  harborCurb.height = 64;
  {
    const ctx = harborCurb.getContext('2d')!;
    ctx.fillStyle = '#173775';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 256, 14);
    ctx.fillStyle = '#07122b';
    ctx.fillRect(0, 14, 256, 4);
    ctx.fillRect(0, 50, 256, 4);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 54, 256, 10);
    for (let x = 14; x < 256; x += 64) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(x, 25, 36, 16, 4);
      ctx.fill();
    }
  }

  // 5. ORBITAL: Starlight indigo-obsidian helix highway
  const orbitalRoad = document.createElement('canvas');
  orbitalRoad.width = 512;
  orbitalRoad.height = 1024;
  {
    const ctx = orbitalRoad.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(0.25, '#1e1b4b');
    g.addColorStop(0.5, '#312e81');
    g.addColorStop(0.75, '#1e1b4b');
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);

    for (let y = 0; y < 1024; y += 128) {
      ctx.fillStyle = 'rgba(129, 140, 248, 0.35)';
      ctx.fillRect(28, y, 456, 4);
    }
    ctx.fillStyle = '#818cf8';
    ctx.fillRect(10, 0, 14, 1024);
    ctx.fillRect(488, 0, 14, 1024);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(26, 0, 6, 1024);
    ctx.fillRect(480, 0, 6, 1024);
    for (let y = 18; y < 1024; y += 128) {
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(250, y, 12, 74);
      ctx.fillStyle = '#f5d0fe';
      ctx.fillRect(254, y + 6, 4, 62);
    }
  }

  const packMeadow: BiomeTexturePack = {
    road: makeAnisoTex(meadowRoad, 1, 9.0, maxAniso),
    curb: makeAnisoTex(meadowCurb, 32, 1, maxAniso),
    terrain: makeAnisoTex(meadowTerrain, 4, 12, maxAniso),
  };
  const packVillage: BiomeTexturePack = {
    road: makeAnisoTex(villageRoad, 1, 9.0, maxAniso),
    curb: makeAnisoTex(villageCurb, 32, 1, maxAniso),
    terrain: makeAnisoTex(villageTerrain, 3, 10, maxAniso),
  };
  const packMountain: BiomeTexturePack = {
    road: makeAnisoTex(mountainRoad, 1, 9.0, maxAniso),
    curb: makeAnisoTex(mountainCurb, 32, 1, maxAniso),
    terrain: makeAnisoTex(mountainTerrain, 3, 12, maxAniso),
  };
  const packHarbor: BiomeTexturePack = {
    road: makeAnisoTex(harborRoad, 1, 9.0, maxAniso),
    curb: makeAnisoTex(harborCurb, 36, 1, maxAniso),
    terrain: makeAnisoTex(mountainTerrain, 2, 8, maxAniso),
  };
  const packOrbital: BiomeTexturePack = {
    road: makeAnisoTex(orbitalRoad, 1, 9.0, maxAniso),
    curb: makeAnisoTex(harborCurb, 36, 1, maxAniso),
    terrain: makeAnisoTex(mountainTerrain, 2, 8, maxAniso),
  };

  return {
    meadow: packMeadow,
    village: packVillage,
    mountain: packMountain,
    harbor: packHarbor,
    foundry: packMountain,
    orbital: packOrbital,
  };
}

function createWaterfallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, '#0284c7');
  g.addColorStop(0.25, '#38bdf8');
  g.addColorStop(0.5, '#e0f2fe');
  g.addColorStop(0.75, '#38bdf8');
  g.addColorStop(1, '#0284c7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 42; i++) {
    const x = (i * 23) % 116;
    const y = (i * 41) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.72)' : 'rgba(186,230,253,0.45)';
    ctx.fillRect(x, y, 7, 36 + (i % 24));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Multi-part 3D Pastoral & Frontier Scenery Builder.
 * Every prop is a composite 4–12 part THREE.Group anchored cleanly at bottom-center (y = 0).
 */
export class ScenerySculptor {
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private textures: THREE.CanvasTexture[] = [];

  // Shared materials with deliberate roughness contrast
  private mWoodDark: THREE.MeshStandardMaterial;
  private mWoodWarm: THREE.MeshStandardMaterial;
  private mStonePale: THREE.MeshStandardMaterial;
  private mStoneGranite: THREE.MeshStandardMaterial;
  private mSnow: THREE.MeshStandardMaterial;
  private mPlaster: THREE.MeshStandardMaterial;
  private mRoofRed: THREE.MeshStandardMaterial;
  private mRoofSlate: THREE.MeshStandardMaterial;
  private mLeafGreen: THREE.MeshStandardMaterial;
  private mLeafBright: THREE.MeshStandardMaterial;
  private mPineDark: THREE.MeshStandardMaterial;
  private mBlossomPink: THREE.MeshStandardMaterial;
  private mBlossomSoft: THREE.MeshStandardMaterial;
  private mHayGold: THREE.MeshStandardMaterial;
  private mWindowGlow: THREE.MeshStandardMaterial;
  private mLanternRed: THREE.MeshStandardMaterial;
  private mGoldTrim: THREE.MeshStandardMaterial;
  private mCanvasSail: THREE.MeshStandardMaterial;
  private mCloudWhite: THREE.MeshStandardMaterial;
  private mOrbitalDark: THREE.MeshStandardMaterial;
  private mOrbitalGlow: THREE.MeshStandardMaterial;

  constructor() {
    const mk = (p: THREE.MeshStandardMaterialParameters) => {
      const m = new THREE.MeshStandardMaterial(p);
      this.mats.push(m);
      return m;
    };
    this.mWoodDark = mk({ color: 0x5c3a21, roughness: 0.84, metalness: 0.04 });
    this.mWoodWarm = mk({ color: 0x9c6644, roughness: 0.78, metalness: 0.05 });
    this.mStonePale = mk({ color: 0xcbd5e1, roughness: 0.76, metalness: 0.08 });
    this.mStoneGranite = mk({ color: 0x64748b, roughness: 0.85, metalness: 0.1 });
    this.mSnow = mk({ color: 0xf8fafc, roughness: 0.48, metalness: 0.05 });
    this.mPlaster = mk({ color: 0xfef3e2, roughness: 0.82, metalness: 0.02 });
    this.mRoofRed = mk({ color: 0xc2410c, roughness: 0.62, metalness: 0.08 });
    this.mRoofSlate = mk({ color: 0x334155, roughness: 0.56, metalness: 0.18 });
    this.mLeafGreen = mk({ color: 0x3f8f29, roughness: 0.78, metalness: 0.02 });
    this.mLeafBright = mk({ color: 0x84cc16, roughness: 0.72, metalness: 0.02 });
    this.mPineDark = mk({ color: 0x1f5c3a, roughness: 0.82, metalness: 0.02 });
    this.mBlossomPink = mk({ color: 0xf472b6, roughness: 0.68, metalness: 0.02, emissive: 0xbe185d, emissiveIntensity: 0.12 });
    this.mBlossomSoft = mk({ color: 0xfbcfe8, roughness: 0.64, metalness: 0.02 });
    this.mHayGold = mk({ color: 0xeab308, roughness: 0.88, metalness: 0.02 });
    this.mWindowGlow = mk({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.1 });
    this.mLanternRed = mk({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.3, roughness: 0.3, metalness: 0.05 });
    this.mGoldTrim = mk({ color: 0xfacc15, roughness: 0.25, metalness: 0.82 });
    this.mCanvasSail = mk({ color: 0xfef9c3, roughness: 0.7, metalness: 0.02, side: THREE.DoubleSide });
    this.mCloudWhite = mk({ color: 0xf8fafc, roughness: 0.9, metalness: 0.0, transparent: true, opacity: 0.82 });
    this.mOrbitalDark = mk({ color: 0x1e293b, roughness: 0.32, metalness: 0.8 });
    this.mOrbitalGlow = mk({ color: 0x818cf8, emissive: 0x6366f1, emissiveIntensity: 1.5, roughness: 0.2, metalness: 0.4 });
  }

  private g<T extends THREE.BufferGeometry>(geo: T): T {
    this.geos.push(geo);
    return geo;
  }

  /** Sculpted 10-part Pastoral Windmill with Rotating 4-Blade Canvas Sails */
  private buildWindmill(): { group: THREE.Group; rotor: THREE.Group } {
    const group = new THREE.Group();
    const base = new THREE.Mesh(this.g(new THREE.CylinderGeometry(1.7, 2.05, 1.5, 8)), this.mStonePale);
    base.position.y = 0.75;
    const tower = new THREE.Mesh(this.g(new THREE.CylinderGeometry(1.05, 1.68, 5.2, 8)), this.mWoodWarm);
    tower.position.y = 4.05;
    const cap = new THREE.Mesh(this.g(new THREE.ConeGeometry(1.48, 2.1, 8)), this.mRoofRed);
    cap.position.y = 7.65;
    const door = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.82, 1.3, 0.22)), this.mWoodDark);
    door.position.set(0, 0.75, 1.75);
    const win = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.58, 0.68, 0.2)), this.mWindowGlow);
    win.position.set(0, 4.1, 1.38);

    const rotor = new THREE.Group();
    rotor.position.set(0, 6.2, 1.25);
    const hub = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.32, 0.32, 0.55, 10).rotateX(Math.PI / 2)), this.mWoodDark);
    rotor.add(hub);

    const sparGeo = this.g(new THREE.BoxGeometry(0.18, 4.3, 0.14));
    const sailGeo = this.g(new THREE.BoxGeometry(0.88, 3.4, 0.05));
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Group();
      blade.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(sparGeo, this.mWoodDark);
      spar.position.y = 2.15;
      const sail = new THREE.Mesh(sailGeo, this.mCanvasSail);
      sail.position.set(0.46, 2.4, 0.04);
      blade.add(spar, sail);
      rotor.add(blade);
    }

    group.add(base, tower, cap, door, win, rotor);
    return { group, rotor };
  }

  /** Sculpted Pastoral Oak / Cypress Tree + Wildflower Rapeseed Bed */
  private buildMeadowGrove(variant: number): THREE.Group {
    const g = new THREE.Group();
    // Main Oak Tree
    const trunk = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.28, 0.48, 2.6, 7)), this.mWoodDark);
    trunk.position.y = 1.3;
    const c1 = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(1.65, 1)), this.mLeafGreen);
    c1.position.set(0, 3.35, 0);
    const c2 = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(1.18, 1)), this.mLeafBright);
    c2.position.set(0.85, 3.9, 0.35);
    const c3 = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(1.05, 1)), this.mLeafGreen);
    c3.position.set(-0.75, 3.15, -0.35);
    g.add(trunk, c1, c2, c3);

    if (variant % 2 === 0) {
      // Golden Haystack + Rapeseed flower bush
      const hay = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.75, 1.05, 1.15, 10)), this.mHayGold);
      hay.position.set(1.65, 0.58, 0.9);
      const hayCap = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.76, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)), this.mHayGold);
      hayCap.position.set(1.65, 1.12, 0.9);
      g.add(hay, hayCap);
    } else {
      // Golden Rapeseed Flower Mound
      for (let i = 0; i < 3; i++) {
        const bush = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(0.68, 0)), this.mHayGold);
        bush.scale.set(1.25, 0.65, 1.25);
        bush.position.set(-1.3 + i * 1.15, 0.32, 1.15 + (i % 2) * 0.5);
        g.add(bush);
      }
    }
    return g;
  }

  /** Sculpted 9-part Traditional Village Cottage (Jiangnan / Alpine Charm) */
  private buildVillageCottage(slateRoof: boolean): THREE.Group {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(this.g(new THREE.BoxGeometry(4.2, 0.55, 3.6)), this.mStonePale);
    plinth.position.y = 0.28;
    const walls = new THREE.Mesh(this.g(new THREE.BoxGeometry(3.85, 2.55, 3.25)), this.mPlaster);
    walls.position.y = 1.82;

    // Pitched overhang gable roof (2 angled slabs + decorative ridge beam)
    const roofMat = slateRoof ? this.mRoofSlate : this.mRoofRed;
    const slopeGeo = this.g(new THREE.BoxGeometry(4.45, 0.24, 2.38));
    const slopeL = new THREE.Mesh(slopeGeo, roofMat);
    slopeL.position.set(0, 3.68, -0.92);
    slopeL.rotation.x = -0.56;
    const slopeR = new THREE.Mesh(slopeGeo, roofMat);
    slopeR.position.set(0, 3.68, 0.92);
    slopeR.rotation.x = 0.56;
    const ridge = new THREE.Mesh(this.g(new THREE.BoxGeometry(4.65, 0.26, 0.34)), this.mWoodDark);
    ridge.position.y = 4.35;

    // Timber beams, warm glowing windows & stone chimney
    const win1 = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.18, 0.85, 0.85)), this.mWindowGlow);
    win1.position.set(1.92, 1.85, 0.65);
    const win2 = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.18, 0.85, 0.85)), this.mWindowGlow);
    win2.position.set(-1.92, 1.85, 0.65);
    const door = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.92, 1.65, 0.18)), this.mWoodDark);
    door.position.set(0, 1.35, 1.64);
    const chimney = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.62, 1.65, 0.62)), this.mStoneGranite);
    chimney.position.set(-1.15, 4.45, -0.55);

    g.add(plinth, walls, slopeL, slopeR, ridge, win1, win2, door, chimney);
    return g;
  }

  /** Sculpted Blooming Cherry / Peach Blossom Tree + Hanging Red Village Lantern */
  private buildBlossomTreeWithLantern(side: -1 | 1): THREE.Group {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.24, 0.44, 2.75, 7)), this.mWoodDark);
    trunk.position.y = 1.38;
    trunk.rotation.z = -side * 0.12;
    const p1 = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(1.7, 1)), this.mBlossomPink);
    p1.position.set(-side * 0.25, 3.35, 0);
    const p2 = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(1.25, 1)), this.mBlossomSoft);
    p2.position.set(side * 0.75, 3.85, 0.4);
    const p3 = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(1.15, 1)), this.mBlossomPink);
    p3.position.set(-side * 0.9, 2.95, -0.45);
    g.add(trunk, p1, p2, p3);

    // Roadside Timber Lantern Post curving gently toward the lane
    const post = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.1, 0.14, 3.4, 6)), this.mWoodDark);
    post.position.set(-side * 1.45, 1.7, 0.8);
    const arm = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.95, 0.1, 0.1)), this.mWoodDark);
    arm.position.set(-side * 1.85, 3.3, 0.8);
    const lantern = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.26, 0.26, 0.56, 10)), this.mLanternRed);
    lantern.position.set(-side * 2.22, 2.85, 0.8);
    const capT = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.2, 0.28, 0.12, 10)), this.mGoldTrim);
    capT.position.set(-side * 2.22, 3.16, 0.8);
    const capB = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.28, 0.18, 0.12, 10)), this.mGoldTrim);
    capB.position.set(-side * 2.22, 2.54, 0.8);
    g.add(post, arm, lantern, capT, capB);
    return g;
  }

  /** Sculpted Towering Mountain Peak + Snow Summit + Alpine Pine + Optional Animated Waterfall */
  private buildMountainCrag(withWaterfall: boolean, side: -1 | 1): { group: THREE.Group; waterfallTex?: THREE.CanvasTexture } {
    const g = new THREE.Group();
    const peakH = withWaterfall ? 15.5 : 13.5;
    const peak = new THREE.Mesh(this.g(new THREE.ConeGeometry(5.6, peakH, 6)), this.mStoneGranite);
    peak.position.set(side * 3.4, peakH * 0.45, 0);
    const shoulder = new THREE.Mesh(this.g(new THREE.ConeGeometry(4.1, 8.8, 6)), this.mLeafGreen);
    shoulder.position.set(side * 1.1, 3.6, 2.1);
    const snowCap = new THREE.Mesh(this.g(new THREE.ConeGeometry(2.15, 4.4, 6)), this.mSnow);
    snowCap.position.set(side * 3.4, peakH * 0.82, 0);
    g.add(peak, shoulder, snowCap);

    // Gnarled Alpine Pine clinging near the road ledge
    const pTrunk = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.18, 0.3, 2.1, 6)), this.mWoodDark);
    pTrunk.position.set(-side * 1.1, 1.05, 1.4);
    const b1 = new THREE.Mesh(this.g(new THREE.ConeGeometry(1.35, 1.85, 7)), this.mPineDark);
    b1.position.set(-side * 1.1, 2.35, 1.4);
    const b2 = new THREE.Mesh(this.g(new THREE.ConeGeometry(1.0, 1.65, 7)), this.mPineDark);
    b2.position.set(-side * 1.1, 3.45, 1.4);
    g.add(pTrunk, b1, b2);

    let waterfallTex: THREE.CanvasTexture | undefined;
    if (withWaterfall) {
      waterfallTex = createWaterfallTexture();
      this.textures.push(waterfallTex);
      const wfMat = new THREE.MeshBasicMaterial({ map: waterfallTex, transparent: true, opacity: 0.92 });
      this.mats.push(wfMat);
      const wf = new THREE.Mesh(this.g(new THREE.PlaneGeometry(1.9, 10.5)), wfMat);
      wf.position.set(side * 1.2, 5.2, -0.4);
      wf.rotation.y = -side * 0.9;
      const mist = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(1.4, 1)), this.mCloudWhite);
      mist.scale.set(1.5, 0.55, 1.5);
      mist.position.set(side * 0.9, 0.45, -0.4);
      g.add(wf, mist);
    }

    return { group: g, waterfallTex };
  }

  /** Sculpted Cliffside Cloud Bank + Pine Outcrop for Mountain Gorge Side */
  private buildGorgeCloudOutcrop(side: -1 | 1): THREE.Group {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(2.3, 0)), this.mStoneGranite);
    rock.scale.set(1.2, 1.5, 1.1);
    rock.position.set(side * 1.2, -1.6, 0);
    const c1 = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(2.6, 1)), this.mCloudWhite);
    c1.scale.set(1.8, 0.55, 1.5);
    c1.position.set(side * 5.2, -2.8, 0.5);
    const c2 = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(2.0, 1)), this.mCloudWhite);
    c2.scale.set(1.6, 0.5, 1.4);
    c2.position.set(side * 8.4, -3.5, -1.2);
    // Alpine yellow-black roadside chevron sign post
    const post = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.1, 0.12, 1.8, 6)), this.mStonePale);
    post.position.set(-side * 0.6, 0.9, 0);
    const sign = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.75, 0.58, 0.12)), this.mGoldTrim);
    sign.position.set(-side * 0.6, 1.72, 0);
    g.add(rock, c1, c2, post, sign);
    return g;
  }

  /** Sculpted Orbital Starlight Monolith with Contra-Rotating Energy Ring */
  private buildOrbitalMonolith(): { group: THREE.Group; rotor: THREE.Object3D } {
    const g = new THREE.Group();
    const base = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.95, 1.35, 1.1, 6)), this.mOrbitalDark);
    base.position.y = 0.55;
    const spire = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.32, 0.72, 6.2, 6)), this.mOrbitalDark);
    spire.position.y = 4.1;
    const ring = new THREE.Mesh(this.g(new THREE.TorusGeometry(1.35, 0.14, 8, 20)), this.mOrbitalGlow);
    ring.position.y = 5.4;
    const gem = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.65, 0)), this.mOrbitalGlow);
    gem.position.y = 5.4;
    g.add(base, spire, ring, gem);
    return { group: g, rotor: ring };
  }

  /**
   * Builds all scrolling roadside landmark prop slots for each biome.
   * All groups are created once at startup and toggled by active biome (Zero GC during gameplay!).
   */
  public buildAllBiomeScenery(roadHalfWidth: number): Record<BiomeId, SceneryPropSlot[]> {
    const makeMeadow = (): SceneryPropSlot[] => {
      const slots: SceneryPropSlot[] = [];
      for (let i = 0; i < 12; i++) {
        const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
        const zSeed = i * 11.2;
        if (i === 1 || i === 6 || i === 10) {
          const { group, rotor } = this.buildWindmill();
          group.rotation.y = side === -1 ? 0.45 : -0.45;
          slots.push({
            group,
            side,
            lateralOffset: roadHalfWidth + 6.2,
            baseYOffset: 0.42,
            zSeed,
            spinPart: rotor,
          });
        } else {
          const group = this.buildMeadowGrove(i);
          slots.push({
            group,
            side,
            lateralOffset: roadHalfWidth + 2.8 + (i % 3) * 1.5,
            baseYOffset: 0.22,
            zSeed,
          });
        }
      }
      return slots;
    };

    const makeVillage = (): SceneryPropSlot[] => {
      const slots: SceneryPropSlot[] = [];
      for (let i = 0; i < 12; i++) {
        const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
        const zSeed = i * 11.2;
        if (i % 3 === 0) {
          const group = this.buildVillageCottage(i % 2 === 0);
          group.rotation.y = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
          slots.push({
            group,
            side,
            lateralOffset: roadHalfWidth + 4.4,
            baseYOffset: 0.16,
            zSeed,
          });
        } else {
          const group = this.buildBlossomTreeWithLantern(side);
          slots.push({
            group,
            side,
            lateralOffset: roadHalfWidth + 2.5 + (i % 2) * 1.0,
            baseYOffset: 0.08,
            zSeed,
          });
        }
      }
      return slots;
    };

    const makeMountain = (): SceneryPropSlot[] => {
      const slots: SceneryPropSlot[] = [];
      for (let i = 0; i < 12; i++) {
        const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
        const zSeed = i * 11.2;
        if (side === -1) {
          // Left cliffside: towering granite & emerald peaks + cascading waterfalls planted into cliff shelf!
          const withWf = i === 2 || i === 6 || i === 10;
          const { group, waterfallTex } = this.buildMountainCrag(withWf, -1);
          slots.push({
            group,
            side: -1,
            lateralOffset: roadHalfWidth + 4.6,
            baseYOffset: 0.85,
            zSeed,
            waterfallTex,
          });
        } else {
          // Right gorge side: dramatic alpine cloud-sea outcrops, pines & hairpin curve markers!
          const group = this.buildGorgeCloudOutcrop(1);
          slots.push({
            group,
            side: 1,
            lateralOffset: roadHalfWidth + 1.35,
            baseYOffset: -0.05,
            zSeed,
          });
        }
      }
      return slots;
    };

    const makeOrbital = (): SceneryPropSlot[] => {
      const slots: SceneryPropSlot[] = [];
      for (let i = 0; i < 10; i++) {
        const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
        const { group, rotor } = this.buildOrbitalMonolith();
        slots.push({
          group,
          side,
          lateralOffset: roadHalfWidth + 2.8,
          baseYOffset: -0.3,
          zSeed: i * 13.4,
          spinPart: rotor,
        });
      }
      return slots;
    };

    const mountainSet = makeMountain();
    return {
      meadow: makeMeadow(),
      village: makeVillage(),
      mountain: mountainSet,
      harbor: [], // Uses sculpted winged royal-tech sector rib towers in BattlefieldEngine
      foundry: mountainSet,
      orbital: makeOrbital(),
    };
  }

  public dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.textures.length = 0;
  }
}
