import * as THREE from 'three';
import { ActivePromptInfo, ShopType } from '../types/game';
import {
  BASIC_SWORD_ID,
  BROOKS_SWORD_ID,
  CITADEL_SABRE_ID,
  createHoodieDisplayModel,
  createSwordModelById,
  DAMASCUS_SWORD_ID,
  EquipmentMaterialSet,
  PRO_HOODIE_ID,
} from './items';
import { MaterialLibrary } from './materials';
import { CollisionWorld } from './physics';
import { createSignTexture } from './textures';

export type EnterableBuildingKind = ShopType | 'home' | 'shadow_evolution' | 'war_commander';
export type BuildingFacing = 'N' | 'S' | 'E' | 'W';

export interface BuildingMapMarker {
  id: string;
  nameAr: string;
  kind: EnterableBuildingKind;
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
  npcNameAr?: string;
}

interface InternalBuilding {
  id: string;
  nameAr: string;
  subtitleAr: string;
  kind: EnterableBuildingKind;
  cx: number;
  cz: number;
  w: number;
  d: number;
  floorY: number;
  facing: BuildingFacing;
  doorPos: THREE.Vector3;
  outsideSpot: THREE.Vector3;
  insideSpot: THREE.Vector3;
  doorPivot: THREE.Group;
  doorOpenProgress: number;
  manualDoorLockTimer: number;
  doorLatchedOpen: boolean;
  npcId?: string;
  npcPos?: THREE.Vector3;
  npcNameAr?: string;
  bedPos?: THREE.Vector3;
  storagePos?: THREE.Vector3;
  altarPos?: THREE.Vector3;
  guardianPos?: THREE.Vector3;
  interiorMinX: number;
  interiorMaxX: number;
  interiorMinZ: number;
  interiorMaxZ: number;
}

export const BUILDING_MAP_MARKERS: BuildingMapMarker[] = [
  {
    id: 'bldg-food',
    nameAr: 'مطعم الياسمين الدمشقي',
    kind: 'food',
    x: -13,
    z: 31,
    doorX: -13,
    doorZ: 27,
    npcNameAr: 'المعلم أبو صبحي',
  },
  {
    id: 'bldg-hoodie',
    nameAr: 'دار السترات الحلبية',
    kind: 'hoodie',
    x: 13,
    z: 31,
    doorX: 13,
    doorZ: 27,
    npcNameAr: 'الأستاذ كريم',
  },
  {
    id: 'bldg-clothing',
    nameAr: 'بوتيك الشام للأزياء',
    kind: 'clothing',
    x: -29,
    z: 31,
    doorX: -29,
    doorZ: 27,
    npcNameAr: 'السيدة سلمى',
  },
  {
    id: 'bldg-upgrade',
    nameAr: 'ورشة الصقل والتطوير',
    kind: 'upgrade',
    x: 21,
    z: -8,
    doorX: 21,
    doorZ: -4,
    npcNameAr: 'الأسطى طارق',
  },
  {
    id: 'bldg-home',
    nameAr: 'دارك الدمشقية (المنزل)',
    kind: 'home',
    x: 28,
    z: 31,
    doorX: 28,
    doorZ: 27,
  },
  {
    id: 'bldg-market',
    nameAr: 'خان العاصي للتجارة والمهمات',
    kind: 'market',
    x: -22,
    z: -40,
    doorX: -17,
    doorZ: -40,
    npcNameAr: 'التاجر حسام',
  },
  {
    id: 'bldg-shadow-evolution',
    nameAr: 'بيت تطوير الظلال',
    kind: 'shadow_evolution',
    x: 38,
    z: -14,
    doorX: 38,
    doorZ: -18.5,
    npcNameAr: 'أومبرا الخالد — حارس التطوير',
  },
  {
    id: 'bldg-war-commander',
    nameAr: 'غرفة قيادة الجيش والقلعة',
    kind: 'war_commander',
    x: 0,
    z: 35,
    doorX: 0,
    doorZ: 30.5,
    npcNameAr: 'مذبح استدعاء قائد الجيش',
  },
];

export class CityBuildingsSystem {
  public readonly root = new THREE.Group();
  private readonly buildings: InternalBuilding[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];
  private evolutionAltarRing: THREE.Mesh | null = null;
  private evolutionGuardianGroup: THREE.Group | null = null;
  private evolutionGuardianPos: THREE.Vector3 | null = null;
  private evolutionGuardianBarrierMat: THREE.MeshBasicMaterial | null = null;
  private evolutionGuardianFlashTimer = 0;
  private commanderAltarRing: THREE.Mesh | null = null;
  private elapsedAcc = 0;

  constructor(
    materials: MaterialLibrary,
    equipMaterials: EquipmentMaterialSet,
    physics: CollisionWorld,
  ) {
    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geos.push(g);
      return g;
    };
    const regMat = <T extends THREE.Material>(m: T): T => {
      this.mats.push(m);
      return m;
    };
    const regTex = <T extends THREE.Texture>(t: T): T => {
      this.texs.push(t);
      return t;
    };

    const interiorWallMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xefe3ce, roughness: 0.88, metalness: 0.0 }),
    );
    const warmFloorTileMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xccb899, roughness: 0.72, metalness: 0.04 }),
    );
    const rugMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x7d2921, roughness: 0.94, metalness: 0.02 }),
    );
    const rugBorderMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xc99c4a, roughness: 0.88, metalness: 0.08 }),
    );
    const fabricIndigoMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x2a4563, roughness: 0.86 }),
    );
    const fabricTealMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x2e6661, roughness: 0.86 }),
    );
    const fabricCreamMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.86 }),
    );
    const emberMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xa63112,
        emissive: 0xff6224,
        emissiveIntensity: 1.6,
        roughness: 0.6,
      }),
    );
    const mirrorMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xb9cad4, roughness: 0.08, metalness: 0.92 }),
    );
    const bedBlanketMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x3b6359, roughness: 0.9 }),
    );
    const ceilingLampMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xffebc2,
        emissive: 0xffb347,
        emissiveIntensity: 1.25,
        roughness: 0.3,
      }),
    );

    const addPart = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      castShadow = true,
      receiveShadow = true,
    ): THREE.Mesh => {
      const m = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      m.castShadow = castShadow;
      m.receiveShadow = receiveShadow;
      parent.add(m);
      return m;
    };

    const createShell = (opts: {
      id: string;
      nameAr: string;
      subtitleAr: string;
      signLatin: string;
      kind: EnterableBuildingKind;
      cx: number;
      cz: number;
      w: number;
      d: number;
      floorY: number;
      facing: BuildingFacing;
      wallMat: THREE.Material;
      accentBg: string;
      accentFg: string;
      npcId?: string;
      npcNameAr?: string;
    }): { group: THREE.Group; building: InternalBuilding; localToWorld: (lx: number, ly: number, lz: number) => THREE.Vector3 } => {
      const { id, nameAr, subtitleAr, signLatin, kind, cx, cz, w, d, floorY, facing, wallMat } = opts;
      const wallH = 4.35;
      const wallT = 0.42;
      const doorW = 2.45;
      const doorH = 2.9;

      // Local coordinate frame: +Z is front (door side) before rotation!
      // Rotations from local (+Z front) to world facing:
      // 'S' -> rotY = 0 (+Z)
      // 'N' -> rotY = Math.PI (-Z)
      // 'E' -> rotY = Math.PI / 2 (+X)
      // 'W' -> rotY = -Math.PI / 2 (-X)
      let rotY = 0;
      let localW = w;
      let localD = d;
      if (facing === 'N') {
        rotY = Math.PI;
      } else if (facing === 'E') {
        rotY = Math.PI / 2;
        localW = d;
        localD = w;
      } else if (facing === 'W') {
        rotY = -Math.PI / 2;
        localW = d;
        localD = w;
      }

      const group = new THREE.Group();
      group.position.set(cx, 0, cz);
      group.rotation.y = rotY;
      this.root.add(group);

      const localToWorld = (lx: number, ly: number, lz: number): THREE.Vector3 => {
        const v = new THREE.Vector3(lx, ly, lz);
        v.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
        v.x += cx;
        v.z += cz;
        return v;
      };

      const addLocalCollider = (lx: number, ly: number, lz: number, cw: number, ch: number, cd: number, boxKind: 'solid' | 'platform' = 'solid', surface: 'stone' | 'wood' = 'stone') => {
        const wp = localToWorld(lx, ly, lz);
        const swapped = facing === 'E' || facing === 'W';
        physics.addCenteredBox(
          wp.x,
          wp.y,
          wp.z,
          swapped ? cd : cw,
          ch,
          swapped ? cw : cd,
          boxKind,
          surface,
        );
      };

      // 1. Floor Slab (walkable platform)
      addPart(group, localW, floorY, localD, 0, floorY * 0.5, 0, warmFloorTileMat, false, true);
      addLocalCollider(0, floorY * 0.5, 0, localW, floorY, localD, 'platform', 'stone');

      // Entrance stone threshold ramp/step
      addPart(group, doorW + 1.0, floorY * 0.92, 0.9, 0, floorY * 0.46, localD * 0.5 + 0.35, materials.limestoneTrim, false, true);

      // 2. Back wall (-Z local)
      addPart(group, localW, wallH, wallT, 0, floorY + wallH * 0.5, -localD * 0.5 + wallT * 0.5, wallMat);
      addPart(group, localW - wallT * 2, wallH - 0.1, 0.06, 0, floorY + wallH * 0.5, -localD * 0.5 + wallT + 0.02, interiorWallMat, false, true);
      addLocalCollider(0, floorY + wallH * 0.5, -localD * 0.5 + wallT * 0.5, localW, wallH, wallT);

      // 3. Left & Right walls
      addPart(group, wallT, wallH, localD, -localW * 0.5 + wallT * 0.5, floorY + wallH * 0.5, 0, wallMat);
      addPart(group, 0.06, wallH - 0.1, localD - wallT * 2, -localW * 0.5 + wallT + 0.02, floorY + wallH * 0.5, 0, interiorWallMat, false, true);
      addLocalCollider(-localW * 0.5 + wallT * 0.5, floorY + wallH * 0.5, 0, wallT, wallH, localD);

      addPart(group, wallT, wallH, localD, localW * 0.5 - wallT * 0.5, floorY + wallH * 0.5, 0, wallMat);
      addPart(group, 0.06, wallH - 0.1, localD - wallT * 2, localW * 0.5 - wallT - 0.02, floorY + wallH * 0.5, 0, interiorWallMat, false, true);
      addLocalCollider(localW * 0.5 - wallT * 0.5, floorY + wallH * 0.5, 0, wallT, wallH, localD);

      // 4. Front wall (+Z local) split around doorway
      const sidePierW = (localW - doorW) * 0.5;
      const pierOffsetX = doorW * 0.5 + sidePierW * 0.5;
      addPart(group, sidePierW, wallH, wallT, -pierOffsetX, floorY + wallH * 0.5, localD * 0.5 - wallT * 0.5, wallMat);
      addPart(group, sidePierW, wallH, wallT, pierOffsetX, floorY + wallH * 0.5, localD * 0.5 - wallT * 0.5, wallMat);
      addLocalCollider(-pierOffsetX, floorY + wallH * 0.5, localD * 0.5 - wallT * 0.5, sidePierW, wallH, wallT);
      addLocalCollider(pierOffsetX, floorY + wallH * 0.5, localD * 0.5 - wallT * 0.5, sidePierW, wallH, wallT);

      // Lintel above door
      const lintelH = wallH - doorH;
      addPart(group, doorW + 0.4, lintelH, wallT + 0.06, 0, floorY + doorH + lintelH * 0.5, localD * 0.5 - wallT * 0.5, materials.limestoneTrim);
      addLocalCollider(0, floorY + doorH + lintelH * 0.5, localD * 0.5 - wallT * 0.5, doorW, lintelH, wallT);

      // Door trim pillars + front glass storefront windows + colorful window flower boxes
      addPart(group, 0.22, doorH + 0.12, wallT + 0.18, -doorW * 0.5 - 0.08, floorY + doorH * 0.5, localD * 0.5 - wallT * 0.5, materials.limestoneTrim);
      addPart(group, 0.22, doorH + 0.12, wallT + 0.18, doorW * 0.5 + 0.08, floorY + doorH * 0.5, localD * 0.5 - wallT * 0.5, materials.limestoneTrim);
      if (sidePierW > 1.8) {
        const winW = Math.min(2.1, sidePierW * 0.62);
        addPart(group, winW, 1.55, 0.1, -pierOffsetX, floorY + 2.0, localD * 0.5 + 0.02, materials.modernGlass, false, false);
        addPart(group, winW, 1.55, 0.1, pierOffsetX, floorY + 2.0, localD * 0.5 + 0.02, materials.modernGlass, false, false);
        // Colorful exterior flower boxes beneath storefront windows
        addPart(group, winW + 0.14, 0.28, 0.36, -pierOffsetX, floorY + 1.05, localD * 0.5 + 0.18, materials.plasterTerracotta);
        addPart(group, winW + 0.14, 0.28, 0.36, pierOffsetX, floorY + 1.05, localD * 0.5 + 0.18, materials.plasterTerracotta);
        addPart(
          group,
          winW,
          0.18,
          0.26,
          -pierOffsetX,
          floorY + 1.24,
          localD * 0.5 + 0.18,
          kind === 'hoodie' || kind === 'clothing' ? materials.flowerPink : materials.flowerGold,
        );
        addPart(
          group,
          winW,
          0.18,
          0.26,
          pierOffsetX,
          floorY + 1.24,
          localD * 0.5 + 0.18,
          kind === 'food' ? materials.foliageOlive : materials.flowerPink,
        );
      }

      // 5. Roof slab + colorful accent cornice band + interior ceiling lamps
      const facadeTrimMat =
        kind === 'food'
          ? materials.accentCoral
          : kind === 'hoodie'
            ? materials.accentTurquoise
            : kind === 'clothing'
              ? materials.plasterMutedBlue
              : kind === 'home'
                ? materials.plasterOlive
                : kind === 'shadow_evolution'
                  ? regMat(
                      new THREE.MeshStandardMaterial({
                        color: 0x6b21a8,
                        emissive: 0x9333ea,
                        emissiveIntensity: 0.75,
                        roughness: 0.4,
                      }),
                    )
                  : kind === 'war_commander'
                    ? regMat(
                        new THREE.MeshStandardMaterial({
                          color: 0x991b1b,
                          emissive: 0xef4444,
                          emissiveIntensity: 0.65,
                          roughness: 0.35,
                        }),
                      )
                    : materials.limestoneTrim;

      addPart(group, localW + 0.35, 0.36, localD + 0.35, 0, floorY + wallH + 0.18, 0, materials.limestoneTrim);
      addPart(group, localW + 0.18, 0.24, localD + 0.18, 0, floorY + wallH - 0.08, 0, facadeTrimMat);
      addPart(group, localW - 0.3, 0.5, 0.28, 0, floorY + wallH + 0.55, localD * 0.5 - 0.1, wallMat);
      addPart(group, localW - 0.3, 0.5, 0.28, 0, floorY + wallH + 0.55, -localD * 0.5 + 0.1, wallMat);

      // Warm ceiling brass pendant lantern inside
      const lampStem = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8)), materials.brass);
      lampStem.position.set(0, floorY + wallH - 0.28, 0);
      group.add(lampStem);
      const lampShade = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.32, 0.45, 0.28, 8)), ceilingLampMat);
      lampShade.position.set(0, floorY + wallH - 0.62, 0);
      group.add(lampShade);

      // Overhead fabric awning over entrance
      const awning = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(doorW + 1.4, 0.08, 1.35)),
        kind === 'hoodie' || kind === 'clothing' || kind === 'shadow_evolution'
          ? materials.fabricAwningTeal
          : materials.fabricAwningWarm,
      );
      awning.position.set(0, floorY + doorH + 0.18, localD * 0.5 + 0.65);
      awning.rotation.x = 0.24;
      awning.castShadow = true;
      group.add(awning);

      // Bilingual shop sign above entrance
      const signTex = regTex(createSignTexture(nameAr, signLatin, opts.accentBg, opts.accentFg));
      const signMat = regMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }));
      const sign = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(Math.min(5.0, localW - 1.2), 1.15)), signMat);
      sign.position.set(0, floorY + wallH - 0.35, localD * 0.5 + 0.24);
      group.add(sign);

      // 6. Hinged animated door (pivots outward/inward smoothly on approach)
      const doorPivot = new THREE.Group();
      doorPivot.position.set(-doorW * 0.5, floorY, localD * 0.5 - wallT * 0.45);
      group.add(doorPivot);
      const doorLeaf = addPart(
        doorPivot,
        doorW - 0.12,
        doorH - 0.06,
        0.1,
        (doorW - 0.12) * 0.5,
        (doorH - 0.06) * 0.5,
        0,
        materials.woodDark,
      );
      // Brass door handle
      addPart(doorLeaf, 0.08, 0.32, 0.16, (doorW - 0.12) * 0.4, 0, 0, materials.brass);

      const doorWorld = localToWorld(0, floorY, localD * 0.5);
      const outsideWorld = localToWorld(0, floorY, localD * 0.5 + 1.75);
      const insideWorld = localToWorld(0, floorY, localD * 0.5 - 1.55);

      const interiorHalfX = (facing === 'E' || facing === 'W' ? localD : localW) * 0.5 - 0.35;
      const interiorHalfZ = (facing === 'E' || facing === 'W' ? localW : localD) * 0.5 - 0.35;

      const building: InternalBuilding = {
        id,
        nameAr,
        subtitleAr,
        kind,
        cx,
        cz,
        w,
        d,
        floorY,
        facing,
        doorPos: doorWorld,
        outsideSpot: outsideWorld,
        insideSpot: insideWorld,
        doorPivot,
        doorOpenProgress: 0,
        manualDoorLockTimer: 0,
        doorLatchedOpen: false,
        npcId: opts.npcId,
        npcNameAr: opts.npcNameAr,
        interiorMinX: cx - interiorHalfX,
        interiorMaxX: cx + interiorHalfX,
        interiorMinZ: cz - interiorHalfZ,
        interiorMaxZ: cz + interiorHalfZ,
      };
      this.buildings.push(building);

      return { group, building, localToWorld };
    };

    // =========================================================================
    // 1. FOOD SHOP / RESTAURANT (-13, 31, facing North toward Sahat Al-Yasmin)
    // =========================================================================
    {
      const { group, building, localToWorld } = createShell({
        id: 'bldg-food',
        nameAr: 'مطعم الياسمين الدمشقي',
        subtitleAr: 'مأكولات شامية ومشروبات منعشة',
        signLatin: 'AL-YASMIN RESTAURANT',
        kind: 'food',
        cx: -13,
        cz: 31,
        w: 9,
        d: 8,
        floorY: 0.16,
        facing: 'N',
        wallMat: materials.plasterTerracotta,
        accentBg: '#3a1b14',
        accentFg: '#ffd17a',
        npcId: 'npc-keeper-food',
        npcNameAr: 'المعلم أبو صبحي',
      });
      const fy = building.floorY;

      // Kitchen service counter at back
      addPart(group, 4.8, 1.05, 0.95, 0, fy + 0.525, -1.75, materials.woodDark);
      addPart(group, 4.9, 0.1, 1.05, 0, fy + 1.08, -1.75, materials.limestoneTrim);
      const cw = localToWorld(0, fy + 0.55, -1.75);
      physics.addCenteredBox(cw.x, cw.y, cw.z, 4.8, 1.1, 1.0, 'solid', 'wood');

      // Charcoal grill & brass pots behind counter
      addPart(group, 1.6, 0.95, 0.8, -1.4, fy + 0.475, -3.05, materials.basaltDark);
      addPart(group, 1.25, 0.08, 0.6, -1.4, fy + 0.98, -3.05, emberMat, false, false);
      const pot = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.28, 0.22, 0.36, 12)), materials.brass);
      pot.position.set(1.1, fy + 1.3, -1.75);
      pot.castShadow = true;
      group.add(pot);

      // Two Damascene dining tables on left & right sides
      for (const tx of [-2.75, 2.75]) {
        addPart(group, 1.3, 0.78, 1.3, tx, fy + 0.39, 0.9, materials.woodDark);
        const tw = localToWorld(tx, fy + 0.4, 0.9);
        physics.addCenteredBox(tw.x, tw.y, tw.z, 1.3, 0.85, 1.3, 'solid', 'wood');
        const tray = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.38, 0.34, 0.05, 12)), materials.brass);
        tray.position.set(tx, fy + 0.81, 0.9);
        group.add(tray);
      }
      building.npcPos = localToWorld(0, fy, -2.75);
    }

    // =========================================================================
    // 2. HOODIE SHOP (13, 31, facing North toward Sahat Al-Yasmin)
    // =========================================================================
    {
      const { group, building, localToWorld } = createShell({
        id: 'bldg-hoodie',
        nameAr: 'دار السترات الحلبية',
        subtitleAr: 'سترات قتالية وتقليدية بألوان متعددة',
        signLatin: 'ALEPPO HOODIE STUDIO',
        kind: 'hoodie',
        cx: 13,
        cz: 31,
        w: 9,
        d: 8,
        floorY: 0.16,
        facing: 'N',
        wallMat: materials.plasterSage,
        accentBg: '#16272a',
        accentFg: '#f2cc78',
        npcId: 'npc-keeper-hoodie',
        npcNameAr: 'الأستاذ كريم',
      });
      const fy = building.floorY;

      // Sales counter
      addPart(group, 4.0, 1.0, 0.9, 0, fy + 0.5, -1.85, materials.woodDark);
      const cw = localToWorld(0, fy + 0.5, -1.85);
      physics.addCenteredBox(cw.x, cw.y, cw.z, 4.0, 1.05, 0.95, 'solid', 'wood');

      // Hoodie Display Pedestals showcasing the new Pro Hoodie
      const hoodieDisplaySpecs: Array<{ id: string; x: number; z: number }> = [
        { id: PRO_HOODIE_ID, x: -2.8, z: -0.4 },
        { id: PRO_HOODIE_ID, x: -2.8, z: 1.5 },
        { id: PRO_HOODIE_ID, x: 2.8, z: -0.4 },
        { id: PRO_HOODIE_ID, x: 2.8, z: 1.5 },
      ];
      for (const spec of hoodieDisplaySpecs) {
        addPart(group, 1.0, 0.82, 1.0, spec.x, fy + 0.41, spec.z, materials.limestoneTrim);
        const pw = localToWorld(spec.x, fy + 0.42, spec.z);
        physics.addCenteredBox(pw.x, pw.y, pw.z, 1.0, 0.9, 1.0, 'solid', 'stone');
        const hModel = createHoodieDisplayModel(spec.id, equipMaterials, this.geos);
        hModel.position.set(spec.x, fy + 1.05, spec.z);
        hModel.scale.setScalar(1.2);
        group.add(hModel);
      }

      // Central woven carpet
      addPart(group, 2.8, 0.03, 3.2, 0, fy + 0.015, 0.5, rugMat, false, true);
      building.npcPos = localToWorld(0, fy, -2.8);
    }

    // =========================================================================
    // 3. CLOTHING STORE (-29, 31, facing North near Souq Al-Harir)
    // =========================================================================
    {
      const { group, building, localToWorld } = createShell({
        id: 'bldg-clothing',
        nameAr: 'بوتيك الشام للأزياء',
        subtitleAr: 'قمصان، سراويل، وأحذية متناسقة',
        signLatin: 'AL-SHAM CLOTHING BOUTIQUE',
        kind: 'clothing',
        cx: -29,
        cz: 31,
        w: 9,
        d: 8,
        floorY: 0.16,
        facing: 'N',
        wallMat: materials.plasterMutedBlue,
        accentBg: '#1b2b3a',
        accentFg: '#f5d288',
        npcId: 'npc-keeper-clothing',
        npcNameAr: 'السيدة سلمى',
      });
      const fy = building.floorY;

      // Counter
      addPart(group, 4.0, 1.0, 0.9, 0, fy + 0.5, -1.85, materials.woodDark);
      const cw = localToWorld(0, fy + 0.5, -1.85);
      physics.addCenteredBox(cw.x, cw.y, cw.z, 4.0, 1.05, 0.95, 'solid', 'wood');

      // Left clothing rack (shirts & trousers)
      addPart(group, 0.8, 1.8, 2.6, -2.9, fy + 0.9, 0.55, materials.woodDark);
      addPart(group, 0.48, 0.85, 0.52, -2.85, fy + 1.15, -0.25, fabricIndigoMat);
      addPart(group, 0.48, 0.85, 0.52, -2.85, fy + 1.15, 0.5, fabricCreamMat);
      addPart(group, 0.48, 0.85, 0.52, -2.85, fy + 1.15, 1.25, fabricTealMat);
      const rw1 = localToWorld(-2.9, fy + 0.9, 0.55);
      physics.addCenteredBox(rw1.x, rw1.y, rw1.z, 0.85, 1.8, 2.6, 'solid', 'wood');

      // Right shoe & folded fabric display + brass dressing mirror
      addPart(group, 0.88, 1.15, 2.4, 2.85, fy + 0.575, 0.65, materials.woodDark);
      addPart(group, 0.34, 0.2, 0.5, 2.8, fy + 1.25, 0.05, materials.basaltDark);
      addPart(group, 0.34, 0.2, 0.5, 2.8, fy + 1.25, 0.9, materials.fabricAwningTeal);
      const rw2 = localToWorld(2.85, fy + 0.6, 0.65);
      physics.addCenteredBox(rw2.x, rw2.y, rw2.z, 0.92, 1.25, 2.4, 'solid', 'wood');

      // Tall fitting mirror on back-right wall
      addPart(group, 1.2, 2.2, 0.12, 2.75, fy + 1.25, -3.15, materials.brass);
      addPart(group, 0.98, 1.98, 0.08, 2.75, fy + 1.25, -3.08, mirrorMat, false, false);

      building.npcPos = localToWorld(0, fy, -2.8);
    }

    // =========================================================================
    // 4. UPGRADE FORGE (21, -8, facing South into Bab Al-Salam / Plaza)
    // =========================================================================
    {
      const { group, building, localToWorld } = createShell({
        id: 'bldg-upgrade',
        nameAr: 'ورشة الصقل والتطوير',
        subtitleAr: 'تطوير السيوف والسترات بالمعادن الحلبية',
        signLatin: 'ALEPPO UPGRADE FORGE',
        kind: 'upgrade',
        cx: 21,
        cz: -8,
        w: 9,
        d: 8,
        floorY: 0.16,
        facing: 'S',
        wallMat: materials.basaltDark,
        accentBg: '#2b1912',
        accentFg: '#ffb95e',
        npcId: 'npc-keeper-upgrade',
        npcNameAr: 'الأسطى طارق',
      });
      const fy = building.floorY;

      // Glowing Stone Forge Hearth at back-left
      addPart(group, 2.0, 1.45, 1.2, -2.4, fy + 0.725, -2.5, materials.aleppoStone);
      addPart(group, 1.3, 0.22, 0.75, -2.4, fy + 1.48, -2.5, emberMat, false, false);
      const fw = localToWorld(-2.4, fy + 0.75, -2.5);
      physics.addCenteredBox(fw.x, fw.y, fw.z, 2.0, 1.5, 1.25, 'solid', 'stone');

      // Iron Anvil
      addPart(group, 0.88, 0.75, 0.55, -0.4, fy + 0.375, -1.4, materials.wroughtIron);
      const aw = localToWorld(-0.4, fy + 0.4, -1.4);
      physics.addCenteredBox(aw.x, aw.y, aw.z, 0.9, 0.85, 0.6, 'solid', 'stone');

      // Blacksmith counter + Sword display rack on right side
      addPart(group, 3.0, 0.98, 0.88, 1.5, fy + 0.49, -1.85, materials.woodDark);
      const cw = localToWorld(1.5, fy + 0.5, -1.85);
      physics.addCenteredBox(cw.x, cw.y, cw.z, 3.0, 1.0, 0.92, 'solid', 'wood');

      addPart(group, 0.78, 0.85, 2.4, 3.1, fy + 0.425, 0.55, materials.woodDark);
      const swRack = localToWorld(3.1, fy + 0.45, 0.55);
      physics.addCenteredBox(swRack.x, swRack.y, swRack.z, 0.82, 0.95, 2.4, 'solid', 'wood');

      const swordIds = [BROOKS_SWORD_ID, DAMASCUS_SWORD_ID, CITADEL_SABRE_ID, BASIC_SWORD_ID].slice(0, 3);
      swordIds.forEach((sid, i) => {
        const s = createSwordModelById(sid, equipMaterials, this.geos);
        s.position.set(3.1, fy + 1.0, -0.15 + i * 0.7);
        s.rotation.z = 0.25;
        group.add(s);
      });

      building.npcPos = localToWorld(1.5, fy, -2.75);
    }

    // =========================================================================
    // 5. PLAYER HOME (28, 31, facing North toward Mosque Courtyard & Plaza)
    // =========================================================================
    {
      const { group, building, localToWorld } = createShell({
        id: 'bldg-home',
        nameAr: 'دارك الدمشقية (المنزل)',
        subtitleAr: 'الراحة واستعادة الصحة وخزانة الملابس',
        signLatin: 'YOUR DAMASCUS HOME',
        kind: 'home',
        cx: 28,
        cz: 31,
        w: 9,
        d: 8,
        floorY: 0.16,
        facing: 'N',
        wallMat: materials.plasterOlive,
        accentBg: '#1c261f',
        accentFg: '#f2cc78',
      });
      const fy = building.floorY;

      // Center Damascene carpet
      addPart(group, 3.4, 0.03, 3.6, 0, fy + 0.015, 0.2, rugBorderMat, false, true);
      addPart(group, 2.9, 0.04, 3.1, 0, fy + 0.02, 0.2, rugMat, false, true);

      // Wooden Bed (back-left)
      addPart(group, 1.85, 0.48, 2.4, -2.8, fy + 0.24, -2.0, materials.woodDark);
      addPart(group, 1.7, 0.22, 2.15, -2.8, fy + 0.56, -2.0, bedBlanketMat);
      addPart(group, 1.4, 0.18, 0.5, -2.8, fy + 0.72, -2.85, fabricCreamMat);
      const bw = localToWorld(-2.8, fy + 0.4, -2.0);
      physics.addCenteredBox(bw.x, bw.y, bw.z, 1.9, 0.85, 2.4, 'solid', 'wood');
      building.bedPos = localToWorld(-2.1, fy, -1.1);

      // Personal Storage & Wardrobe Chest (back-right)
      addPart(group, 1.55, 0.82, 0.9, 2.75, fy + 0.41, -2.3, materials.woodDark);
      addPart(group, 1.62, 0.12, 0.95, 2.75, fy + 0.75, -2.3, materials.brass);
      const sw = localToWorld(2.75, fy + 0.45, -2.3);
      physics.addCenteredBox(sw.x, sw.y, sw.z, 1.6, 0.9, 0.95, 'solid', 'wood');
      building.storagePos = localToWorld(2.2, fy, -1.4);

      // Low Diwan seating (right wall)
      addPart(group, 0.88, 0.52, 2.4, 3.05, fy + 0.26, 0.85, rugMat);
      const dw = localToWorld(3.05, fy + 0.3, 0.85);
      physics.addCenteredBox(dw.x, dw.y, dw.z, 0.92, 0.65, 2.4, 'solid', 'wood');
    }

    // =========================================================================
    // 6. MARKET & MISSIONS HALL (-22, -40, facing East onto Al-Jalaa Boulevard)
    // =========================================================================
    {
      const { group, building, localToWorld } = createShell({
        id: 'bldg-market',
        nameAr: 'خان العاصي للتجارة والمهمات',
        subtitleAr: 'سوق الإمدادات ولوحة مهمات المدينة',
        signLatin: 'AL-ASSI TRADE & MISSIONS HALL',
        kind: 'market',
        cx: -22,
        cz: -40,
        w: 10,
        d: 9,
        floorY: 0.2,
        facing: 'E',
        wallMat: materials.plasterOchre,
        accentBg: '#1e1d22',
        accentFg: '#f2c874',
        npcId: 'npc-keeper-market',
        npcNameAr: 'التاجر حسام',
      });
      const fy = building.floorY;

      // Merchant counter (facing E: local width 4.2 along Z, depth 0.95 along X)
      addPart(group, 4.2, 1.02, 0.95, 0, fy + 0.51, -2.0, materials.woodDark);
      const cw = localToWorld(0, fy + 0.52, -2.0);
      physics.addCenteredBox(cw.x, cw.y, cw.z, 1.0, 1.05, 4.2, 'solid', 'wood');

      // Supply crates & spice sacks
      addPart(group, 1.15, 0.9, 1.15, -3.1, fy + 0.45, 0.75, materials.woodDark);
      addPart(group, 0.9, 0.7, 0.9, -3.0, fy + 1.25, 0.75, fabricCreamMat);
      const crw = localToWorld(-3.1, fy + 0.6, 0.75);
      physics.addCenteredBox(crw.x, crw.y, crw.z, 1.2, 1.3, 1.2, 'solid', 'wood');

      // Wall Mission Board inside on right wall
      const boardTex = regTex(createSignTexture('لوحة مهمات المدينة', 'CITY MISSIONS BOARD', '#241b12', '#f2cb78'));
      const boardMat = regMat(new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.6 }));
      const board = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(2.5, 1.35)), boardMat);
      board.rotation.y = -Math.PI / 2;
      board.position.set(4.0, fy + 2.1, 0.4);
      group.add(board);

      building.npcPos = localToWorld(0, fy, -3.0);
    }

    // =========================================================================
    // 7. SHADOW EVOLUTION HOUSE (38, -14, facing North onto Al-Nour Boulevard)
    // =========================================================================
    {
      const { group, building, localToWorld } = createShell({
        id: 'bldg-shadow-evolution',
        nameAr: 'بيت تطوير الظلال',
        subtitleAr: 'مذبح الترقية والدمج · بحراسة أومبرا الخالد',
        signLatin: 'SHADOW EVOLUTION HOUSE',
        kind: 'shadow_evolution',
        cx: 38,
        cz: -14,
        w: 10,
        d: 9,
        floorY: 0.18,
        facing: 'N',
        wallMat: materials.basaltDark,
        accentBg: '#160d29',
        accentFg: '#c084fc',
        npcId: 'npc-guardian-shadow-evolution',
        npcNameAr: 'أومبرا الخالد — حارس التطوير',
      });
      const fy = building.floorY;

      const obsidianMat = regMat(
        new THREE.MeshStandardMaterial({ color: 0x181326, roughness: 0.46, metalness: 0.35 }),
      );
      const runePurpleMat = regMat(
        new THREE.MeshStandardMaterial({
          color: 0xa855f7,
          emissive: 0x9333ea,
          emissiveIntensity: 1.9,
          roughness: 0.25,
          metalness: 0.2,
        }),
      );
      const crimsonEyeMat = regMat(
        new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xe11d48,
          emissiveIntensity: 2.4,
          roughness: 0.15,
        }),
      );
      const barrierMat = regMat(
        new THREE.MeshBasicMaterial({
          color: 0xa855f7,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      this.evolutionGuardianBarrierMat = barrierMat;

      // Exterior rooftop spire beacon so players spot the Evolution House nearby
      const roofCrystal = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.62, 0)), runePurpleMat);
      roofCrystal.position.set(0, fy + 5.25, 0);
      group.add(roofCrystal);
      const roofRing = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.95, 0.08, 8, 24)), runePurpleMat);
      roofRing.rotation.x = Math.PI / 2;
      roofRing.position.set(0, fy + 4.8, 0);
      group.add(roofRing);

      // Interior Obsidian Circle Floor Carpet + Side Crystal Pylons
      const circleRug = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(3.2, 3.3, 0.04, 24)),
        obsidianMat,
      );
      circleRug.position.set(0, fy + 0.02, -0.35);
      circleRug.receiveShadow = true;
      group.add(circleRug);

      const pylonOffsets: Array<[number, number]> = [
        [-3.4, -2.5],
        [3.4, -2.5],
        [-3.4, 1.5],
        [3.4, 1.5],
      ];
      for (const [px, pz] of pylonOffsets) {
        addPart(group, 0.55, 2.8, 0.55, px, fy + 1.4, pz, obsidianMat);
        const gem = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.28, 0)), runePurpleMat);
        gem.position.set(px, fy + 3.12, pz);
        group.add(gem);
        const pw = localToWorld(px, fy + 1.4, pz);
        physics.addCenteredBox(pw.x, pw.y, pw.z, 0.65, 2.8, 0.65, 'solid', 'stone');
      }

      // Central Shadow Evolution Altar Pedestal (at local (0, fy, 0.35))
      addPart(group, 1.65, 0.34, 1.65, 0, fy + 0.17, 0.35, obsidianMat);
      addPart(group, 1.15, 0.72, 1.15, 0, fy + 0.68, 0.35, obsidianMat);
      const altarCore = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.32, 0)), runePurpleMat);
      altarCore.position.set(0, fy + 1.52, 0.35);
      group.add(altarCore);
      const altarRing = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.74, 0.055, 10, 28)), runePurpleMat);
      altarRing.rotation.x = Math.PI * 0.42;
      altarRing.position.set(0, fy + 1.5, 0.35);
      group.add(altarRing);
      this.evolutionAltarRing = altarRing;

      const aw = localToWorld(0, fy + 0.55, 0.35);
      physics.addCenteredBox(aw.x, aw.y, aw.z, 1.55, 1.35, 1.55, 'solid', 'stone');
      building.altarPos = localToWorld(0, fy, 0.35);

      // Towering (~2.45m) Invincible Shadow Guardian standing behind altar at local (0, fy, -2.45)
      const guardian = new THREE.Group();
      guardian.position.set(0, fy, -2.45);
      group.add(guardian);
      this.evolutionGuardianGroup = guardian;

      // Legs & Sabatons
      addPart(guardian, 0.32, 0.92, 0.34, -0.24, 0.46, 0, obsidianMat);
      addPart(guardian, 0.32, 0.92, 0.34, 0.24, 0.46, 0, obsidianMat);
      // Heavy Armored Torso & Glowing Core
      addPart(guardian, 0.94, 0.95, 0.56, 0, 1.38, 0, obsidianMat);
      addPart(guardian, 0.28, 0.34, 0.08, 0, 1.44, 0.29, runePurpleMat, false, false);
      // Pauldrons with glowing violet crystal horns
      addPart(guardian, 0.44, 0.34, 0.52, -0.64, 1.72, 0, obsidianMat);
      addPart(guardian, 0.44, 0.34, 0.52, 0.64, 1.72, 0, obsidianMat);
      const hornL = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.11, 0.56, 6)), runePurpleMat);
      hornL.position.set(-0.68, 2.08, 0);
      hornL.rotation.z = 0.28;
      guardian.add(hornL);
      const hornR = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.11, 0.56, 6)), runePurpleMat);
      hornR.position.set(0.68, 2.08, 0);
      hornR.rotation.z = -0.28;
      guardian.add(hornR);

      // Arms + Massive Shadow Rune Greataxe
      addPart(guardian, 0.26, 0.86, 0.28, -0.64, 1.24, 0.08, obsidianMat);
      addPart(guardian, 0.26, 0.86, 0.28, 0.64, 1.24, 0.16, obsidianMat);
      addPart(guardian, 0.09, 2.45, 0.09, 0.72, 1.22, 0.44, obsidianMat);
      addPart(guardian, 0.08, 0.78, 0.58, 0.72, 2.08, 0.66, runePurpleMat);

      // Horned Helm & Glowing Crimson Eyes
      addPart(guardian, 0.46, 0.52, 0.46, 0, 2.12, 0, obsidianMat);
      const helmHornL = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.08, 0.44, 6)), obsidianMat);
      helmHornL.position.set(-0.26, 2.44, 0.04);
      helmHornL.rotation.z = 0.35;
      guardian.add(helmHornL);
      const helmHornR = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.08, 0.44, 6)), obsidianMat);
      helmHornR.position.set(0.26, 2.44, 0.04);
      helmHornR.rotation.z = -0.35;
      guardian.add(helmHornR);
      addPart(guardian, 0.12, 0.07, 0.06, -0.1, 2.14, 0.24, crimsonEyeMat, false, false);
      addPart(guardian, 0.12, 0.07, 0.06, 0.1, 2.14, 0.24, crimsonEyeMat, false, false);

      // Billowing Cloak
      addPart(guardian, 0.98, 1.56, 0.14, 0, 1.05, -0.34, obsidianMat);

      // Invincible Barrier Sphere surrounding Guardian
      const barrierSphere = new THREE.Mesh(
        regGeo(new THREE.SphereGeometry(1.42, 20, 16)),
        barrierMat,
      );
      barrierSphere.position.set(0, 1.32, 0);
      guardian.add(barrierSphere);

      const gPos = localToWorld(0, fy, -2.45);
      this.evolutionGuardianPos = gPos.clone();
      building.guardianPos = gPos.clone();
      physics.addCenteredBox(gPos.x, fy + 1.25, gPos.z, 1.35, 2.5, 1.35, 'solid', 'stone');
    }

    // =========================================================================
    // 8. ROYAL ARMY COMMANDER CHAMBER (0, 35, facing North toward Central Gate)
    // =========================================================================
    {
      const { group, building, localToWorld } = createShell({
        id: 'bldg-war-commander',
        nameAr: 'غرفة قيادة الجيش والقلعة',
        subtitleAr: 'استدعاء قائد الجيش · خطط الحرب والدفاع الملكي',
        signLatin: 'ROYAL WAR COMMAND CHAMBER',
        kind: 'war_commander',
        cx: 0,
        cz: 35,
        w: 10,
        d: 9,
        floorY: 0.18,
        facing: 'N',
        wallMat: materials.basaltDark,
        accentBg: '#1c1014',
        accentFg: '#facc15',
        npcId: 'war-commander-altar',
        npcNameAr: 'مذبح استدعاء قائد الجيش',
      });
      const fy = building.floorY;

      const cmdObsidian = regMat(
        new THREE.MeshStandardMaterial({ color: 0x141622, roughness: 0.44, metalness: 0.45 }),
      );
      const cmdGoldGlow = regMat(
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xd97706,
          emissiveIntensity: 1.55,
          roughness: 0.25,
        }),
      );
      const cmdBannerMat = regMat(
        new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.85 }),
      );

      // Rooftop Royal War Beacon
      const roofBeacon = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.55, 0)), cmdGoldGlow);
      roofBeacon.position.set(0, fy + 5.15, 0);
      group.add(roofBeacon);

      // Tactical War Floor Carpet
      addPart(group, 4.8, 0.03, 5.2, 0, fy + 0.015, -0.2, rugMat, false, true);

      // Four Corner War Standards / Banners
      for (const [bx, bz] of [
        [-3.6, -2.8],
        [3.6, -2.8],
        [-3.6, 1.8],
        [3.6, 1.8],
      ]) {
        addPart(group, 0.28, 3.3, 0.28, bx, fy + 1.65, bz, materials.wroughtIron);
        addPart(group, 0.08, 1.9, 0.75, bx * 0.9, fy + 2.25, bz, cmdBannerMat);
        const bw = localToWorld(bx, fy + 1.65, bz);
        physics.addCenteredBox(bw.x, bw.y, bw.z, 0.45, 3.3, 0.45, 'solid', 'stone');
      }

      // Central War Command Table & Commander Summoning Sigil Altar
      addPart(group, 2.2, 0.92, 1.5, 0, fy + 0.46, -0.5, cmdObsidian);
      addPart(group, 2.35, 0.1, 1.65, 0, fy + 0.96, -0.5, materials.brass);
      const holoOrb = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.32, 0)), cmdGoldGlow);
      holoOrb.position.set(0, fy + 1.48, -0.5);
      group.add(holoOrb);
      const cmdRing = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.86, 0.055, 10, 28)), cmdGoldGlow);
      cmdRing.rotation.x = Math.PI * 0.44;
      cmdRing.position.set(0, fy + 1.46, -0.5);
      group.add(cmdRing);
      this.commanderAltarRing = cmdRing;

      const aw = localToWorld(0, fy + 0.52, -0.5);
      physics.addCenteredBox(aw.x, aw.y, aw.z, 2.3, 1.25, 1.6, 'solid', 'stone');
      building.altarPos = localToWorld(0, fy, -0.5);
    }
  }

  public getEvolutionGuardianTarget(): {
    id: string;
    nameAr: string;
    pos: THREE.Vector3;
    radius: number;
  } | null {
    if (!this.evolutionGuardianPos) return null;
    return {
      id: 'bldg-shadow-evolution-guardian',
      nameAr: 'أومبرا الخالد (حارس التطوير)',
      pos: this.evolutionGuardianPos,
      radius: 1.45,
    };
  }

  public triggerEvolutionGuardianBarrierFlash(): void {
    this.evolutionGuardianFlashTimer = 0.65;
  }

  public getShopkeeperAnchors(): Array<{
    npcId: string;
    nameAr: string;
    shopType: ShopType;
    buildingNameAr: string;
    position: THREE.Vector3;
    facingYaw: number;
  }> {
    const out: Array<{
      npcId: string;
      nameAr: string;
      shopType: ShopType;
      buildingNameAr: string;
      position: THREE.Vector3;
      facingYaw: number;
    }> = [];

    for (const b of this.buildings) {
      if (
        b.kind === 'home' ||
        b.kind === 'shadow_evolution' ||
        b.kind === 'war_commander' ||
        !b.npcId ||
        !b.npcPos ||
        !b.npcNameAr
      ) {
        continue;
      }
      let yaw = 0;
      if (b.facing === 'N') yaw = Math.PI;
      else if (b.facing === 'E') yaw = Math.PI / 2;
      else if (b.facing === 'W') yaw = -Math.PI / 2;
      out.push({
        npcId: b.npcId,
        nameAr: b.npcNameAr,
        shopType: b.kind,
        buildingNameAr: b.nameAr,
        position: b.npcPos.clone(),
        facingYaw: yaw,
      });
    }
    return out;
  }

  public update(delta: number, playerPos: THREE.Vector3, npcPositions: THREE.Vector3[]): boolean {
    this.elapsedAcc += delta;
    if (this.evolutionAltarRing) {
      this.evolutionAltarRing.rotation.z += delta * 1.4;
      this.evolutionAltarRing.rotation.y += delta * 0.7;
    }
    if (this.commanderAltarRing) {
      this.commanderAltarRing.rotation.z -= delta * 1.2;
      this.commanderAltarRing.rotation.y += delta * 0.65;
    }
    if (this.evolutionGuardianGroup) {
      this.evolutionGuardianGroup.position.y = 0.18 + Math.sin(this.elapsedAcc * 1.9) * 0.04;
    }
    if (this.evolutionGuardianFlashTimer > 0) {
      this.evolutionGuardianFlashTimer = Math.max(0, this.evolutionGuardianFlashTimer - delta);
    }
    if (this.evolutionGuardianBarrierMat) {
      const pulse = 0.12 + 0.05 * Math.sin(this.elapsedAcc * 3.1);
      this.evolutionGuardianBarrierMat.opacity = Math.min(
        0.65,
        pulse + this.evolutionGuardianFlashTimer * 0.72,
      );
    }

    let anyOpenedNow = false;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.manualDoorLockTimer > 0) {
        b.manualDoorLockTimer = Math.max(0, b.manualDoorLockTimer - delta);
      }

      const dPlayer = Math.hypot(playerPos.x - b.doorPos.x, playerPos.z - b.doorPos.z);
      let shouldOpen = b.doorLatchedOpen || dPlayer < 3.6;

      if (!shouldOpen) {
        for (let j = 0; j < npcPositions.length; j++) {
          const np = npcPositions[j];
          if (Math.hypot(np.x - b.doorPos.x, np.z - b.doorPos.z) < 3.2) {
            shouldOpen = true;
            break;
          }
        }
      }

      const prev = b.doorOpenProgress;
      const target = shouldOpen ? 1 : 0;
      b.doorOpenProgress = THREE.MathUtils.damp(b.doorOpenProgress, target, 8, delta);
      if (prev < 0.25 && b.doorOpenProgress >= 0.25) {
        anyOpenedNow = true;
      }
      // Swing inward cleanly (-95 deg) so it never blocks outside approach
      b.doorPivot.rotation.y = -b.doorOpenProgress * (Math.PI * 0.54);
    }
    return anyOpenedNow;
  }

  public getInsideBuilding(playerPos: THREE.Vector3): InternalBuilding | null {
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (
        playerPos.x >= b.interiorMinX &&
        playerPos.x <= b.interiorMaxX &&
        playerPos.z >= b.interiorMinZ &&
        playerPos.z <= b.interiorMaxZ &&
        playerPos.y < b.floorY + 3.8
      ) {
        return b;
      }
    }
    return null;
  }

  public getNearestPrompt(playerPos: THREE.Vector3): ActivePromptInfo | null {
    const inside = this.getInsideBuilding(playerPos);

    if (inside) {
      if (inside.kind === 'home') {
        if (inside.bedPos && Math.hypot(playerPos.x - inside.bedPos.x, playerPos.z - inside.bedPos.z) < 2.6) {
          return {
            id: `${inside.id}-bed`,
            kind: 'home_bed',
            labelAr: 'اضغط F · الراحة في السرير (استعادة الصحة)',
            sublabelAr: inside.nameAr,
            buildingId: inside.id,
          };
        }
        if (inside.storagePos && Math.hypot(playerPos.x - inside.storagePos.x, playerPos.z - inside.storagePos.z) < 2.6) {
          return {
            id: `${inside.id}-storage`,
            kind: 'home_storage',
            labelAr: 'اضغط F · فتح الخزانة الشخصية والحقيبة',
            sublabelAr: inside.nameAr,
            buildingId: inside.id,
          };
        }
      } else if (inside.kind === 'shadow_evolution') {
        const dAltar = inside.altarPos
          ? Math.hypot(playerPos.x - inside.altarPos.x, playerPos.z - inside.altarPos.z)
          : 99;
        const dGuardian = inside.guardianPos
          ? Math.hypot(playerPos.x - inside.guardianPos.x, playerPos.z - inside.guardianPos.z)
          : 99;
        if (dAltar < 4.2 || dGuardian < 4.0) {
          return {
            id: `${inside.id}-altar`,
            kind: 'shadow_evolution',
            labelAr: 'اضغط F · فتح مذبح تطوير ودمج الظلال',
            sublabelAr: 'أومبرا الخالد (حارس منيع) · شظايا الظلال',
            buildingId: inside.id,
          };
        }
      } else if (inside.kind === 'war_commander') {
        const dAltar = inside.altarPos
          ? Math.hypot(playerPos.x - inside.altarPos.x, playerPos.z - inside.altarPos.z)
          : 99;
        if (dAltar < 4.5) {
          return {
            id: `${inside.id}-commander-altar`,
            kind: 'war_commander',
            labelAr: 'اضغط F · فتح غرفة قيادة الجيش واستدعاء القائد',
            sublabelAr: 'الأوامر العسكرية · القائد الأسطوري · الإعمار',
            buildingId: inside.id,
          };
        }
      } else if (inside.npcPos && inside.npcId) {
        const dNpc = Math.hypot(playerPos.x - inside.npcPos.x, playerPos.z - inside.npcPos.z);
        if (dNpc < 3.8) {
          return {
            id: `${inside.id}-shop`,
            kind: 'shop',
            labelAr: `اضغط F · التحدث مع ${inside.npcNameAr} وفتح المتجر`,
            sublabelAr: inside.nameAr,
            shopType: inside.kind,
            buildingId: inside.id,
            npcId: inside.npcId,
          };
        }
      }

      if (Math.hypot(playerPos.x - inside.doorPos.x, playerPos.z - inside.doorPos.z) < 2.5) {
        return {
          id: `${inside.id}-exit`,
          kind: 'door',
          labelAr: `اضغط F · الخروج من ${inside.nameAr}`,
          buildingId: inside.id,
        };
      }
      return null;
    }

    // Outside: check nearest doorway
    let best: InternalBuilding | null = null;
    let bestDist = 3.2;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      const d = Math.hypot(playerPos.x - b.doorPos.x, playerPos.z - b.doorPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }

    if (best) {
      return {
        id: `${best.id}-enter`,
        kind: 'door',
        labelAr: `اضغط F · دخول ${best.nameAr}`,
        sublabelAr: best.subtitleAr,
        buildingId: best.id,
      };
    }

    return null;
  }

  public getBuildingById(id: string): InternalBuilding | null {
    return this.buildings.find((b) => b.id === id) ?? null;
  }

  public dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.texs.forEach((t) => t.dispose());
  }
}
