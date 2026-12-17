import * as THREE from 'three';
import { BiomeId } from '../game/types';

export interface SceneryPropSlot {
  group: THREE.Group;
  side: -1 | 1;
  lateralOffset: number;
  baseYOffset: number;
  zSeed: number; // 0..142 spacing offset
  spinPart?: THREE.Object3D;
  swayPart?: THREE.Object3D;
  waterfallTex?: THREE.CanvasTexture;
}

export interface BiomeTexturePack {
  road: THREE.CanvasTexture;
  curb: THREE.CanvasTexture;
  terrain: THREE.CanvasTexture;
}

function makeAnisoTex(
  c: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates cohesive Western Stylized Cartoon (Clash Royale / Supercell) road,
 * curb, and embankment textures for all 5 biomes.
 * Note: Curb textures are painted VERTICALLY (width=64, height=256) with repeat(1, 22)
 * so fence posts, stone battlements, and warning studs scroll cleanly ALONG the road!
 */
export function createBiomeTexturePacks(maxAniso: number): Record<BiomeId, BiomeTexturePack> {
  // =========================================================================
  // 1. MEADOW — Clash Royale Royal Pasture & Training Camp
  // =========================================================================
  const meadowRoad = document.createElement('canvas');
  meadowRoad.width = 512;
  meadowRoad.height = 1024;
  {
    const ctx = meadowRoad.getContext('2d')!;
    // Sunlit golden sandstone dirt track with lush emerald grass shoulders
    const g = ctx.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, '#3e8424');
    g.addColorStop(0.08, '#5ea832');
    g.addColorStop(0.13, '#b88346');
    g.addColorStop(0.28, '#deb16d');
    g.addColorStop(0.5, '#ebd094');
    g.addColorStop(0.72, '#deb16d');
    g.addColorStop(0.87, '#b88346');
    g.addColorStop(0.92, '#5ea832');
    g.addColorStop(1, '#3e8424');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);

    // Subtle packed cart ruts for crisp forward motion perception
    ctx.fillStyle = 'rgba(130, 82, 34, 0.2)';
    ctx.fillRect(114, 0, 40, 1024);
    ctx.fillRect(358, 0, 40, 1024);

    // Chunky beveled Clash-style warm sandstone flagstones down the center & edges
    for (let y = 16; y < 1024; y += 128) {
      // Center stepping slab with dark cartoon outline & cream highlight
      ctx.fillStyle = '#5c4028';
      ctx.beginPath();
      ctx.roundRect(230, y + 4, 52, 78, 14);
      ctx.fill();
      ctx.fillStyle = '#e8d7b9';
      ctx.beginPath();
      ctx.roundRect(234, y, 44, 70, 11);
      ctx.fill();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.roundRect(240, y + 6, 32, 14, 5);
      ctx.fill();

      // Side cobble accent stones (strongly reinforce forward scrolling speed!)
      for (const sx of [84, 392]) {
        ctx.fillStyle = 'rgba(92, 64, 40, 0.45)';
        ctx.beginPath();
        ctx.roundRect(sx, y + 42, 36, 46, 10);
        ctx.fill();
        ctx.fillStyle = '#d6c19e';
        ctx.beginPath();
        ctx.roundRect(sx + 2, y + 39, 32, 42, 8);
        ctx.fill();
      }
    }

    // Painterly wildflowers & clover along verges
    for (let i = 0; i < 140; i++) {
      const py = (i * 73) % 1024;
      const isLeft = i % 2 === 0;
      const px = isLeft ? 8 + ((i * 29) % 48) : 456 + ((i * 29) % 48);
      ctx.fillStyle = i % 3 === 0 ? '#facc15' : i % 3 === 1 ? '#fef9c3' : '#fb7185';
      ctx.beginPath();
      ctx.arc(px, py, 4.2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Vertical wooden timber rail + post curb (scrolls along V!)
  const meadowCurb = document.createElement('canvas');
  meadowCurb.width = 64;
  meadowCurb.height = 256;
  {
    const ctx = meadowCurb.getContext('2d')!;
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(0, 0, 64, 256);
    // Sunlit timber rail top highlight
    ctx.fillStyle = '#a46b3e';
    ctx.fillRect(14, 0, 36, 256);
    ctx.fillStyle = '#c48a54';
    ctx.fillRect(22, 0, 14, 256);
    // Bold dark cartoon bevel lines
    ctx.fillStyle = '#3b2212';
    ctx.fillRect(10, 0, 4, 256);
    ctx.fillRect(50, 0, 4, 256);
    // Sturdy iron-banded wooden posts every 64px along Z
    for (let y = 8; y < 256; y += 64) {
      ctx.fillStyle = '#3b2212';
      ctx.fillRect(2, y, 60, 22);
      ctx.fillStyle = '#8b572a';
      ctx.fillRect(6, y + 3, 52, 16);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(16, y + 6, 32, 6);
    }
  }

  // Clash Royale iconic mowed checkerboard stylized grass + golden wildflowers
  const meadowTerrain = document.createElement('canvas');
  meadowTerrain.width = 512;
  meadowTerrain.height = 512;
  {
    const ctx = meadowTerrain.getContext('2d')!;
    const tile = 128;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        const light = (gx + gy) % 2 === 0;
        ctx.fillStyle = light ? '#4e9c27' : '#3f8420';
        ctx.fillRect(gx * tile, gy * tile, tile, tile);
      }
    }
    // Soft painterly sunlit clover & golden flower clusters
    for (let i = 0; i < 48; i++) {
      const cx = (i * 97 + 31) % 512;
      const cy = (i * 131 + 19) % 512;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(250, 204, 21, 0.36)'
          : i % 3 === 1
            ? 'rgba(134, 214, 62, 0.42)'
            : 'rgba(54, 118, 28, 0.32)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 32 + (i % 4) * 10, 24 + (i % 3) * 8, (i % 5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp cartoon grass blades & wildflower dots
    for (let i = 0; i < 260; i++) {
      const px = (i * 67 + 13) % 512;
      const py = (i * 113 + 7) % 512;
      ctx.fillStyle = i % 4 === 0 ? '#fde047' : i % 4 === 1 ? '#fef9c3' : '#3b7d1e';
      ctx.beginPath();
      ctx.arc(px, py, i % 4 < 2 ? 3.2 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // =========================================================================
  // 2. VILLAGE — Clash Royale Royal Blossom Hamlet
  // =========================================================================
  const villageRoad = document.createElement('canvas');
  villageRoad.width = 512;
  villageRoad.height = 1024;
  {
    const ctx = villageRoad.getContext('2d')!;
    // Warm mortar bed
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 512, 1024);

    // Chunky beveled Clash Royale medieval cobblestones (warm sandstone + slate contrast)
    const rowH = 64;
    for (let row = 0; row < 16; row++) {
      const y = row * rowH;
      const offset = (row % 2) * 40;
      for (let x = -40; x < 540; x += 84) {
        const tone = (row * 7 + Math.floor(x / 84) * 13) % 5;
        const colors = ['#b4b9c2', '#a3acb8', '#c6beb0', '#96a0ae', '#b8b2a6'];
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(x + offset + 2, y + 3, 78, rowH - 6, 11);
        ctx.fill();
        ctx.fillStyle = colors[tone];
        ctx.beginPath();
        ctx.roundRect(x + offset + 4, y + 5, 74, rowH - 11, 9);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.roundRect(x + offset + 10, y + 8, 56, 8, 4);
        ctx.fill();
      }
    }

    // Carved warm sandstone border curbstones
    ctx.fillStyle = '#e2d6c1';
    ctx.fillRect(0, 0, 34, 1024);
    ctx.fillRect(478, 0, 34, 1024);
    ctx.fillStyle = '#475569';
    ctx.fillRect(34, 0, 5, 1024);
    ctx.fillRect(473, 0, 5, 1024);

    // Center Royal Gold & Crimson inlaid cobblestone runner dashes
    for (let y = 18; y < 1024; y += 128) {
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(240, y + 3, 32, 78, 9);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.roundRect(244, y, 24, 72, 7);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(250, y + 8, 12, 54);
    }

    // Soft fallen pink peach petals on the stones
    for (let i = 0; i < 85; i++) {
      const px = 46 + ((i * 101) % 420);
      const py = (i * 137) % 1024;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(244, 114, 182, 0.85)' : 'rgba(252, 231, 243, 0.82)';
      ctx.beginPath();
      ctx.ellipse(px, py, 5.5, 3.2, (i % 6) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Vertical carved stone & royal red-gold parapet curb
  const villageCurb = document.createElement('canvas');
  villageCurb.width = 64;
  villageCurb.height = 256;
  {
    const ctx = villageCurb.getContext('2d')!;
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, 64, 256);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(14, 0, 36, 256);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(22, 0, 20, 256);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(20, 0, 3, 256);
    ctx.fillRect(41, 0, 3, 256);
    for (let y = 0; y < 256; y += 64) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, y, 64, 8);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(4, y + 8, 56, 12);
    }
  }

  const villageTerrain = document.createElement('canvas');
  villageTerrain.width = 512;
  villageTerrain.height = 512;
  {
    const ctx = villageTerrain.getContext('2d')!;
    const tile = 128;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? '#498f2a' : '#3c7a22';
        ctx.fillRect(gx * tile, gy * tile, tile, tile);
      }
    }
    for (let i = 0; i < 36; i++) {
      const sx = (i * 107 + 20) % 512;
      const sy = (i * 149 + 15) % 512;
      ctx.fillStyle = 'rgba(226, 214, 193, 0.5)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 14, 9, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 240; i++) {
      const px = (i * 83 + 11) % 512;
      const py = (i * 117 + 29) % 512;
      ctx.fillStyle = i % 3 === 0 ? '#f472b6' : i % 3 === 1 ? '#fce7f3' : '#3d7422';
      ctx.beginPath();
      ctx.arc(px, py, 3.2 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // =========================================================================
  // 3. MOUNTAIN — Clash Royale Hog Mountain Cloud Pass
  // =========================================================================
  const mountainRoad = document.createElement('canvas');
  mountainRoad.width = 512;
  mountainRoad.height = 1024;
  {
    const ctx = mountainRoad.getContext('2d')!;
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 512, 1024);

    // Heavy carved alpine stone slabs with crisp stylized bevels
    for (let row = 0; row < 12; row++) {
      const y = row * 85;
      const shift = (row % 2) * 58;
      for (let x = -60; x < 560; x += 118) {
        const shade = (row * 5 + Math.floor(x / 118) * 11) % 3;
        const fills = ['#788696', '#697787', '#8693a1'];
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(x + shift + 2, y + 3, 112, 79, 10);
        ctx.fill();
        ctx.fillStyle = fills[shade];
        ctx.beginPath();
        ctx.roundRect(x + shift + 5, y + 6, 106, 72, 8);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(x + shift + 12, y + 10, 90, 7);
      }
    }

    // Crisp alpine stone shoulders + glowing amber-gold switchback rune dashes
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(16, 0, 14, 1024);
    ctx.fillRect(482, 0, 14, 1024);
    for (let y = 18; y < 1024; y += 128) {
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(241, y + 3, 30, 78, 8);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(244, y, 24, 72, 6);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(250, y + 8, 12, 56);
    }
  }

  // Vertical castellated granite & gold-studded alpine parapet curb
  const mountainCurb = document.createElement('canvas');
  mountainCurb.width = 64;
  mountainCurb.height = 256;
  {
    const ctx = mountainCurb.getContext('2d')!;
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 64, 256);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(10, 0, 44, 256);
    for (let y = 0; y < 256; y += 64) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, y, 64, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(14, y + 14, 36, 16);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(18, y + 30, 28, 10);
    }
  }

  const mountainTerrain = document.createElement('canvas');
  mountainTerrain.width = 512;
  mountainTerrain.height = 512;
  {
    const ctx = mountainTerrain.getContext('2d')!;
    ctx.fillStyle = '#4a5a59';
    ctx.fillRect(0, 0, 512, 512);
    // Warm Clash-style Hog Mountain stylized faceted stone & alpine moss
    for (let i = 0; i < 60; i++) {
      const cx = (i * 83 + 19) % 512;
      const cy = (i * 119 + 31) % 512;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(62, 124, 72, 0.62)'
          : i % 3 === 1
            ? 'rgba(120, 134, 150, 0.58)'
            : 'rgba(42, 54, 68, 0.48)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 42 + (i % 4) * 14, 26 + (i % 3) * 10, (i % 5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 160; i++) {
      const px = (i * 97 + 13) % 512;
      const py = (i * 139 + 5) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(226, 232, 240, 0.25)' : 'rgba(15, 23, 42, 0.26)';
      ctx.fillRect(px, py, 10 + (i % 8), 6 + (i % 4));
    }
  }

  // =========================================================================
  // 4. HARBOR — Clash Royale Royal Arena Citadel
  // =========================================================================
  const harborRoad = document.createElement('canvas');
  harborRoad.width = 512;
  harborRoad.height = 1024;
  {
    const ctx = harborRoad.getContext('2d')!;
    const baseGrad = ctx.createLinearGradient(0, 0, 512, 0);
    baseGrad.addColorStop(0, '#1d4ed8');
    baseGrad.addColorStop(0.18, '#2563eb');
    baseGrad.addColorStop(0.5, '#3b82f6');
    baseGrad.addColorStop(0.82, '#2563eb');
    baseGrad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 512, 1024);

    // Carved marble arena tile joints + forward royal chevrons
    for (let y = 0; y < 1024; y += 128) {
      ctx.fillStyle = 'rgba(7, 18, 43, 0.52)';
      ctx.fillRect(28, y, 456, 6);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.32)';
      ctx.fillRect(28, y + 6, 456, 4);
      const drawChevron = (cx: number, cy: number) => {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.54)';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        // Canvas Y increases toward FAR (-Z), so tip at cy+16 points FORWARD down the skybridge!
        ctx.moveTo(cx - 34, cy - 12);
        ctx.lineTo(cx, cy + 16);
        ctx.lineTo(cx + 34, cy - 12);
        ctx.stroke();
      };
      drawChevron(134, y + 66);
      drawChevron(378, y + 66);
    }

    ctx.fillStyle = '#07122b';
    ctx.fillRect(0, 0, 34, 1024);
    ctx.fillRect(478, 0, 34, 1024);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(6, 0, 18, 1024);
    ctx.fillRect(488, 0, 18, 1024);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(26, 0, 6, 1024);
    ctx.fillRect(480, 0, 6, 1024);

    for (let y = 18; y < 1024; y += 128) {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.roundRect(245, y, 22, 76, 6);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(251, y + 8, 10, 60);
    }
  }

  // Vertical Royal Gold & Cobalt battlement rail (rich burnished contrast without white blowout)
  const harborCurb = document.createElement('canvas');
  harborCurb.width = 64;
  harborCurb.height = 256;
  {
    const ctx = harborCurb.getContext('2d')!;
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 64, 256);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(10, 0, 44, 256);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(18, 0, 28, 256);
    for (let y = 0; y < 256; y += 64) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, y, 64, 10);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(12, y + 14, 40, 34);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(20, y + 20, 24, 22);
    }
  }

  // =========================================================================
  // 5. ORBITAL — Clash Royale Electro Valley Starlight Arena
  // =========================================================================
  const orbitalRoad = document.createElement('canvas');
  orbitalRoad.width = 512;
  orbitalRoad.height = 1024;
  {
    const ctx = orbitalRoad.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, '#1e1b4b');
    g.addColorStop(0.25, '#312e81');
    g.addColorStop(0.5, '#4338ca');
    g.addColorStop(0.75, '#312e81');
    g.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);

    for (let y = 0; y < 1024; y += 128) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fillRect(28, y, 456, 6);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.4)';
      ctx.fillRect(28, y + 6, 456, 4);
    }
    ctx.fillStyle = '#facc15';
    ctx.fillRect(8, 0, 14, 1024);
    ctx.fillRect(490, 0, 14, 1024);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(24, 0, 8, 1024);
    ctx.fillRect(480, 0, 8, 1024);
    for (let y = 18; y < 1024; y += 128) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(246, y, 20, 74, 6);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(251, y + 6, 10, 62);
    }
  }

  const packMeadow: BiomeTexturePack = {
    road: makeAnisoTex(meadowRoad, 1, 11, maxAniso),
    curb: makeAnisoTex(meadowCurb, 1, 24, maxAniso),
    terrain: makeAnisoTex(meadowTerrain, 4, 14, maxAniso),
  };
  const packVillage: BiomeTexturePack = {
    road: makeAnisoTex(villageRoad, 1, 11, maxAniso),
    curb: makeAnisoTex(villageCurb, 1, 24, maxAniso),
    terrain: makeAnisoTex(villageTerrain, 4, 14, maxAniso),
  };
  const packMountain: BiomeTexturePack = {
    road: makeAnisoTex(mountainRoad, 1, 11, maxAniso),
    curb: makeAnisoTex(mountainCurb, 1, 24, maxAniso),
    terrain: makeAnisoTex(mountainTerrain, 3, 14, maxAniso),
  };
  const packHarbor: BiomeTexturePack = {
    road: makeAnisoTex(harborRoad, 1, 11, maxAniso),
    curb: makeAnisoTex(harborCurb, 1, 24, maxAniso),
    terrain: makeAnisoTex(mountainTerrain, 2, 14, maxAniso),
  };
  const packOrbital: BiomeTexturePack = {
    road: makeAnisoTex(orbitalRoad, 1, 11, maxAniso),
    curb: makeAnisoTex(harborCurb, 1, 24, maxAniso),
    terrain: makeAnisoTex(mountainTerrain, 2, 14, maxAniso),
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

// =========================================================================
// HAND-PAINTED CLASH ROYALE STYLIZED PROP TEXTURE GENERATORS
// =========================================================================
function createAshlarStoneTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 6;
  const rh = 256 / rows;
  const colors = ['#d6cab8', '#c4b8a6', '#ddd2c1', '#b7ab9a'];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 32;
    for (let x = -32; x < 288; x += 64) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(x + off + 2, r * rh + 2, 60, rh - 4, 7);
      ctx.fill();
      ctx.fillStyle = colors[(r * 3 + Math.floor(x / 64) + 8) % colors.length];
      ctx.beginPath();
      ctx.roundRect(x + off + 4, r * rh + 4, 56, rh - 9, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillRect(x + off + 8, r * rh + 7, 46, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createScallopedRoofTex(baseHex: string, lightHex: string, darkHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, 256, 256);
  const rowH = 32;
  for (let row = 0; row < 8; row++) {
    const y = row * rowH;
    const off = (row % 2) * 20;
    for (let x = -20; x < 280; x += 40) {
      ctx.fillStyle = darkHex;
      ctx.beginPath();
      ctx.roundRect(x + off + 1, y + 2, 38, rowH + 2, [4, 4, 14, 14]);
      ctx.fill();
      ctx.fillStyle = baseHex;
      ctx.beginPath();
      ctx.roundRect(x + off + 3, y + 2, 34, rowH - 3, [3, 3, 12, 12]);
      ctx.fill();
      ctx.fillStyle = lightHex;
      ctx.fillRect(x + off + 8, y + 6, 24, 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createHalfTimberWallTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // Warm cream medieval plaster
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#fff7e6');
  g.addColorStop(1, '#ebd9be');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Chunky dark oak half-timber frame & diagonal cross braces (classic Clash Royale village!)
  ctx.fillStyle = '#5c3820';
  ctx.fillRect(0, 0, 256, 20);
  ctx.fillRect(0, 234, 256, 22);
  ctx.fillRect(0, 118, 256, 16);
  ctx.fillRect(0, 0, 20, 256);
  ctx.fillRect(236, 0, 20, 256);
  ctx.fillRect(118, 0, 18, 256);

  ctx.strokeStyle = '#6f4528';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(14, 124);
  ctx.lineTo(124, 14);
  ctx.moveTo(128, 14);
  ctx.lineTo(242, 124);
  ctx.stroke();

  // Subtle wood highlight edges
  ctx.fillStyle = '#8b5a34';
  ctx.fillRect(4, 4, 248, 4);
  ctx.fillRect(4, 122, 248, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createBarkTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6e472b';
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? '#54331d' : '#855836';
    ctx.fillRect(x, 0, 8, 128);
    ctx.fillStyle = '#412514';
    ctx.fillRect(x + 8, (x * 7) % 64, 3, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createCliffRockTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c6b7a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 36; i++) {
    const x = (i * 53) % 256;
    const y = (i * 71) % 256;
    ctx.fillStyle = i % 3 === 0 ? '#788898' : i % 3 === 1 ? '#455362' : '#4a7c4e';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 48, y + 12);
    ctx.lineTo(x + 32, y + 44);
    ctx.lineTo(x - 12, y + 32);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createRoyalBannerTex(primaryHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 128, 256);
  // Gold embroidered royal border
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 112, 240);
  // Iconic Clash-style Crown Emblem in the center!
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(28, 146);
  ctx.lineTo(24, 92);
  ctx.lineTo(48, 114);
  ctx.lineTo(64, 82);
  ctx.lineTo(80, 114);
  ctx.lineTo(104, 92);
  ctx.lineTo(100, 146);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(32, 134, 64, 10);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterfallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, '#0284c7');
  g.addColorStop(0.22, '#38bdf8');
  g.addColorStop(0.5, '#e0f2fe');
  g.addColorStop(0.78, '#38bdf8');
  g.addColorStop(1, '#0284c7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 46; i++) {
    const x = (i * 23) % 116;
    const y = (i * 41) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.82)' : 'rgba(186,230,253,0.52)';
    ctx.beginPath();
    ctx.roundRect(x, y, 8, 38 + (i % 24), 4);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Studio-Grade Western Stylized Cartoon (Clash Royale) 3D Landmark Builder.
 * Every prop uses painterly textures, chunky beveled architecture, multi-cluster foliage,
 * and royal gold/cobalt accents for 100% consistent visual craft across all 5 biomes.
 */
export class ScenerySculptor {
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private textures: THREE.CanvasTexture[] = [];

  private mStoneBrick: THREE.MeshStandardMaterial;
  private mHalfTimber: THREE.MeshStandardMaterial;
  private mRoofTerracotta: THREE.MeshStandardMaterial;
  private mRoofBlueSlate: THREE.MeshStandardMaterial;
  private mBark: THREE.MeshStandardMaterial;
  private mCliffRock: THREE.MeshStandardMaterial;
  private mWoodDark: THREE.MeshStandardMaterial;
  private mWoodWarm: THREE.MeshStandardMaterial;
  private mSnow: THREE.MeshStandardMaterial;
  private mLeafDeep: THREE.MeshStandardMaterial;
  private mLeafMid: THREE.MeshStandardMaterial;
  private mLeafSun: THREE.MeshStandardMaterial;
  private mPineDeep: THREE.MeshStandardMaterial;
  private mPineMid: THREE.MeshStandardMaterial;
  private mBlossomDeep: THREE.MeshStandardMaterial;
  private mBlossomPink: THREE.MeshStandardMaterial;
  private mBlossomCream: THREE.MeshStandardMaterial;
  private mHayGold: THREE.MeshStandardMaterial;
  private mWindowGlow: THREE.MeshStandardMaterial;
  private mLanternRed: THREE.MeshStandardMaterial;
  private mGoldTrim: THREE.MeshStandardMaterial;
  private mIronDark: THREE.MeshStandardMaterial;
  private mCanvasSail: THREE.MeshStandardMaterial;
  private mBannerBlue: THREE.MeshStandardMaterial;
  private mBannerCrimson: THREE.MeshStandardMaterial;
  private mCloudWhite: THREE.MeshStandardMaterial;
  private mFlameGlow: THREE.MeshBasicMaterial;
  private mOrbitalDark: THREE.MeshStandardMaterial;
  private mOrbitalGlow: THREE.MeshStandardMaterial;

  constructor() {
    const regTex = (t: THREE.CanvasTexture) => {
      this.textures.push(t);
      return t;
    };
    const mk = (p: THREE.MeshStandardMaterialParameters) => {
      const m = new THREE.MeshStandardMaterial(p);
      this.mats.push(m);
      return m;
    };

    const stoneTex = regTex(createAshlarStoneTex());
    const timberTex = regTex(createHalfTimberWallTex());
    const roofRedTex = regTex(createScallopedRoofTex('#d95326', '#f97316', '#7c2d12'));
    const roofBlueTex = regTex(createScallopedRoofTex('#2563eb', '#60a5fa', '#1e3a8a'));
    const barkTex = regTex(createBarkTex());
    const cliffTex = regTex(createCliffRockTex());
    const bannerBlueTex = regTex(createRoyalBannerTex('#1d4ed8'));
    const bannerRedTex = regTex(createRoyalBannerTex('#dc2626'));

    this.mStoneBrick = mk({ map: stoneTex, roughness: 0.72, metalness: 0.08 });
    this.mHalfTimber = mk({ map: timberTex, roughness: 0.76, metalness: 0.04 });
    this.mRoofTerracotta = mk({ map: roofRedTex, roughness: 0.56, metalness: 0.08 });
    this.mRoofBlueSlate = mk({ map: roofBlueTex, roughness: 0.48, metalness: 0.16 });
    this.mBark = mk({ map: barkTex, roughness: 0.86, metalness: 0.02 });
    this.mCliffRock = mk({ map: cliffTex, roughness: 0.82, metalness: 0.08 });
    this.mWoodDark = mk({ color: 0x4e2f1b, roughness: 0.8, metalness: 0.05 });
    this.mWoodWarm = mk({ color: 0x9b6236, roughness: 0.72, metalness: 0.06 });
    this.mSnow = mk({ color: 0xf8fafc, roughness: 0.44, metalness: 0.05 });
    this.mLeafDeep = mk({ color: 0x266b1e, roughness: 0.78, metalness: 0.02 });
    this.mLeafMid = mk({ color: 0x4ca62a, roughness: 0.72, metalness: 0.02 });
    this.mLeafSun = mk({ color: 0x8ad636, roughness: 0.66, metalness: 0.02 });
    this.mPineDeep = mk({ color: 0x164a32, roughness: 0.82, metalness: 0.02 });
    this.mPineMid = mk({ color: 0x26734a, roughness: 0.74, metalness: 0.02 });
    this.mBlossomDeep = mk({ color: 0xdb2777, roughness: 0.68, metalness: 0.02 });
    this.mBlossomPink = mk({
      color: 0xf472b6,
      emissive: 0xbe185d,
      emissiveIntensity: 0.14,
      roughness: 0.62,
      metalness: 0.02,
    });
    this.mBlossomCream = mk({ color: 0xfce7f3, roughness: 0.58, metalness: 0.02 });
    this.mHayGold = mk({ color: 0xeab308, roughness: 0.84, metalness: 0.04 });
    this.mWindowGlow = mk({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.55,
      roughness: 0.2,
      metalness: 0.1,
    });
    this.mLanternRed = mk({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.35,
      roughness: 0.3,
      metalness: 0.05,
    });
    this.mGoldTrim = mk({ color: 0xfbbf24, roughness: 0.22, metalness: 0.82 });
    this.mIronDark = mk({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 });
    this.mCanvasSail = mk({ color: 0xfffbeb, roughness: 0.68, metalness: 0.02, side: THREE.DoubleSide });
    this.mBannerBlue = mk({ map: bannerBlueTex, roughness: 0.64, metalness: 0.08, side: THREE.DoubleSide });
    this.mBannerCrimson = mk({ map: bannerRedTex, roughness: 0.64, metalness: 0.08, side: THREE.DoubleSide });
    this.mCloudWhite = mk({ color: 0xffffff, roughness: 0.9, metalness: 0.0, transparent: true, opacity: 0.88 });
    this.mFlameGlow = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    this.mats.push(this.mFlameGlow);
    this.mOrbitalDark = mk({ color: 0x1e293b, roughness: 0.3, metalness: 0.82 });
    this.mOrbitalGlow = mk({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.65,
      roughness: 0.18,
      metalness: 0.35,
    });
  }

  private g<T extends THREE.BufferGeometry>(geo: T): T {
    this.geos.push(geo);
    return geo;
  }

  /** Helper: Builds a fluttering Clash Royale Royal Pennant Banner Pole */
  private buildRoyalBannerPole(crimson: boolean): { poleGroup: THREE.Group; flag: THREE.Mesh } {
    const poleGroup = new THREE.Group();
    const base = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.32, 0.44, 0.42, 6)), this.mStoneBrick);
    base.position.y = 0.21;
    const pole = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.08, 0.11, 4.1, 8)), this.mWoodDark);
    pole.position.y = 2.15;
    const finial = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.24, 0)), this.mGoldTrim);
    finial.position.y = 4.35;
    const crossbar = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.055, 0.055, 1.35, 6).rotateZ(Math.PI / 2)), this.mGoldTrim);
    crossbar.position.set(0.62, 3.85, 0);

    const flagGeo = this.g(new THREE.PlaneGeometry(1.18, 2.05, 2, 4));
    // Anchor flag at top edge so it sways gracefully from the crossbar
    flagGeo.translate(0, -1.02, 0);
    const flag = new THREE.Mesh(flagGeo, crimson ? this.mBannerCrimson : this.mBannerBlue);
    flag.position.set(0.66, 3.82, 0);
    poleGroup.add(base, pole, finial, crossbar, flag);
    return { poleGroup, flag };
  }

  /**
   * 1. CLASH ROYALE STYLIZED TIMBER-AND-STONE WINDMILL
   * Ashlar stone plinth + half-timbered tower + timber balcony + scalloped terracotta roof +
   * lattice-frame rotating sails + warm glowing dormer window!
   */
  private buildWindmill(): { group: THREE.Group; rotor: THREE.Group } {
    const group = new THREE.Group();

    // Octagonal Ashlar Stone Foundation Plinth
    const base = new THREE.Mesh(this.g(new THREE.CylinderGeometry(1.88, 2.22, 1.9, 8)), this.mStoneBrick);
    base.position.y = 0.95;
    const trimRing = new THREE.Mesh(this.g(new THREE.TorusGeometry(1.9, 0.14, 6, 8).rotateX(Math.PI / 2)), this.mWoodDark);
    trimRing.position.y = 1.9;

    // Half-Timbered Tapered Mill Tower
    const tower = new THREE.Mesh(this.g(new THREE.CylinderGeometry(1.25, 1.82, 4.6, 8)), this.mHalfTimber);
    tower.position.y = 4.2;

    // Chunky Wooden Balcony Deck + 8 Baluster Posts
    const balcony = new THREE.Mesh(this.g(new THREE.CylinderGeometry(2.15, 1.92, 0.24, 8)), this.mWoodWarm);
    balcony.position.y = 2.15;
    const railRing = new THREE.Mesh(this.g(new THREE.TorusGeometry(2.05, 0.08, 6, 8).rotateX(Math.PI / 2)), this.mWoodDark);
    railRing.position.y = 2.72;
    const postGeo = this.g(new THREE.BoxGeometry(0.11, 0.62, 0.11));
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      const p = new THREE.Mesh(postGeo, this.mWoodDark);
      p.position.set(Math.cos(a) * 2.02, 2.45, Math.sin(a) * 2.02);
      group.add(p);
    }

    // Scalloped Terracotta Shingle Dome Roof + Gold Weathervane Finial
    const roof = new THREE.Mesh(this.g(new THREE.ConeGeometry(1.75, 2.45, 8)), this.mRoofTerracotta);
    roof.position.y = 7.65;
    const roofRim = new THREE.Mesh(this.g(new THREE.TorusGeometry(1.68, 0.12, 6, 8).rotateX(Math.PI / 2)), this.mWoodDark);
    roofRim.position.y = 6.5;
    const spire = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.24, 0.95, 6)), this.mGoldTrim);
    spire.position.y = 9.15;

    // Arched Wooden Mill Door + Glowing Mullioned Window
    const doorFrame = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.05, 1.48, 0.28)), this.mWoodDark);
    doorFrame.position.set(0, 0.78, 1.95);
    const doorPanel = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.82, 1.32, 0.32)), this.mWoodWarm);
    doorPanel.position.set(0, 0.76, 1.96);
    const winFrame = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.84, 0.94, 0.24)), this.mWoodDark);
    winFrame.position.set(0, 4.15, 1.56);
    const winGlass = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.64, 0.74, 0.28)), this.mWindowGlow);
    winGlass.position.set(0, 4.15, 1.57);

    // Intricate 4-Blade Timber Lattice Windmill Rotor
    const rotor = new THREE.Group();
    rotor.position.set(0, 6.25, 1.45);
    const hub = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.38, 0.44, 0.65, 10).rotateX(Math.PI / 2)),
      this.mIronDark,
    );
    const hubCap = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.32, 10, 8)), this.mGoldTrim);
    hubCap.position.z = 0.28;
    rotor.add(hub, hubCap);

    const sparGeo = this.g(new THREE.BoxGeometry(0.18, 4.5, 0.14));
    const rungGeo = this.g(new THREE.BoxGeometry(1.02, 0.08, 0.09));
    const sailGeo = this.g(new THREE.BoxGeometry(0.92, 3.45, 0.05));
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Group();
      blade.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(sparGeo, this.mWoodDark);
      spar.position.y = 2.25;
      const sail = new THREE.Mesh(sailGeo, this.mCanvasSail);
      sail.position.set(0.5, 2.55, 0.04);
      blade.add(spar, sail);
      for (let r = 0; r < 5; r++) {
        const rung = new THREE.Mesh(rungGeo, this.mWoodDark);
        rung.position.set(0.46, 1.15 + r * 0.72, 0.07);
        blade.add(rung);
      }
      rotor.add(blade);
    }

    group.add(base, trimRing, tower, balcony, railRing, roof, roofRim, spire, doorFrame, doorPanel, winFrame, winGlass, rotor);
    return { group, rotor };
  }

  /**
   * 2. CLASH ROYALE STYLIZED MULTI-CLUSTER OAK GROVE + FARM PROPS & BANNER
   * Gnarled flared trunk + 8 sculpted layered foliage clusters (deep -> mid -> sunlit!) + hay bales / barrels!
   */
  private buildMeadowGrove(variant: number, side: -1 | 1): { group: THREE.Group; swayPart?: THREE.Object3D } {
    const g = new THREE.Group();

    // Flared Gnarled Trunk + Forked Branches
    const rootFlare = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.42, 0.78, 0.72, 7)), this.mBark);
    rootFlare.position.y = 0.36;
    const trunk = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.28, 0.48, 2.5, 7)), this.mBark);
    trunk.position.y = 1.55;
    const branchL = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.14, 0.24, 1.35, 6)), this.mBark);
    branchL.position.set(-0.55, 2.65, 0.15);
    branchL.rotation.z = 0.52;
    const branchR = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.14, 0.22, 1.25, 6)), this.mBark);
    branchR.position.set(0.55, 2.55, -0.15);
    branchR.rotation.z = -0.48;
    g.add(rootFlare, trunk, branchL, branchR);

    // 8 Layered Chunky Stylized Cartoon Foliage Puffs (Rich 3-Tone Depth — NO single sphere!)
    const puffs: { pos: [number, number, number]; r: number; mat: THREE.MeshStandardMaterial }[] = [
      { pos: [0, 3.05, 0], r: 1.42, mat: this.mLeafDeep },
      { pos: [-1.05, 3.15, 0.35], r: 1.05, mat: this.mLeafDeep },
      { pos: [1.02, 3.05, -0.3], r: 1.02, mat: this.mLeafDeep },
      { pos: [0.2, 3.65, 0.45], r: 1.22, mat: this.mLeafMid },
      { pos: [-0.85, 3.72, -0.35], r: 1.08, mat: this.mLeafMid },
      { pos: [0.95, 3.62, 0.32], r: 0.98, mat: this.mLeafMid },
      { pos: [-0.18, 4.35, 0.12], r: 0.96, mat: this.mLeafSun },
      { pos: [0.58, 4.18, -0.15], r: 0.78, mat: this.mLeafSun },
    ];
    for (const p of puffs) {
      const m = new THREE.Mesh(this.g(new THREE.IcosahedronGeometry(p.r, 1)), p.mat);
      m.position.set(...p.pos);
      m.scale.set(1.12, 0.86, 1.08);
      g.add(m);
    }

    let swayPart: THREE.Object3D | undefined;
    if (variant % 3 === 0) {
      // Strapped Golden Farm Hay Bale + Iron-Banded Wooden Barrel
      const hay = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.76, 0.82, 1.35, 10).rotateZ(Math.PI / 2)), this.mHayGold);
      hay.position.set(-side * 1.45, 0.72, 1.05);
      const strap1 = new THREE.Mesh(this.g(new THREE.TorusGeometry(0.79, 0.045, 6, 14).rotateY(Math.PI / 2)), this.mWoodDark);
      strap1.position.set(-side * 1.15, 0.72, 1.05);
      const strap2 = new THREE.Mesh(this.g(new THREE.TorusGeometry(0.79, 0.045, 6, 14).rotateY(Math.PI / 2)), this.mWoodDark);
      strap2.position.set(-side * 1.75, 0.72, 1.05);
      g.add(hay, strap1, strap2);
    } else if (variant % 3 === 1) {
      // Fluttering Clash Royale Blue & Gold Pennant Banner beside the country road!
      const { poleGroup, flag } = this.buildRoyalBannerPole(false);
      poleGroup.position.set(-side * 1.55, 0, 1.1);
      poleGroup.rotation.y = side === -1 ? 0.25 : Math.PI - 0.25;
      g.add(poleGroup);
      swayPart = flag;
    } else {
      // Cluster of Stylized Golden Rapeseed Bushes + Mossy Boulder
      const rock = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(0.74, 0)), this.mStoneBrick);
      rock.scale.set(1.3, 0.78, 1.1);
      rock.position.set(-side * 1.45, 0.42, 0.95);
      g.add(rock);
      for (let i = 0; i < 3; i++) {
        const bush = new THREE.Mesh(this.g(new THREE.IcosahedronGeometry(0.56, 1)), i === 1 ? this.mLeafSun : this.mHayGold);
        bush.scale.set(1.25, 0.72, 1.18);
        bush.position.set(-side * (0.9 + i * 0.65), 0.34, 1.35 - (i % 2) * 0.4);
        g.add(bush);
      }
    }

    return { group: g, swayPart };
  }

  /**
   * 3. CLASH ROYALE STORYBOOK HALF-TIMBERED VILLAGE COTTAGE
   * Ashlar stone plinth + half-timbered plaster walls + overhanging scalloped shingle roof +
   * timber bargeboards + glowing mullioned bay windows + stone chimney + warm lantern!
   */
  private buildVillageCottage(blueRoof: boolean): THREE.Group {
    const g = new THREE.Group();

    // Ashlar Stone Plinth Foundation
    const plinth = new THREE.Mesh(this.g(new THREE.BoxGeometry(4.4, 0.68, 3.85)), this.mStoneBrick);
    plinth.position.y = 0.34;

    // Half-Timbered Cream & Oak Walls
    const walls = new THREE.Mesh(this.g(new THREE.BoxGeometry(4.0, 2.7, 3.4)), this.mHalfTimber);
    walls.position.y = 2.02;

    // Steep Overhanging Scalloped Shingle Gable Roof (Royal Blue or Terracotta!)
    const roofMat = blueRoof ? this.mRoofBlueSlate : this.mRoofTerracotta;
    const slopeGeo = this.g(new THREE.BoxGeometry(4.78, 0.28, 2.68));
    const slopeL = new THREE.Mesh(slopeGeo, roofMat);
    slopeL.position.set(0, 3.92, -0.96);
    slopeL.rotation.x = -0.62;
    const slopeR = new THREE.Mesh(slopeGeo, roofMat);
    slopeR.position.set(0, 3.92, 0.96);
    slopeR.rotation.x = 0.62;

    // Chunky Dark Oak Ridge Beam + Gold Roof Finials (iconic Clash Royale silhouette!)
    const ridge = new THREE.Mesh(this.g(new THREE.BoxGeometry(5.05, 0.32, 0.38)), this.mWoodDark);
    ridge.position.y = 4.72;
    const finGeo = this.g(new THREE.OctahedronGeometry(0.28, 0));
    const finL = new THREE.Mesh(finGeo, this.mGoldTrim);
    finL.position.set(-2.45, 5.05, 0);
    const finR = new THREE.Mesh(finGeo, this.mGoldTrim);
    finR.position.set(2.45, 5.05, 0);

    // Gable End Triangles (prevents hollow gaps under the pitched roof!)
    const gableGeo = this.g(new THREE.ConeGeometry(1.72, 1.38, 4).rotateY(Math.PI / 4));
    const gable = new THREE.Mesh(gableGeo, this.mHalfTimber);
    gable.scale.set(1.62, 1.0, 1.38);
    gable.position.set(0, 3.92, 0);

    // Warm Glowing Mullioned Bay Windows + Timber Flower Boxes
    for (const side of [-1, 1]) {
      const wFrame = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.26, 1.05, 1.05)), this.mWoodDark);
      wFrame.position.set(side * 2.02, 2.05, 0.45);
      const wGlass = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.3, 0.82, 0.82)), this.mWindowGlow);
      wGlass.position.set(side * 2.02, 2.05, 0.45);
      const sill = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.42, 0.2, 1.18)), this.mWoodWarm);
      sill.position.set(side * 2.08, 1.48, 0.45);
      const flowers = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.34, 0.22, 1.0)), this.mBlossomPink);
      flowers.position.set(side * 2.1, 1.65, 0.45);
      g.add(wFrame, wGlass, sill, flowers);
    }

    // Arched Oak Door + Wooden Entry Awning
    const doorFrame = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.12, 1.85, 0.22)), this.mWoodDark);
    doorFrame.position.set(0, 1.54, 1.72);
    const door = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.88, 1.68, 0.26)), this.mWoodWarm);
    door.position.set(0, 1.52, 1.73);
    const awning = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.55, 0.16, 0.78)), roofMat);
    awning.position.set(0, 2.6, 2.02);
    awning.rotation.x = 0.35;

    // Ashlar Stone Chimney + 3 Graduated Rising Cartoon Smoke Puffs
    const chimney = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.76, 1.95, 0.76)), this.mStoneBrick);
    chimney.position.set(-1.25, 4.82, -0.62);
    const chimCap = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.92, 0.2, 0.92)), this.mWoodDark);
    chimCap.position.set(-1.25, 5.82, -0.62);
    const puff1 = new THREE.Mesh(this.g(new THREE.IcosahedronGeometry(0.28, 1)), this.mCloudWhite);
    puff1.position.set(-1.18, 6.26, -0.58);
    const puff2 = new THREE.Mesh(this.g(new THREE.IcosahedronGeometry(0.38, 1)), this.mCloudWhite);
    puff2.position.set(-0.98, 6.72, -0.45);
    const puff3 = new THREE.Mesh(this.g(new THREE.IcosahedronGeometry(0.46, 1)), this.mCloudWhite);
    puff3.position.set(-0.68, 7.22, -0.28);

    g.add(
      plinth,
      walls,
      gable,
      slopeL,
      slopeR,
      ridge,
      finL,
      finR,
      doorFrame,
      door,
      awning,
      chimney,
      chimCap,
      puff1,
      puff2,
      puff3,
    );
    return g;
  }

  /**
   * 4. CLASH ROYALE MULTI-CLUSTER BLOSSOM TREE + SWINGING RED-GOLD LANTERN POST
   * Sculpted multi-branch trunk + 9 layered blossom clouds (deep rose -> pink -> soft ivory)!
   */
  private buildBlossomTreeWithLantern(side: -1 | 1): { group: THREE.Group; swayPart: THREE.Object3D } {
    const g = new THREE.Group();

    const root = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.36, 0.68, 0.65, 7)), this.mBark);
    root.position.y = 0.32;
    const trunk = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.24, 0.42, 2.6, 7)), this.mBark);
    trunk.position.y = 1.5;
    trunk.rotation.z = -side * 0.14;
    const b1 = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.14, 0.22, 1.45, 6)), this.mBark);
    b1.position.set(-side * 0.62, 2.6, 0.15);
    b1.rotation.z = side * 0.52;
    const b2 = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.12, 0.2, 1.35, 6)), this.mBark);
    b2.position.set(side * 0.55, 2.75, -0.2);
    b2.rotation.z = -side * 0.45;
    g.add(root, trunk, b1, b2);

    const clusters: { pos: [number, number, number]; r: number; mat: THREE.MeshStandardMaterial }[] = [
      { pos: [-side * 0.2, 3.05, 0], r: 1.35, mat: this.mBlossomDeep },
      { pos: [-side * 1.12, 2.95, 0.32], r: 1.0, mat: this.mBlossomDeep },
      { pos: [side * 0.9, 3.12, -0.3], r: 0.98, mat: this.mBlossomDeep },
      { pos: [-side * 0.35, 3.65, 0.45], r: 1.18, mat: this.mBlossomPink },
      { pos: [side * 0.72, 3.75, 0.28], r: 1.05, mat: this.mBlossomPink },
      { pos: [-side * 1.05, 3.55, -0.4], r: 0.96, mat: this.mBlossomPink },
      { pos: [0.05, 4.3, 0.1], r: 0.94, mat: this.mBlossomCream },
      { pos: [side * 0.62, 4.18, -0.12], r: 0.76, mat: this.mBlossomCream },
      { pos: [-side * 0.72, 4.02, 0.15], r: 0.72, mat: this.mBlossomCream },
    ];
    for (const c of clusters) {
      const m = new THREE.Mesh(this.g(new THREE.IcosahedronGeometry(c.r, 1)), c.mat);
      m.position.set(...c.pos);
      m.scale.set(1.16, 0.82, 1.12);
      g.add(m);
    }

    // Ornate Stone-Plinth Village Timber Lantern Post with Swinging Lantern
    const stoneBase = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.28, 0.38, 0.45, 6)), this.mStoneBrick);
    stoneBase.position.set(-side * 1.48, 0.22, 0.85);
    const post = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.11, 0.14, 3.55, 6)), this.mWoodDark);
    post.position.set(-side * 1.48, 1.95, 0.85);
    const arm = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.05, 0.14, 0.14)), this.mWoodDark);
    arm.position.set(-side * 1.9, 3.55, 0.85);
    const roofCap = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.38, 0.32, 6)), this.mRoofBlueSlate);
    roofCap.position.set(-side * 1.48, 3.85, 0.85);

    const lanternPivot = new THREE.Group();
    lanternPivot.position.set(-side * 2.3, 3.5, 0.85);
    const cord = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 6)), this.mGoldTrim);
    cord.position.y = -0.18;
    const body = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.34, 10, 8)), this.mLanternRed);
    body.scale.set(0.92, 1.22, 0.92);
    body.position.y = -0.58;
    const capT = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.2, 0.28, 0.12, 8)), this.mGoldTrim);
    capT.position.y = -0.26;
    const capB = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.28, 0.16, 0.12, 8)), this.mGoldTrim);
    capB.position.y = -0.92;
    const tassel = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.09, 0.34, 6)), this.mGoldTrim);
    tassel.position.y = -1.14;
    lanternPivot.add(cord, body, capT, capB, tassel);

    g.add(stoneBase, post, arm, roofCap, lanternPivot);
    return { group: g, swayPart: lanternPivot };
  }

  /**
   * 5. CLASH ROYALE HOG MOUNTAIN CRAG + MULTI-TIER ALPINE PINE + ANIMATED WATERFALL + TORCH BRAZIER
   */
  private buildMountainCrag(
    withWaterfall: boolean,
    side: -1 | 1,
  ): { group: THREE.Group; waterfallTex?: THREE.CanvasTexture } {
    const g = new THREE.Group();
    const peakH = withWaterfall ? 16.5 : 13.8;

    // Faceted Painterly Granite Mountain Spire + Secondary Buttresses + Snow Summit
    const peak = new THREE.Mesh(this.g(new THREE.ConeGeometry(5.8, peakH, 6)), this.mCliffRock);
    peak.position.set(side * 4.0, peakH * 0.44, 0);
    const buttress = new THREE.Mesh(this.g(new THREE.ConeGeometry(4.2, 8.6, 6)), this.mCliffRock);
    buttress.position.set(side * 1.4, 3.4, 2.3);
    const snowCap = new THREE.Mesh(this.g(new THREE.ConeGeometry(2.3, 4.6, 6)), this.mSnow);
    snowCap.position.set(side * 4.0, peakH * 0.81, 0);
    g.add(peak, buttress, snowCap);

    // 4-Tier Stylized Cartoon Alpine Pine clinging beside the cliff curve
    const pTrunk = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.2, 0.34, 2.1, 6)), this.mBark);
    pTrunk.position.set(-side * 1.15, 1.05, 1.5);
    g.add(pTrunk);
    const tierRadii = [1.55, 1.26, 0.96, 0.62];
    for (let t = 0; t < 4; t++) {
      const cone = new THREE.Mesh(
        this.g(new THREE.ConeGeometry(tierRadii[t], 1.65 - t * 0.14, 7)),
        t % 2 === 0 ? this.mPineDeep : this.mPineMid,
      );
      cone.position.set(-side * 1.15, 2.0 + t * 0.95, 1.5);
      g.add(cone);
    }

    // Medieval Stone Torch Brazier lighting the mountain switchback!
    const brazierBase = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.32, 0.46, 1.45, 6)), this.mStoneBrick);
    brazierBase.position.set(-side * 2.1, 0.72, -1.6);
    const bowl = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.48, 0.28, 0.36, 8)), this.mIronDark);
    bowl.position.set(-side * 2.1, 1.58, -1.6);
    const flame = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.34, 0)), this.mFlameGlow);
    flame.scale.set(0.85, 1.45, 0.85);
    flame.position.set(-side * 2.1, 1.98, -1.6);
    g.add(brazierBase, bowl, flame);

    let waterfallTex: THREE.CanvasTexture | undefined;
    if (withWaterfall) {
      waterfallTex = createWaterfallTexture();
      this.textures.push(waterfallTex);
      const wfMat = new THREE.MeshBasicMaterial({
        map: waterfallTex,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      });
      this.mats.push(wfMat);
      const wf = new THREE.Mesh(this.g(new THREE.PlaneGeometry(2.6, 11.4)), wfMat);
      wf.position.set(side * 1.45, 5.4, 0.65);
      wf.rotation.y = side === -1 ? 0.56 : -0.56;
      // Frothy Cartoon Mist Cloud Cluster at waterfall base!
      for (let m = 0; m < 3; m++) {
        const foam = new THREE.Mesh(this.g(new THREE.IcosahedronGeometry(1.15 - m * 0.15, 1)), this.mCloudWhite);
        foam.scale.set(1.35, 0.68, 1.2);
        foam.position.set(side * (0.95 + m * 0.6), 0.35 + (m % 2) * 0.22, 0.8 + (m - 1) * 0.55);
        g.add(foam);
      }
      g.add(wf);
    }

    return { group: g, waterfallTex };
  }

  /**
   * 6. CLASH ROYALE MOUNTAIN GORGE OUTCROP + CARTOON CLOUD PUFFS + CRIMSON WIND BANNER
   */
  private buildGorgeCloudOutcrop(side: -1 | 1): { group: THREE.Group; swayPart: THREE.Object3D } {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(2.2, 0)), this.mCliffRock);
    rock.scale.set(1.2, 1.45, 1.1);
    rock.position.set(side * 1.35, -1.6, 0);

    // Puffy Stylized Cartoon Cloud Sea Cluster drifting below the cliff!
    const c1 = new THREE.Mesh(this.g(new THREE.IcosahedronGeometry(2.5, 1)), this.mCloudWhite);
    c1.scale.set(1.75, 0.62, 1.4);
    c1.position.set(side * 5.2, -3.1, 0.4);
    const c2 = new THREE.Mesh(this.g(new THREE.IcosahedronGeometry(1.9, 1)), this.mCloudWhite);
    c2.scale.set(1.55, 0.58, 1.35);
    c2.position.set(side * 8.4, -3.8, -1.1);

    const { poleGroup, flag } = this.buildRoyalBannerPole(true);
    poleGroup.position.set(-side * 0.45, 0, 0);
    poleGroup.rotation.y = side === 1 ? Math.PI - 0.3 : 0.3;

    g.add(rock, c1, c2, poleGroup);
    return { group: g, swayPart: flag };
  }

  /**
   * 7. CLASH ROYALE ELECTRO VALLEY ARCANE TESLA MONOLITH (Orbital)
   */
  private buildOrbitalMonolith(): { group: THREE.Group; rotor: THREE.Object3D } {
    const g = new THREE.Group();
    const base = new THREE.Mesh(this.g(new THREE.CylinderGeometry(1.08, 1.45, 1.25, 6)), this.mStoneBrick);
    base.position.y = 0.62;
    const collar = new THREE.Mesh(this.g(new THREE.TorusGeometry(1.12, 0.14, 6, 6).rotateX(Math.PI / 2)), this.mGoldTrim);
    collar.position.y = 1.25;
    const spire = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.36, 0.78, 6.2, 6)), this.mOrbitalDark);
    spire.position.y = 4.25;
    const ring = new THREE.Mesh(this.g(new THREE.TorusGeometry(1.42, 0.15, 8, 20)), this.mGoldTrim);
    ring.position.y = 5.5;
    const innerRing = new THREE.Mesh(this.g(new THREE.TorusGeometry(1.05, 0.08, 6, 16)), this.mOrbitalGlow);
    innerRing.rotation.x = Math.PI / 2;
    ring.add(innerRing);
    const gem = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.68, 0)), this.mOrbitalGlow);
    gem.position.y = 5.5;
    g.add(base, collar, spire, ring, gem);
    return { group: g, rotor: ring };
  }

  /**
   * Builds all scrolling roadside landmark prop slots for each biome (Zero GC during gameplay!).
   */
  public buildAllBiomeScenery(roadHalfWidth: number): Record<BiomeId, SceneryPropSlot[]> {
    const makeMeadow = (): SceneryPropSlot[] => {
      const slots: SceneryPropSlot[] = [];
      for (let i = 0; i < 12; i++) {
        const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
        const zSeed = i * 11.8;
        if (i === 1 || i === 5 || i === 9) {
          const { group, rotor } = this.buildWindmill();
          group.rotation.y = side === -1 ? 0.45 : -0.45;
          slots.push({
            group,
            side,
            lateralOffset: roadHalfWidth + 6.4,
            baseYOffset: 0.36,
            zSeed,
            spinPart: rotor,
          });
        } else {
          const { group, swayPart } = this.buildMeadowGrove(i, side);
          slots.push({
            group,
            side,
            lateralOffset: roadHalfWidth + 2.9 + (i % 3) * 1.35,
            baseYOffset: 0.16,
            zSeed,
            swayPart,
          });
        }
      }
      return slots;
    };

    const makeVillage = (): SceneryPropSlot[] => {
      const slots: SceneryPropSlot[] = [];
      for (let i = 0; i < 12; i++) {
        const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
        const zSeed = i * 11.8;
        if (i % 3 === 0) {
          const group = this.buildVillageCottage(i % 2 === 0);
          group.rotation.y = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
          slots.push({
            group,
            side,
            lateralOffset: roadHalfWidth + 4.7,
            baseYOffset: 0.14,
            zSeed,
          });
        } else {
          const { group, swayPart } = this.buildBlossomTreeWithLantern(side);
          slots.push({
            group,
            side,
            lateralOffset: roadHalfWidth + 2.7 + (i % 2) * 0.95,
            baseYOffset: 0.08,
            zSeed,
            swayPart,
          });
        }
      }
      return slots;
    };

    const makeMountain = (): SceneryPropSlot[] => {
      const slots: SceneryPropSlot[] = [];
      for (let i = 0; i < 12; i++) {
        const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
        const zSeed = i * 11.8;
        if (side === -1) {
          const withWf = i === 2 || i === 6 || i === 10;
          const { group, waterfallTex } = this.buildMountainCrag(withWf, -1);
          slots.push({
            group,
            side: -1,
            lateralOffset: roadHalfWidth + 4.8,
            baseYOffset: 0.78,
            zSeed,
            waterfallTex,
          });
        } else {
          const { group, swayPart } = this.buildGorgeCloudOutcrop(1);
          slots.push({
            group,
            side: 1,
            lateralOffset: roadHalfWidth + 1.35,
            baseYOffset: -0.05,
            zSeed,
            swayPart,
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
          lateralOffset: roadHalfWidth + 2.9,
          baseYOffset: -0.25,
          zSeed: i * 14.2,
          spinPart: rotor,
        });
      }
      return slots;
    };

    const makeHarbor = (): SceneryPropSlot[] => {
      const slots: SceneryPropSlot[] = [];
      for (let i = 0; i < 8; i++) {
        const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
        const { poleGroup, flag } = this.buildRoyalBannerPole(false);
        poleGroup.rotation.y = side === -1 ? 0.2 : Math.PI - 0.2;
        slots.push({
          group: poleGroup,
          side,
          lateralOffset: roadHalfWidth + 1.05,
          baseYOffset: 0.15,
          zSeed: i * 17.75 + 6,
          swayPart: flag,
        });
      }
      return slots;
    };

    return {
      meadow: makeMeadow(),
      village: makeVillage(),
      mountain: makeMountain(),
      harbor: makeHarbor(),
      foundry: makeMountain(),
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
