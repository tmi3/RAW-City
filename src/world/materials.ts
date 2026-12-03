import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface MaterialLibrary {
  ablaq: THREE.MeshStandardMaterial;
  aleppoStone: THREE.MeshStandardMaterial;
  limestoneTrim: THREE.MeshStandardMaterial;
  basaltDark: THREE.MeshStandardMaterial;
  plasterWarm: THREE.MeshStandardMaterial;
  plasterTerracotta: THREE.MeshStandardMaterial;
  plasterOchre: THREE.MeshStandardMaterial;
  plasterMutedBlue: THREE.MeshStandardMaterial;
  plasterOlive: THREE.MeshStandardMaterial;
  plasterSage: THREE.MeshStandardMaterial;
  accentCoral: THREE.MeshStandardMaterial;
  accentTurquoise: THREE.MeshStandardMaterial;
  flowerPink: THREE.MeshStandardMaterial;
  flowerGold: THREE.MeshStandardMaterial;
  cobble: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  travertine: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  mashrabiya: THREE.MeshStandardMaterial;
  modernGlass: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  copperPatina: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  bark: THREE.MeshStandardMaterial;
  foliageOlive: THREE.MeshStandardMaterial;
  foliageCypress: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  fabricAwningWarm: THREE.MeshStandardMaterial;
  fabricAwningTeal: THREE.MeshStandardMaterial;
  terrain: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(
  tex: ProceduralTextureSet,
  isSoftwareGl: boolean,
): MaterialLibrary {
  const created: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    created.push(m);
    return m;
  };

  // Clone repeatable ground textures with compact-city tiling
  const cobbleMap = tex.cobbleColor.clone();
  cobbleMap.repeat.set(22, 18);
  cobbleMap.needsUpdate = true;

  const cobbleBump = tex.cobbleBump.clone();
  cobbleBump.repeat.set(22, 18);
  cobbleBump.needsUpdate = true;

  const asphaltMap = tex.asphaltColor.clone();
  asphaltMap.repeat.set(12, 10);
  asphaltMap.needsUpdate = true;

  const travMap = tex.travertineColor.clone();
  travMap.repeat.set(10, 10);
  travMap.needsUpdate = true;

  const ablaq = reg(
    new THREE.MeshStandardMaterial({
      map: tex.ablaqColor,
      bumpMap: tex.ablaqBump,
      bumpScale: 0.06,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  const aleppoStone = reg(
    new THREE.MeshStandardMaterial({
      map: tex.aleppoStoneColor,
      bumpMap: tex.aleppoStoneBump,
      bumpScale: 0.055,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );

  const limestoneTrim = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe3d6be,
      roughness: 0.76,
      metalness: 0.02,
    }),
  );

  const basaltDark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x3b3834,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );

  const plasterWarm = reg(
    new THREE.MeshStandardMaterial({
      map: tex.plasterColor,
      color: 0xf7efe0,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const plasterTerracotta = reg(
    new THREE.MeshStandardMaterial({
      map: tex.plasterColor,
      color: 0xcf7d5b,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const plasterOchre = reg(
    new THREE.MeshStandardMaterial({
      map: tex.plasterColor,
      color: 0xe2bb78,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const plasterMutedBlue = reg(
    new THREE.MeshStandardMaterial({
      map: tex.plasterColor,
      color: 0x5c84a1,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );

  const plasterOlive = reg(
    new THREE.MeshStandardMaterial({
      map: tex.plasterColor,
      color: 0x6f825b,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const plasterSage = reg(
    new THREE.MeshStandardMaterial({
      map: tex.plasterColor,
      color: 0x7ea195,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );

  const accentCoral = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc95e42,
      roughness: 0.65,
      metalness: 0.05,
    }),
  );

  const accentTurquoise = reg(
    new THREE.MeshStandardMaterial({
      color: 0x2c838a,
      roughness: 0.58,
      metalness: 0.08,
    }),
  );

  const flowerPink = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd96b82,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );

  const flowerGold = reg(
    new THREE.MeshStandardMaterial({
      color: 0xebb446,
      roughness: 0.8,
      metalness: 0.0,
    }),
  );

  const cobble = reg(
    new THREE.MeshStandardMaterial({
      map: cobbleMap,
      bumpMap: cobbleBump,
      bumpScale: 0.05,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );

  const asphalt = reg(
    new THREE.MeshStandardMaterial({
      map: asphaltMap,
      roughness: 0.88,
      metalness: 0.03,
    }),
  );

  const travertine = reg(
    new THREE.MeshStandardMaterial({
      map: travMap,
      roughness: 0.76,
      metalness: 0.03,
    }),
  );

  const woodDark = reg(
    new THREE.MeshStandardMaterial({
      map: tex.woodCarvedColor,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );

  const mashrabiya = reg(
    new THREE.MeshStandardMaterial({
      map: tex.mashrabiyaColor,
      roughness: 0.74,
      metalness: 0.05,
    }),
  );

  const modernGlass = reg(
    new THREE.MeshPhysicalMaterial({
      map: tex.modernGlassColor,
      color: 0x8dbdd1,
      roughness: 0.12,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.5,
    }),
  );

  const brass = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc89e4c,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );

  const wroughtIron = reg(
    new THREE.MeshStandardMaterial({
      color: 0x26282a,
      roughness: 0.45,
      metalness: 0.82,
    }),
  );

  const copperPatina = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4f7c6f,
      roughness: 0.52,
      metalness: 0.45,
    }),
  );

  const water = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e6b7c,
      bumpMap: tex.waterBump,
      bumpScale: 0.04,
      roughness: 0.1,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: isSoftwareGl ? 0.78 : 0.86,
      envMapIntensity: 1.5,
    }),
  );

  const bark = reg(
    new THREE.MeshStandardMaterial({
      map: tex.barkColor,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const foliageOlive = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5f7547,
      roughness: 0.85,
      metalness: 0.0,
    }),
  );

  const foliageCypress = reg(
    new THREE.MeshStandardMaterial({
      color: 0x2d4f33,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const grass = reg(
    new THREE.MeshStandardMaterial({
      color: 0x627c44,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const lanternGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffd796,
      emissive: new THREE.Color(0xff9d3b),
      emissiveIntensity: 0.52,
      roughness: 0.3,
      metalness: 0.1,
    }),
  );

  const fabricAwningWarm = reg(
    new THREE.MeshStandardMaterial({
      color: 0xb04832,
      roughness: 0.9,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const fabricAwningTeal = reg(
    new THREE.MeshStandardMaterial({
      color: 0x2c6e72,
      roughness: 0.9,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const terrain = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc2b093,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  return {
    ablaq,
    aleppoStone,
    limestoneTrim,
    basaltDark,
    plasterWarm,
    plasterTerracotta,
    plasterOchre,
    plasterMutedBlue,
    plasterOlive,
    plasterSage,
    accentCoral,
    accentTurquoise,
    flowerPink,
    flowerGold,
    cobble,
    asphalt,
    travertine,
    woodDark,
    mashrabiya,
    modernGlass,
    brass,
    wroughtIron,
    copperPatina,
    water,
    bark,
    foliageOlive,
    foliageCypress,
    grass,
    lanternGlow,
    fabricAwningWarm,
    fabricAwningTeal,
    terrain,
    dispose: () => {
      created.forEach((m) => m.dispose());
      cobbleMap.dispose();
      cobbleBump.dispose();
      asphaltMap.dispose();
      travMap.dispose();
    },
  };
}
