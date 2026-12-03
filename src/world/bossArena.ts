import * as THREE from 'three';
import { ActivePromptInfo } from '../types/game';
import { MaterialLibrary } from './materials';
import { CollisionWorld } from './physics';

export const TOWER_CENTER_POS = new THREE.Vector3(0, 0, -46);
export const TOWER_BEACON_WORLD = new THREE.Vector3(0, 56, -46);
export const SURFACE_PORTAL_POS = new THREE.Vector3(0, 0, -40.8);
export const SURFACE_RETURN_SPAWN = new THREE.Vector3(0, 0.12, -35.8);

export const ARENA_CENTER = new THREE.Vector3(0, -40, -180);
export const ARENA_RADIUS = 24.5;
export const ARENA_ENTRY_SPAWN = new THREE.Vector3(0, -39.88, -149.2);
export const BOSS_SPAWN_POS = new THREE.Vector3(0, -40, -187.5);
export const ARENA_EXIT_PORTAL_POS = new THREE.Vector3(0, -40, -203.2);

// Raised stone sanctuary balcony INSIDE the same boss castle (NW sector, clear of all 6 pillars & breaches)
export const ARENA_RESCUE_PLATFORM_LOCAL = { x: -11.4, y: 3.8, z: -16.8 } as const;
export const ARENA_RESCUE_PLATFORM_POS = new THREE.Vector3(
  ARENA_CENTER.x + ARENA_RESCUE_PLATFORM_LOCAL.x,
  ARENA_CENTER.y + ARENA_RESCUE_PLATFORM_LOCAL.y,
  ARENA_CENTER.z + ARENA_RESCUE_PLATFORM_LOCAL.z,
);
export const ARENA_RESCUE_FACING_YAW = Math.atan2(
  -ARENA_RESCUE_PLATFORM_LOCAL.x,
  -ARENA_RESCUE_PLATFORM_LOCAL.z,
);

export interface ArenaPillar {
  x: number;
  z: number;
  radius: number;
}

export const ARENA_PILLARS: ArenaPillar[] = Array.from({ length: 6 }, (_, i) => {
  const angle = (i * Math.PI) / 3;
  return {
    x: ARENA_CENTER.x + Math.cos(angle) * 15.8,
    z: ARENA_CENTER.z + Math.sin(angle) * 15.8,
    radius: 1.45,
  };
});

/**
 * Clamps any 3D flight point strictly inside the circular boss castle walls and below the dome ceiling.
 */
export function clampPointInsideBossArena(
  pos: THREE.Vector3,
  wallMargin = 1.85,
  pillarMargin = 2.15,
): THREE.Vector3 {
  const dx = pos.x - ARENA_CENTER.x;
  const dz = pos.z - ARENA_CENTER.z;
  const dist = Math.hypot(dx, dz);
  const maxR = Math.max(2, ARENA_RADIUS - wallMargin);
  if (dist > maxR && dist > 1e-4) {
    pos.x = ARENA_CENTER.x + (dx / dist) * maxR;
    pos.z = ARENA_CENTER.z + (dz / dist) * maxR;
  }
  // Keep clear of arena pillars in XZ plane across two passes
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < ARENA_PILLARS.length; i++) {
      const p = ARENA_PILLARS[i];
      const px = pos.x - p.x;
      const pz = pos.z - p.z;
      const pd = Math.hypot(px, pz);
      const minClear = p.radius + pillarMargin;
      if (pd < minClear) {
        if (pd > 1e-4) {
          pos.x = p.x + (px / pd) * minClear;
          pos.z = p.z + (pz / pd) * minClear;
        } else {
          pos.x = p.x + minClear;
        }
      }
    }
  }
  pos.y = THREE.MathUtils.clamp(pos.y, ARENA_CENTER.y, ARENA_CENTER.y + 12.2);
  return pos;
}

/**
 * Builds a collision-safe polyline inside the boss castle that routes smoothly around ARENA_PILLARS
 * and strictly stays inside ARENA_RADIUS and beneath the vaulted stone ceiling dome.
 */
export function buildArenaSafeFlightPath(
  from: THREE.Vector3,
  to: THREE.Vector3,
  cruiseY: number,
): THREE.Vector3[] {
  const safeCruiseY = THREE.MathUtils.clamp(cruiseY, ARENA_CENTER.y + 5.2, ARENA_CENTER.y + 11.4);
  const startCruise = clampPointInsideBossArena(
    new THREE.Vector3(from.x, safeCruiseY, from.z),
    1.9,
    2.25,
  );
  const endCruise = clampPointInsideBossArena(
    new THREE.Vector3(to.x, Math.max(safeCruiseY, to.y + 1.8), to.z),
    1.9,
    2.25,
  );

  // Sample chord densely & deflect mid-waypoints cleanly around any pillar or wall intrusion
  const path: THREE.Vector3[] = [startCruise.clone()];
  const steps = 16;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const wp = new THREE.Vector3().lerpVectors(startCruise, endCruise, t);
    wp.y += Math.sin(t * Math.PI) * 1.45;
    clampPointInsideBossArena(wp, 2.0, 2.45);
    path.push(wp);
  }
  path.push(endCruise);

  // Smooth & re-enforce pillar clearance so linear segments between adjacent waypoints also clear pillars cleanly
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < path.length - 1; i++) {
      path[i].x = path[i - 1].x * 0.25 + path[i].x * 0.5 + path[i + 1].x * 0.25;
      path[i].z = path[i - 1].z * 0.25 + path[i].z * 0.5 + path[i + 1].z * 0.25;
      clampPointInsideBossArena(path[i], 2.0, 2.45);
    }
  }
  return path;
}

export function sampleArenaFlightPath(
  path: THREE.Vector3[],
  t: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  if (path.length === 0) return out.copy(ARENA_CENTER);
  if (path.length === 1) return out.copy(path[0]);
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  // Smooth ease-in-out progress so flight takeoff & arrival are natural
  const smoothT = clamped * clamped * (3 - 2 * clamped);
  const scaled = smoothT * (path.length - 1);
  const idx = Math.min(path.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  return out.lerpVectors(path[idx], path[idx + 1], localT);
}

export const BREACH_WALL_INDICES = [8, 16, 4, 20] as const;

export type WallBreachMode = 'intact' | 'shaking' | 'cracking' | 'breached';

interface BreachBlock {
  mesh: THREE.Mesh;
  restPos: THREE.Vector3;
  restRot: THREE.Euler;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  settled: boolean;
}

interface WallBreachSection {
  group: THREE.Group;
  wallAngle: number;
  inwardDir: THREE.Vector3;
  worldFacePos: THREE.Vector3;
  blocks: BreachBlock[];
  crackGroup: THREE.Group;
  crackMat: THREE.MeshStandardMaterial;
  breachLight: THREE.PointLight;
  mode: WallBreachMode;
  shakeIntensity: number;
}

interface CeilingRiftSection {
  group: THREE.Group;
  dropLocalX: number;
  dropLocalZ: number;
  ceilingHeight: number;
  wallAngle: number;
  inwardDir: THREE.Vector3;
  worldRiftPos: THREE.Vector3;
  worldFloorPos: THREE.Vector3;
  blocks: BreachBlock[];
  crackGroup: THREE.Group;
  crackMat: THREE.MeshStandardMaterial;
  riftLight: THREE.PointLight;
  mode: WallBreachMode;
  shakeIntensity: number;
}

export class BossArenaSystem {
  public readonly root = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly entranceGateMesh: THREE.Group;
  private readonly exitPortalVeil: THREE.Mesh;
  private readonly surfacePortalVeil: THREE.Mesh;
  private readonly surfaceGateLeftPivot: THREE.Group;
  private readonly surfaceGateRightPivot: THREE.Group;
  private readonly towerBeamCoreMat: THREE.MeshBasicMaterial;
  private readonly towerBeamOuterMat: THREE.MeshBasicMaterial;
  private readonly towerCrownRing: THREE.Mesh;
  private readonly runeRingMat: THREE.MeshStandardMaterial;
  private readonly flameMats: THREE.MeshStandardMaterial[] = [];
  private readonly arenaPulseLight: THREE.PointLight;
  private readonly surfacePortalLight: THREE.PointLight;
  private readonly wallBreaches: WallBreachSection[] = [];
  private readonly ceilingRifts: CeilingRiftSection[] = [];

  private gateLocked = false;
  private gateClosedProgress = 0; // 0 = open (raised), 1 = closed (lowered)
  private surfaceGateTargetOpen = false;
  private surfaceGateOpenProgress = 0;
  private pulseIntensity = 0;
  private enragedAtmosphere = false;

  constructor(cityMats: MaterialLibrary, physics: CollisionWorld) {
    // 1. Shared arena stone & dark metal materials
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: 0x262930,
      roughness: 0.88,
      metalness: 0.08,
    });
    const carvedStoneMat = new THREE.MeshStandardMaterial({
      color: 0x353944,
      roughness: 0.8,
      metalness: 0.12,
    });
    const basaltTrimMat = new THREE.MeshStandardMaterial({
      color: 0x17191f,
      roughness: 0.55,
      metalness: 0.42,
    });
    const ancientGoldMat = new THREE.MeshStandardMaterial({
      color: 0x8b7652,
      roughness: 0.45,
      metalness: 0.58,
    });
    this.runeRingMat = new THREE.MeshStandardMaterial({
      color: 0x185c75,
      emissive: 0x28d6ff,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.25,
    });
    const portalVeilMat = new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      emissive: 0x2de2ff,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
    });
    const exitVeilMat = portalVeilMat.clone();

    this.materials.push(
      darkStoneMat,
      carvedStoneMat,
      basaltTrimMat,
      ancientGoldMat,
      this.runeRingMat,
      portalVeilMat,
      exitVeilMat,
    );

    // =========================================================================
    // A. MASSIVE CENTRAL BOSS GATE TOWER AT (0, 0, -46) — Portal Base (0, 0, -40.8)
    // =========================================================================
    const towerGroup = new THREE.Group();
    towerGroup.position.copy(TOWER_CENTER_POS);
    this.root.add(towerGroup);

    // Stepped stone foundation plinth
    const plinth1 = this.box(12.2, 0.36, 12.6, carvedStoneMat, true);
    plinth1.position.set(0, 0.18, 0.2);
    towerGroup.add(plinth1);

    const plinth2 = this.box(10.6, 0.38, 10.8, darkStoneMat, true);
    plinth2.position.set(0, 0.52, 0);
    towerGroup.add(plinth2);

    // Base Bastion Walls around South-facing Boss Gate archway (walkway opening x in [-1.6, 1.6], z front = +5.2)
    const leftBasePier = this.box(3.3, 15.0, 9.8, darkStoneMat, true);
    leftBasePier.position.set(-3.25, 7.5, 0);
    towerGroup.add(leftBasePier);

    const rightBasePier = this.box(3.3, 15.0, 9.8, darkStoneMat, true);
    rightBasePier.position.set(3.25, 7.5, 0);
    towerGroup.add(rightBasePier);

    const backBaseWall = this.box(3.4, 15.0, 4.4, darkStoneMat, true);
    backBaseWall.position.set(0, 7.5, -2.7);
    towerGroup.add(backBaseWall);

    const gateUpperChamber = this.box(3.4, 9.8, 5.4, carvedStoneMat, true);
    gateUpperChamber.position.set(0, 10.1, 2.2);
    towerGroup.add(gateUpperChamber);

    // Four heavy corner buttresses rising up the base tier
    for (const bx of [-4.85, 4.85]) {
      for (const bz of [-4.85, 4.85]) {
        const buttress = this.box(1.55, 16.4, 1.55, basaltTrimMat, true);
        buttress.position.set(bx, 8.2, bz);
        towerGroup.add(buttress);
      }
    }

    // Gold/basalt horizontal cornice bands
    const band1 = this.box(10.8, 0.75, 10.8, ancientGoldMat, true);
    band1.position.set(0, 15.35, 0);
    towerGroup.add(band1);

    // Mid Spire (y = 15.7 .. 31.7)
    const midSpire = this.box(7.6, 16.0, 7.6, carvedStoneMat, true);
    midSpire.position.set(0, 23.7, 0);
    towerGroup.add(midSpire);

    for (const bx of [-3.9, 3.9]) {
      for (const bz of [-3.9, 3.9]) {
        const rib = this.box(0.95, 16.6, 0.95, basaltTrimMat, true);
        rib.position.set(bx, 23.7, bz);
        towerGroup.add(rib);
      }
    }

    // Mid spire glowing cyan rune slits on all 4 cardinal sides so it's visible across RAW CITY
    for (const side of [
      { x: 0, z: 3.84, w: 0.36, d: 0.14 },
      { x: 0, z: -3.84, w: 0.36, d: 0.14 },
      { x: 3.84, z: 0, w: 0.14, d: 0.36 },
      { x: -3.84, z: 0, w: 0.14, d: 0.36 },
    ]) {
      const slit = this.box(side.w, 13.4, side.d, this.runeRingMat, false);
      slit.position.set(side.x, 23.7, side.z);
      towerGroup.add(slit);
    }

    const band2 = this.box(8.3, 0.7, 8.3, ancientGoldMat, true);
    band2.position.set(0, 32.0, 0);
    towerGroup.add(band2);

    // Upper Citadel Crown (y = 32.3 .. 44.5)
    const upperShaft = this.box(5.6, 12.2, 5.6, darkStoneMat, true);
    upperShaft.position.set(0, 38.4, 0);
    towerGroup.add(upperShaft);

    const crownCollar = this.box(6.6, 0.9, 6.6, ancientGoldMat, true);
    crownCollar.position.set(0, 44.6, 0);
    towerGroup.add(crownCollar);

    // Four Crown Spire Prongs framing the skyward energy beam
    for (const px of [-2.45, 2.45]) {
      for (const pz of [-2.45, 2.45]) {
        const prong = this.box(0.9, 4.6, 0.9, basaltTrimMat, true);
        prong.position.set(px, 47.0, pz);
        towerGroup.add(prong);
        const cap = this.box(0.55, 0.8, 0.55, this.runeRingMat, false);
        cap.position.set(px, 49.6, pz);
        towerGroup.add(cap);
      }
    }

    // Orbiting horizontal energy halo ring at tower peak
    const crownRingGeo = new THREE.TorusGeometry(4.4, 0.24, 12, 36);
    this.geometries.push(crownRingGeo);
    this.towerCrownRing = new THREE.Mesh(crownRingGeo, this.runeRingMat);
    this.towerCrownRing.rotation.x = Math.PI / 2;
    this.towerCrownRing.position.set(0, 48.2, 0);
    towerGroup.add(this.towerCrownRing);

    // Towering Skyward Glowing Energy Beam (visible from every corner of RAW CITY!)
    const beamCoreGeo = new THREE.CylinderGeometry(1.05, 1.75, 138, 16, 1, true);
    const beamOuterGeo = new THREE.CylinderGeometry(2.55, 3.6, 134, 16, 1, true);
    this.geometries.push(beamCoreGeo, beamOuterGeo);
    this.towerBeamCoreMat = new THREE.MeshBasicMaterial({
      color: 0x99f6ff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.towerBeamOuterMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.materials.push(this.towerBeamCoreMat, this.towerBeamOuterMat);

    const beamCore = new THREE.Mesh(beamCoreGeo, this.towerBeamCoreMat);
    beamCore.position.set(0, 44.5 + 69, 0);
    towerGroup.add(beamCore);

    const beamOuter = new THREE.Mesh(beamOuterGeo, this.towerBeamOuterMat);
    beamOuter.position.set(0, 44.5 + 67, 0);
    towerGroup.add(beamOuter);

    const beaconOrbGeo = new THREE.OctahedronGeometry(1.55, 1);
    this.geometries.push(beaconOrbGeo);
    const beaconOrb = new THREE.Mesh(beaconOrbGeo, this.runeRingMat);
    beaconOrb.position.set(0, 47.6, 0);
    towerGroup.add(beaconOrb);

    // Carved South Boss Gate Arch Frame at local z = +5.2 (world z = -40.8)
    const archLeft = this.box(0.85, 5.1, 1.35, basaltTrimMat, true);
    archLeft.position.set(-1.95, 2.85, 5.15);
    towerGroup.add(archLeft);

    const archRight = this.box(0.85, 5.1, 1.35, basaltTrimMat, true);
    archRight.position.set(1.95, 2.85, 5.15);
    towerGroup.add(archRight);

    const archLintel = this.box(5.4, 0.95, 1.55, basaltTrimMat, true);
    archLintel.position.set(0, 5.55, 5.15);
    towerGroup.add(archLintel);

    const archCrest = this.box(2.5, 0.75, 1.25, ancientGoldMat, true);
    archCrest.position.set(0, 6.35, 5.2);
    towerGroup.add(archCrest);

    for (const sx of [-1.42, 1.42]) {
      const strip = this.box(0.09, 4.4, 0.2, this.runeRingMat, false);
      strip.position.set(sx, 2.75, 5.82);
      towerGroup.add(strip);
    }

    // Twin Animated Carved Gate Doors inside the Base Archway
    this.surfaceGateLeftPivot = new THREE.Group();
    this.surfaceGateLeftPivot.position.set(-1.55, 0.45, 5.25);
    const leftDoorSlab = this.box(1.54, 4.55, 0.26, basaltTrimMat, true);
    leftDoorSlab.position.set(0.77, 2.28, 0);
    const leftDoorTrim = this.box(1.36, 4.2, 0.3, ancientGoldMat, false);
    leftDoorTrim.position.set(0.77, 2.28, 0);
    const leftDoorRune = this.box(0.14, 3.4, 0.34, this.runeRingMat, false);
    leftDoorRune.position.set(1.18, 2.28, 0);
    this.surfaceGateLeftPivot.add(leftDoorSlab, leftDoorTrim, leftDoorRune);
    towerGroup.add(this.surfaceGateLeftPivot);

    this.surfaceGateRightPivot = new THREE.Group();
    this.surfaceGateRightPivot.position.set(1.55, 0.45, 5.25);
    const rightDoorSlab = this.box(1.54, 4.55, 0.26, basaltTrimMat, true);
    rightDoorSlab.position.set(-0.77, 2.28, 0);
    const rightDoorTrim = this.box(1.36, 4.2, 0.3, ancientGoldMat, false);
    rightDoorTrim.position.set(-0.77, 2.28, 0);
    const rightDoorRune = this.box(0.14, 3.4, 0.34, this.runeRingMat, false);
    rightDoorRune.position.set(-1.18, 2.28, 0);
    this.surfaceGateRightPivot.add(rightDoorSlab, rightDoorTrim, rightDoorRune);
    towerGroup.add(this.surfaceGateRightPivot);

    // Glowing Cyan Boss Portal Veil inside Tower Base Archway behind doors
    const veilGeo = new THREE.PlaneGeometry(3.15, 4.6);
    this.geometries.push(veilGeo);
    this.surfacePortalVeil = new THREE.Mesh(veilGeo, portalVeilMat);
    this.surfacePortalVeil.position.set(0, 2.72, 4.35);
    towerGroup.add(this.surfacePortalVeil);

    // Twin stone braziers flanking tower gateway entrance
    for (const sx of [-2.95, 2.95]) {
      const ped = this.box(0.78, 1.18, 0.78, carvedStoneMat, true);
      ped.position.set(sx, 0.59, 6.45);
      towerGroup.add(ped);

      const flameMat = new THREE.MeshStandardMaterial({
        color: 0x38d9ff,
        emissive: 0x2ad0ff,
        emissiveIntensity: 2.2,
        roughness: 0.25,
      });
      this.materials.push(flameMat);
      this.flameMats.push(flameMat);
      const flameGeo = new THREE.OctahedronGeometry(0.29, 0);
      this.geometries.push(flameGeo);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(sx, 1.48, 6.45);
      towerGroup.add(flame);
    }

    this.surfacePortalLight = new THREE.PointLight(0x37d8ff, 3.2, 18, 1.5);
    this.surfacePortalLight.position.set(0, 3.4, 6.4);
    towerGroup.add(this.surfacePortalLight);

    // Tower Base Physics Colliders (left pier, right pier, rear wall — leaving center archway open!)
    physics.addCenteredBox(TOWER_CENTER_POS.x - 3.45, 7.5, TOWER_CENTER_POS.z, 3.7, 15.0, 10.6, 'solid', 'stone');
    physics.addCenteredBox(TOWER_CENTER_POS.x + 3.45, 7.5, TOWER_CENTER_POS.z, 3.7, 15.0, 10.6, 'solid', 'stone');
    physics.addCenteredBox(TOWER_CENTER_POS.x, 7.5, TOWER_CENTER_POS.z - 2.7, 3.6, 15.0, 4.6, 'solid', 'stone');
    physics.addCenteredBox(TOWER_CENTER_POS.x - 2.95, 0.7, TOWER_CENTER_POS.z + 6.45, 0.9, 1.4, 0.9, 'solid', 'stone');
    physics.addCenteredBox(TOWER_CENTER_POS.x + 2.95, 0.7, TOWER_CENTER_POS.z + 6.45, 0.9, 1.4, 0.9, 'solid', 'stone');

    // =========================================================================
    // B. UNDERGROUND CIRCULAR ARENA AT (0, -40, -180)
    // =========================================================================
    const arenaGroup = new THREE.Group();
    arenaGroup.position.copy(ARENA_CENTER);
    this.root.add(arenaGroup);

    // Arena ground disk
    const floorGeo = new THREE.CylinderGeometry(ARENA_RADIUS + 1.5, ARENA_RADIUS + 1.5, 1.2, 48);
    this.geometries.push(floorGeo);
    const floorMesh = new THREE.Mesh(floorGeo, darkStoneMat);
    floorMesh.position.y = -0.6;
    floorMesh.receiveShadow = true;
    arenaGroup.add(floorMesh);

    // Vestibule floor (South approach: local z = +24..+35 -> world z = -156..-145)
    const vestFloor = this.box(10, 1.2, 14, carvedStoneMat, false);
    vestFloor.position.set(0, -0.6, 29.5);
    vestFloor.receiveShadow = true;
    arenaGroup.add(vestFloor);

    // Northern Exit Alcove floor (local z = -26..-20 -> world z = -206..-200)
    const exitFloor = this.box(8.5, 1.2, 8, carvedStoneMat, false);
    exitFloor.position.set(0, -0.6, -24);
    exitFloor.receiveShadow = true;
    arenaGroup.add(exitFloor);

    // Register solid arena floor in CollisionWorld so getGroundAt returns -40 smoothly
    physics.addBox({
      minX: -ARENA_RADIUS - 2,
      maxX: ARENA_RADIUS + 2,
      minY: -42,
      maxY: -40,
      minZ: ARENA_CENTER.z - ARENA_RADIUS - 6,
      maxZ: ARENA_CENTER.z + 36,
      kind: 'solid',
      surface: 'stone',
    });

    // Glowing concentric ritual rings on arena floor
    const innerRingGeo = new THREE.RingGeometry(7.2, 7.55, 48);
    const outerRingGeo = new THREE.RingGeometry(15.5, 15.95, 48);
    this.geometries.push(innerRingGeo, outerRingGeo);
    for (const rGeo of [innerRingGeo, outerRingGeo]) {
      const ringMesh = new THREE.Mesh(rGeo, this.runeRingMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.025;
      arenaGroup.add(ringMesh);
    }

    // Center Guardian sigil octagon
    const centerDiskGeo = new THREE.RingGeometry(2.6, 3.05, 8);
    this.geometries.push(centerDiskGeo);
    const centerDisk = new THREE.Mesh(centerDiskGeo, this.runeRingMat);
    centerDisk.rotation.x = -Math.PI / 2;
    centerDisk.position.set(0, 0.03, -7.5);
    arenaGroup.add(centerDisk);

    // Circular stone perimeter walls (leave openings at South entry z=+24.8 & North exit z=-24.8)
    // Indices in BREACH_WALL_INDICES ([8, 16, 4, 20]) become destructible WallBreachSection walls
    const wallCount = 24;
    for (let i = 0; i < wallCount; i++) {
      const ang = (i / wallCount) * Math.PI * 2;
      const wx = Math.sin(ang) * (ARENA_RADIUS + 0.6);
      const wz = Math.cos(ang) * (ARENA_RADIUS + 0.6);
      // Skip south doorway (ang near 0) and north exit (ang near PI)
      if (Math.abs(wx) < 3.6 && (wz > 20 || wz < -20)) continue;

      const breachOrder = BREACH_WALL_INDICES.indexOf(i as (typeof BREACH_WALL_INDICES)[number]);
      if (breachOrder !== -1) {
        this.buildBreachWallSection(
          arenaGroup,
          breachOrder,
          ang,
          darkStoneMat,
          carvedStoneMat,
          basaltTrimMat,
        );
        continue;
      }

      const seg = this.box(7.4, 20, 2.2, darkStoneMat, false);
      seg.position.set(wx, 10, wz);
      seg.rotation.y = ang;
      arenaGroup.add(seg);

      // Buttress rib
      const rib = this.box(1.3, 21, 1.5, basaltTrimMat, false);
      rib.position.set(Math.sin(ang) * (ARENA_RADIUS - 0.3), 10.5, Math.cos(ang) * (ARENA_RADIUS - 0.3));
      rib.rotation.y = ang;
      arenaGroup.add(rib);
    }

    // Order wallBreaches cleanly by BREACH_WALL_INDICES [0 = Main, 1..3 = Small]
    this.wallBreaches.sort((a, b) => a.group.userData.breachIndex - b.group.userData.breachIndex);

    // Cavernous stone dome ceiling
    const ceilingGeo = new THREE.SphereGeometry(ARENA_RADIUS + 2.5, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45);
    this.geometries.push(ceilingGeo);
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: 0x151821,
      roughness: 0.94,
      side: THREE.BackSide,
    });
    this.materials.push(ceilingMat);
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.position.y = 14;
    arenaGroup.add(ceiling);

    // Build 4 Overhead Ceiling Drop Rifts aligned with pillar-free arena sectors
    for (let rIdx = 0; rIdx < BREACH_WALL_INDICES.length; rIdx++) {
      const wallIdx = BREACH_WALL_INDICES[rIdx];
      const ang = (wallIdx / wallCount) * Math.PI * 2;
      this.buildCeilingRiftSection(
        arenaGroup,
        rIdx,
        ang,
        darkStoneMat,
        carvedStoneMat,
        basaltTrimMat,
      );
    }
    this.ceilingRifts.sort((a, b) => a.group.userData.breachIndex - b.group.userData.breachIndex);

    // Vestibule side walls & roof (local z = +24.8..+35.5)
    for (const sx of [-4.6, 4.6]) {
      const vWall = this.box(1.4, 9.5, 11.5, darkStoneMat, false);
      vWall.position.set(sx, 4.75, 29.5);
      arenaGroup.add(vWall);
      physics.addCenteredBox(ARENA_CENTER.x + sx, ARENA_CENTER.y + 4.75, ARENA_CENTER.z + 29.5, 1.4, 9.5, 11.5, 'solid', 'stone');
    }
    const vBack = this.box(10.6, 9.5, 1.4, basaltTrimMat, false);
    vBack.position.set(0, 4.75, 34.8);
    arenaGroup.add(vBack);
    physics.addCenteredBox(ARENA_CENTER.x, ARENA_CENTER.y + 4.75, ARENA_CENTER.z + 34.8, 10.6, 9.5, 1.4, 'solid', 'stone');

    // Vestibule return sigil
    const vestReturn = this.box(2.6, 0.08, 2.0, this.runeRingMat, false);
    vestReturn.position.set(0, 0.04, 32.8);
    arenaGroup.add(vestReturn);

    // 6 Ancient Stone Pillars + Braziers
    for (let i = 0; i < ARENA_PILLARS.length; i++) {
      const p = ARENA_PILLARS[i];
      const lx = p.x - ARENA_CENTER.x;
      const lz = p.z - ARENA_CENTER.z;

      const base = this.box(2.7, 1.4, 2.7, basaltTrimMat, false);
      base.position.set(lx, 0.7, lz);
      arenaGroup.add(base);

      const shaftGeo = new THREE.CylinderGeometry(1.02, 1.18, 14.5, 10);
      this.geometries.push(shaftGeo);
      const shaft = new THREE.Mesh(shaftGeo, carvedStoneMat);
      shaft.position.set(lx, 8.65, lz);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      arenaGroup.add(shaft);

      const cap = this.box(2.85, 1.2, 2.85, basaltTrimMat, false);
      cap.position.set(lx, 16.4, lz);
      arenaGroup.add(cap);

      const runeBandGeo = new THREE.CylinderGeometry(1.12, 1.12, 0.36, 12);
      this.geometries.push(runeBandGeo);
      const runeBand = new THREE.Mesh(runeBandGeo, this.runeRingMat);
      runeBand.position.set(lx, 4.2, lz);
      arenaGroup.add(runeBand);

      // Brazier mounted on inward side of each pillar
      const inwardAngle = Math.atan2(-lx, -lz);
      const bx = lx + Math.sin(inwardAngle) * 1.45;
      const bz = lz + Math.cos(inwardAngle) * 1.45;
      const bowl = this.box(0.65, 0.45, 0.65, basaltTrimMat, false);
      bowl.position.set(bx, 1.85, bz);
      arenaGroup.add(bowl);

      const flameMat = new THREE.MeshStandardMaterial({
        color: 0x45e0ff,
        emissive: 0x26cfff,
        emissiveIntensity: 2.0,
        roughness: 0.25,
      });
      this.materials.push(flameMat);
      this.flameMats.push(flameMat);
      const flameGeo = new THREE.OctahedronGeometry(0.24, 0);
      this.geometries.push(flameGeo);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(bx, 2.28, bz);
      arenaGroup.add(flame);

      // Register solid pillar collider (AABB matches camera raycast & NPC feelers)
      physics.addCenteredBox(p.x, ARENA_CENTER.y + 8, p.z, p.radius * 1.85, 16, p.radius * 1.85, 'solid', 'stone');
    }

    // Scattered damaged stone ruins near perimeter (cosmetic cover accents)
    const ruinAngles = [0.65, 2.35, 3.85, 5.45];
    for (const ra of ruinAngles) {
      const rx = Math.sin(ra) * 21.2;
      const rz = Math.cos(ra) * 21.2;
      const slab = this.box(2.3, 0.9, 1.4, darkStoneMat, false);
      slab.position.set(rx, 0.45, rz);
      slab.rotation.set(0.08, ra + 0.4, -0.12);
      arenaGroup.add(slab);

      const brokenCol = this.box(0.95, 1.65, 0.95, carvedStoneMat, false);
      brokenCol.position.set(rx + 1.2, 0.65, rz - 0.7);
      brokenCol.rotation.z = 0.28;
      arenaGroup.add(brokenCol);
    }

    // Entrance Gate Frame + Animated Heavy Portcullis (at local z = +24.8 -> world z = -155.2)
    for (const gx of [-3.7, 3.7]) {
      const framePillar = this.box(1.5, 8.2, 2.2, basaltTrimMat, false);
      framePillar.position.set(gx, 4.1, 24.8);
      arenaGroup.add(framePillar);
    }
    const gateHeader = this.box(9.2, 1.8, 2.4, basaltTrimMat, false);
    gateHeader.position.set(0, 8.6, 24.8);
    arenaGroup.add(gateHeader);

    this.entranceGateMesh = new THREE.Group();
    this.entranceGateMesh.position.set(0, 6.2, 24.8); // open position (raised)
    arenaGroup.add(this.entranceGateMesh);

    const gateSlab = this.box(5.9, 6.2, 0.55, basaltTrimMat, false);
    this.entranceGateMesh.add(gateSlab);
    for (let bx = -2.2; bx <= 2.2; bx += 1.1) {
      const bar = this.box(0.18, 6.0, 0.72, ancientGoldMat, false);
      bar.position.x = bx;
      this.entranceGateMesh.add(bar);
    }
    const gateRune = this.box(4.8, 0.25, 0.66, this.runeRingMat, false);
    gateRune.position.y = -1.6;
    this.entranceGateMesh.add(gateRune);

    // Northern Exit Gate & Return Portal (at local z = -23.8 -> world z = -203.8)
    for (const ex of [-2.8, 2.8]) {
      const p = this.box(1.2, 6.4, 1.5, basaltTrimMat, false);
      p.position.set(ex, 3.2, -23.8);
      arenaGroup.add(p);
    }
    const exitTop = this.box(7.0, 1.3, 1.7, basaltTrimMat, false);
    exitTop.position.set(0, 6.6, -23.8);
    arenaGroup.add(exitTop);

    const exitBack = this.box(7.8, 7.6, 1.4, darkStoneMat, false);
    exitBack.position.set(0, 3.8, -25.4);
    arenaGroup.add(exitBack);
    physics.addCenteredBox(ARENA_CENTER.x, ARENA_CENTER.y + 3.8, ARENA_CENTER.z - 25.4, 7.8, 7.6, 1.4, 'solid', 'stone');

    const exitVeilGeo = new THREE.PlaneGeometry(4.2, 5.6);
    this.geometries.push(exitVeilGeo);
    this.exitPortalVeil = new THREE.Mesh(exitVeilGeo, exitVeilMat);
    this.exitPortalVeil.position.set(0, 2.85, -23.7);
    arenaGroup.add(this.exitPortalVeil);

    // Two clean arena lights (slate ambient fill + dynamic cyan pulse light)
    const arenaFillLight = new THREE.PointLight(0x5288b8, 2.8, 65, 1.1);
    arenaFillLight.position.set(0, 14, 0);
    arenaGroup.add(arenaFillLight);

    const entranceLight = new THREE.PointLight(0x4ac8ff, 2.0, 26, 1.4);
    entranceLight.position.set(0, 5.5, 22);
    arenaGroup.add(entranceLight);

    this.arenaPulseLight = new THREE.PointLight(0x2cd8ff, 2.2, 48, 1.2);
    this.arenaPulseLight.position.set(0, 8, -7.5);
    arenaGroup.add(this.arenaPulseLight);

    // =========================================================================
    // C. RAISED STONE SANCTUARY PLATFORM INSIDE THE SAME BOSS CASTLE
    // =========================================================================
    const platGroup = new THREE.Group();
    platGroup.position.set(
      ARENA_RESCUE_PLATFORM_LOCAL.x,
      0,
      ARENA_RESCUE_PLATFORM_LOCAL.z,
    );
    platGroup.rotation.y = ARENA_RESCUE_FACING_YAW;
    arenaGroup.add(platGroup);

    const platY = ARENA_RESCUE_PLATFORM_LOCAL.y; // 3.8m deck top
    const platW = 5.4;
    const platD = 4.2;

    // Carved stone top deck slab & heavy under-cornice
    const deckSlab = this.box(platW, 0.56, platD, carvedStoneMat, true);
    deckSlab.position.set(0, platY - 0.28, 0);
    platGroup.add(deckSlab);

    const deckPlinth = this.box(platW + 0.35, 0.34, platD + 0.35, basaltTrimMat, true);
    deckPlinth.position.set(0, platY - 0.68, 0);
    platGroup.add(deckPlinth);

    // Massive load-bearing stone support piers anchored to arena floor
    for (const px of [-1.85, 1.85]) {
      const pier = this.box(1.05, platY - 0.72, 1.05, darkStoneMat, true);
      pier.position.set(px, (platY - 0.72) * 0.5, -1.05);
      platGroup.add(pier);

      const frontPier = this.box(0.85, platY - 0.72, 0.85, carvedStoneMat, true);
      frontPier.position.set(px, (platY - 0.72) * 0.5, 1.15);
      platGroup.add(frontPier);

      // Brazier pedestals flanking front overlook facing arena combat below
      const brazierBase = this.box(0.55, 0.65, 0.55, basaltTrimMat, true);
      brazierBase.position.set(px * 1.18, platY + 0.32, 1.55);
      platGroup.add(brazierBase);

      const platFlameMat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x22d3ee,
        emissiveIntensity: 2.3,
        roughness: 0.25,
      });
      this.materials.push(platFlameMat);
      this.flameMats.push(platFlameMat);
      const flameGeo = new THREE.OctahedronGeometry(0.22, 0);
      this.geometries.push(flameGeo);
      const pFlame = new THREE.Mesh(flameGeo, platFlameMat);
      pFlame.position.set(px * 1.18, platY + 0.88, 1.55);
      platGroup.add(pFlame);
    }

    // Back crenellated stone parapet (wall side) keeping battle-facing side open for panoramic view
    const backParapet = this.box(platW + 0.2, 0.92, 0.52, basaltTrimMat, true);
    backParapet.position.set(0, platY + 0.46, -1.84);
    platGroup.add(backParapet);
    for (const mx of [-2.1, -0.7, 0.7, 2.1]) {
      const merlon = this.box(0.75, 0.36, 0.56, carvedStoneMat, true);
      merlon.position.set(mx, platY + 1.1, -1.84);
      platGroup.add(merlon);
    }

    // Glowing sanctuary healing sigil ring etched on deck top
    const sanctRingGeo = new THREE.RingGeometry(1.18, 1.48, 32);
    this.geometries.push(sanctRingGeo);
    const sanctRing = new THREE.Mesh(sanctRingGeo, this.runeRingMat);
    sanctRing.rotation.x = -Math.PI / 2;
    sanctRing.position.set(0, platY + 0.025, 0);
    platGroup.add(sanctRing);

    const sanctLight = new THREE.PointLight(0x22d3ee, 2.1, 14, 1.5);
    sanctLight.position.set(0, platY + 2.4, 0.4);
    platGroup.add(sanctLight);

    // Register platform deck in CollisionWorld so standing/landing on it uses exact top stone height
    physics.addCenteredBox(
      ARENA_RESCUE_PLATFORM_POS.x,
      ARENA_CENTER.y + platY - 0.38,
      ARENA_RESCUE_PLATFORM_POS.z,
      platW + 0.4,
      0.76,
      platD + 0.4,
      'platform',
      'stone',
      'boss-rescue-platform',
    );
    // Solid support piers on arena floor (match world footprint cleanly without blocking deck surface)
    for (const ox of [-1.85, 1.85]) {
      const worldPier = new THREE.Vector3(ox, 0, -1.05).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        ARENA_RESCUE_FACING_YAW,
      );
      physics.addCenteredBox(
        ARENA_RESCUE_PLATFORM_POS.x + worldPier.x,
        ARENA_CENTER.y + (platY - 0.75) * 0.5,
        ARENA_RESCUE_PLATFORM_POS.z + worldPier.z,
        1.1,
        platY - 0.75,
        1.1,
        'solid',
        'stone',
        'boss-rescue-pier',
      );
    }

    // Silence unused param lint
    void cityMats;
  }

  private box(
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    castShadow: boolean,
  ): THREE.Mesh {
    const geo = new THREE.BoxGeometry(w, h, d);
    this.geometries.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    return mesh;
  }

  private buildBreachWallSection(
    arenaGroup: THREE.Group,
    breachIndex: number,
    wallAngle: number,
    darkStoneMat: THREE.Material,
    carvedStoneMat: THREE.Material,
    basaltTrimMat: THREE.Material,
  ): void {
    const group = new THREE.Group();
    group.userData.breachIndex = breachIndex;
    const wallRadius = ARENA_RADIUS + 0.6;
    const lx = Math.sin(wallAngle) * wallRadius;
    const lz = Math.cos(wallAngle) * wallRadius;
    group.position.set(lx, 0, lz);
    // +Z faces outward from arena; -Z faces inward toward arena center
    group.rotation.y = wallAngle;
    arenaGroup.add(group);

    // Upper stone wall arch above breakable zone (stays intact as jagged overhead stone lintel)
    const upperWall = this.box(7.6, 10.8, 2.4, darkStoneMat, false);
    upperWall.position.set(0, 14.6, 0);
    group.add(upperWall);

    // Flanking stone buttresses framing the breach cavity
    for (const sx of [-3.35, 3.35]) {
      const jamb = this.box(1.25, 21, 2.4, basaltTrimMat, false);
      jamb.position.set(sx, 10.5, -0.35);
      group.add(jamb);
    }

    // Recessed rocky alcove chamber behind the wall so breaking it reveals a cavernous tunnel
    const tunnelFloor = this.box(7.8, 1.0, 7.2, darkStoneMat, false);
    tunnelFloor.position.set(0, -0.5, 3.2);
    group.add(tunnelFloor);

    const tunnelBack = this.box(7.8, 12.5, 1.4, basaltTrimMat, false);
    tunnelBack.position.set(0, 5.8, 6.2);
    group.add(tunnelBack);

    const tunnelRoof = this.box(7.8, 1.6, 7.2, darkStoneMat, false);
    tunnelRoof.position.set(0, 10.4, 3.2);
    group.add(tunnelRoof);

    for (const sx of [-3.6, 3.6]) {
      const tunnelSide = this.box(1.1, 11.2, 6.8, carvedStoneMat, false);
      tunnelSide.position.set(sx, 5.2, 3.2);
      group.add(tunnelSide);
    }

    // 9 destructible stone masonry blocks across 3 cols x 3 rows covering y=0..9.2
    const blocks: BreachBlock[] = [];
    const colXs = [-1.95, 0, 1.95];
    const rowYs = [1.55, 4.65, 7.75];
    for (let r = 0; r < rowYs.length; r++) {
      for (let c = 0; c < colXs.length; c++) {
        const bw = c === 1 ? 2.15 : 2.05;
        const bh = 3.12;
        const bd = 1.95;
        const bMat = (r + c) % 2 === 0 ? darkStoneMat : carvedStoneMat;
        const mesh = this.box(bw, bh, bd, bMat, true);
        const jitterX = (r % 2 === 0 ? 0.06 : -0.06) * (c - 1);
        const restPos = new THREE.Vector3(colXs[c] + jitterX, rowYs[r], -0.08);
        const restRot = new THREE.Euler(0, 0, 0);
        mesh.position.copy(restPos);
        mesh.rotation.copy(restRot);
        group.add(mesh);
        blocks.push({
          mesh,
          restPos,
          restRot,
          vel: new THREE.Vector3(),
          rotVel: new THREE.Vector3(),
          settled: true,
        });
      }
    }

    // Glowing fracture crack seams on the inner face (-Z) of the wall
    const crackMat = new THREE.MeshStandardMaterial({
      color: 0x3b180a,
      emissive: 0xff6b24,
      emissiveIntensity: 0,
      roughness: 0.4,
      transparent: true,
      opacity: 0,
    });
    this.materials.push(crackMat);

    const crackGroup = new THREE.Group();
    crackGroup.position.set(0, 0, -1.16);
    crackGroup.visible = false;
    group.add(crackGroup);

    const crackSpecs: Array<[number, number, number, number, number]> = [
      [0, 4.6, 0.16, 7.4, 0.18],
      [-1.15, 3.2, 0.12, 4.4, -0.52],
      [1.25, 5.4, 0.12, 4.8, 0.48],
      [-1.55, 6.6, 0.1, 3.1, 0.68],
      [1.45, 2.3, 0.1, 3.3, -0.62],
      [0.18, 2.1, 0.11, 2.6, 0.25],
    ];
    for (const [cx, cy, cw, ch, rotZ] of crackSpecs) {
      const seam = this.box(cw, ch, 0.16, crackMat, false);
      seam.position.set(cx, cy, 0);
      seam.rotation.z = rotZ;
      crackGroup.add(seam);
    }

    const breachLight = new THREE.PointLight(0xff7728, 0, 18, 1.5);
    breachLight.position.set(0, 4.4, -2.4);
    group.add(breachLight);

    const inwardDir = new THREE.Vector3(-Math.sin(wallAngle), 0, -Math.cos(wallAngle)).normalize();
    const worldFacePos = new THREE.Vector3(
      ARENA_CENTER.x + Math.sin(wallAngle) * (ARENA_RADIUS - 0.6),
      ARENA_CENTER.y + 3.6,
      ARENA_CENTER.z + Math.cos(wallAngle) * (ARENA_RADIUS - 0.6),
    );

    this.wallBreaches.push({
      group,
      wallAngle,
      inwardDir,
      worldFacePos,
      blocks,
      crackGroup,
      crackMat,
      breachLight,
      mode: 'intact',
      shakeIntensity: 0,
    });
  }

  private buildCeilingRiftSection(
    arenaGroup: THREE.Group,
    breachIndex: number,
    wallAngle: number,
    darkStoneMat: THREE.Material,
    carvedStoneMat: THREE.Material,
    basaltTrimMat: THREE.Material,
  ): void {
    const isMain = breachIndex === 0;
    const dropRadius = isMain ? 10.2 : 12.4;
    const ceilingHeight = isMain ? 22.8 : 21.2;
    const dropLocalX = Math.sin(wallAngle) * dropRadius;
    const dropLocalZ = Math.cos(wallAngle) * dropRadius;

    const group = new THREE.Group();
    group.userData.breachIndex = breachIndex;
    group.position.set(dropLocalX, ceilingHeight, dropLocalZ);
    group.rotation.y = wallAngle;
    arenaGroup.add(group);

    const rimRadius = isMain ? 3.55 : 2.55;
    // Jagged basalt ring shaft connecting ceiling to upper cavern dome
    const ringCount = 8;
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
      const col = this.box(
        isMain ? 1.85 : 1.45,
        14.0,
        isMain ? 1.65 : 1.35,
        i % 2 === 0 ? basaltTrimMat : darkStoneMat,
        false,
      );
      col.position.set(Math.sin(a) * rimRadius, 6.4, Math.cos(a) * rimRadius);
      col.rotation.y = a;
      col.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
      group.add(col);
    }

    // Breakable overhead stone cap blocks sealing the ceiling shaft
    const blocks: BreachBlock[] = [];
    const offsets = isMain
      ? [-1.6, 0, 1.6]
      : [-1.05, 0, 1.05];
    const blkW = isMain ? 1.75 : 1.18;
    const blkH = isMain ? 1.45 : 1.2;
    for (let r = 0; r < offsets.length; r++) {
      for (let c = 0; c < offsets.length; c++) {
        const mesh = this.box(
          blkW,
          blkH,
          blkW,
          (r + c) % 2 === 0 ? darkStoneMat : carvedStoneMat,
          true,
        );
        const restPos = new THREE.Vector3(offsets[c], 0, offsets[r]);
        const restRot = new THREE.Euler(0, ((r + c) % 2) * 0.14, 0);
        mesh.position.copy(restPos);
        mesh.rotation.copy(restRot);
        group.add(mesh);
        blocks.push({
          mesh,
          restPos,
          restRot,
          vel: new THREE.Vector3(),
          rotVel: new THREE.Vector3(),
          settled: true,
        });
      }
    }

    // Glowing underside fissure cracks visible from the arena floor
    const crackMat = new THREE.MeshStandardMaterial({
      color: 0x3b180a,
      emissive: 0xff7228,
      emissiveIntensity: 0,
      roughness: 0.35,
      transparent: true,
      opacity: 0,
    });
    this.materials.push(crackMat);

    const crackGroup = new THREE.Group();
    crackGroup.position.set(0, -blkH * 0.56, 0);
    crackGroup.visible = false;
    group.add(crackGroup);

    const seamScale = isMain ? 1.0 : 0.72;
    const seamSpecs: Array<[number, number, number, number]> = [
      [0, 0, 5.2 * seamScale, 0.35],
      [0, 0, 4.8 * seamScale, 1.48],
      [-1.0 * seamScale, 0.7 * seamScale, 3.2 * seamScale, -0.68],
      [1.0 * seamScale, -0.7 * seamScale, 3.2 * seamScale, 0.88],
    ];
    for (const [sx, sz, len, rotY] of seamSpecs) {
      const seam = this.box(len, 0.14, 0.16, crackMat, false);
      seam.position.set(sx, 0, sz);
      seam.rotation.y = rotY;
      crackGroup.add(seam);
    }

    const riftLight = new THREE.PointLight(0xff7728, 0, 28, 1.35);
    riftLight.position.set(0, -1.8, 0);
    group.add(riftLight);

    const inwardDir = new THREE.Vector3(-Math.sin(wallAngle), 0, -Math.cos(wallAngle)).normalize();
    const worldRiftPos = new THREE.Vector3(
      ARENA_CENTER.x + dropLocalX,
      ARENA_CENTER.y + ceilingHeight,
      ARENA_CENTER.z + dropLocalZ,
    );
    const worldFloorPos = new THREE.Vector3(
      ARENA_CENTER.x + dropLocalX,
      ARENA_CENTER.y,
      ARENA_CENTER.z + dropLocalZ,
    );

    this.ceilingRifts.push({
      group,
      dropLocalX,
      dropLocalZ,
      ceilingHeight,
      wallAngle,
      inwardDir,
      worldRiftPos,
      worldFloorPos,
      blocks,
      crackGroup,
      crackMat,
      riftLight,
      mode: 'intact',
      shakeIntensity: 0,
    });
  }

  public setBreachState(
    breachIndex: number | 'all',
    mode: WallBreachMode,
    intensity = 1,
  ): void {
    const startIdx = breachIndex === 'all' ? 0 : breachIndex;
    const endIdx = breachIndex === 'all' ? this.wallBreaches.length - 1 : breachIndex;

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const section = this.wallBreaches[idx];
      if (!section) continue;
      const prevMode = section.mode;
      section.mode = mode;
      section.shakeIntensity = intensity;

      if (mode === 'intact') {
        section.crackGroup.visible = false;
        section.crackMat.opacity = 0;
        section.crackMat.emissiveIntensity = 0;
        section.breachLight.intensity = 0;
        for (let b = 0; b < section.blocks.length; b++) {
          const blk = section.blocks[b];
          blk.mesh.visible = true;
          blk.mesh.position.copy(blk.restPos);
          blk.mesh.rotation.copy(blk.restRot);
          blk.vel.set(0, 0, 0);
          blk.rotVel.set(0, 0, 0);
          blk.settled = true;
        }
      } else if (mode === 'shaking') {
        section.crackGroup.visible = true;
        section.crackMat.opacity = 0.25;
        section.crackMat.emissiveIntensity = 0.6 * intensity;
        section.breachLight.intensity = 1.2 * intensity;
      } else if (mode === 'cracking') {
        section.crackGroup.visible = true;
        section.crackMat.opacity = 0.94;
        section.crackMat.emissiveIntensity = 2.8 * intensity;
        section.breachLight.intensity = 6.5 * intensity;
      } else if (mode === 'breached' && prevMode !== 'breached') {
        section.crackGroup.visible = false;
        section.crackMat.opacity = 0;
        section.breachLight.intensity = 3.2;
        for (let b = 0; b < section.blocks.length; b++) {
          const blk = section.blocks[b];
          blk.settled = false;
          // Inward in breach group local space is -Z
          const spreadX = (blk.restPos.x * 1.45) + (Math.random() - 0.5) * 3.8;
          const pushZ = -(4.8 + Math.random() * 6.4);
          const upY = 1.8 + Math.random() * 4.5;
          blk.vel.set(spreadX, upY, pushZ);
          blk.rotVel.set(
            (Math.random() - 0.5) * 6.5,
            (Math.random() - 0.5) * 6.5,
            (Math.random() - 0.5) * 6.5,
          );
        }
      }

      // Synchronize overhead ceiling rift state so both walls & ceiling shatter cleanly
      const rift = this.ceilingRifts[idx];
      if (rift) {
        const prevRiftMode = rift.mode;
        rift.mode = mode;
        rift.shakeIntensity = intensity;
        if (mode === 'intact') {
          rift.crackGroup.visible = false;
          rift.crackMat.opacity = 0;
          rift.crackMat.emissiveIntensity = 0;
          rift.riftLight.intensity = 0;
          for (let b = 0; b < rift.blocks.length; b++) {
            const blk = rift.blocks[b];
            blk.mesh.visible = true;
            blk.mesh.position.copy(blk.restPos);
            blk.mesh.rotation.copy(blk.restRot);
            blk.vel.set(0, 0, 0);
            blk.rotVel.set(0, 0, 0);
            blk.settled = true;
          }
        } else if (mode === 'shaking') {
          rift.crackGroup.visible = true;
          rift.crackMat.opacity = 0.35;
          rift.crackMat.emissiveIntensity = 0.8 * intensity;
          rift.riftLight.intensity = 2.0 * intensity;
        } else if (mode === 'cracking') {
          rift.crackGroup.visible = true;
          rift.crackMat.opacity = 0.96;
          rift.crackMat.emissiveIntensity = 3.2 * intensity;
          rift.riftLight.intensity = 8.0 * intensity;
        } else if (mode === 'breached' && prevRiftMode !== 'breached') {
          rift.crackGroup.visible = false;
          rift.crackMat.opacity = 0;
          rift.riftLight.intensity = 4.6;
          for (let b = 0; b < rift.blocks.length; b++) {
            const blk = rift.blocks[b];
            blk.settled = false;
            blk.vel.set(
              blk.restPos.x * 1.9 + (Math.random() - 0.5) * 4.5,
              -(4.5 + Math.random() * 5.2),
              blk.restPos.z * 1.9 + (Math.random() - 0.5) * 4.5,
            );
            blk.rotVel.set(
              (Math.random() - 0.5) * 7.2,
              (Math.random() - 0.5) * 7.2,
              (Math.random() - 0.5) * 7.2,
            );
          }
        }
      }
    }
  }

  public resetBreachWalls(): void {
    this.setBreachState('all', 'intact', 0);
  }

  public getCeilingDropTransform(
    breachIndex: number,
    outStart: THREE.Vector3,
    outEnd: THREE.Vector3,
    outFacingDir: THREE.Vector3,
  ): number {
    const clampedIdx = Math.max(0, Math.min(this.ceilingRifts.length - 1, breachIndex));
    const rift = this.ceilingRifts[clampedIdx];
    outFacingDir.copy(rift.inwardDir);
    // Start inside the overhead ceiling shaft above the broken stone plug
    outStart.set(
      rift.worldFloorPos.x,
      ARENA_CENTER.y + rift.ceilingHeight + 3.2,
      rift.worldFloorPos.z,
    );
    outEnd.copy(rift.worldFloorPos);
    return Math.atan2(outFacingDir.x, outFacingDir.z);
  }

  public getCeilingBreachPoint(breachIndex: number, outPos: THREE.Vector3): THREE.Vector3 {
    const clampedIdx = Math.max(0, Math.min(this.ceilingRifts.length - 1, breachIndex));
    outPos.copy(this.ceilingRifts[clampedIdx].worldRiftPos);
    return outPos;
  }

  public getBreachSpawnTransform(
    breachIndex: number,
    outStart: THREE.Vector3,
    outEnd: THREE.Vector3,
    outInwardDir: THREE.Vector3,
  ): number {
    const clampedIdx = Math.max(0, Math.min(this.wallBreaches.length - 1, breachIndex));
    const section = this.wallBreaches[clampedIdx];
    const ang = section.wallAngle;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);

    outInwardDir.set(-sinA, 0, -cosA).normalize();
    // Start inside the recessed breach tunnel behind the wall masonry
    const startRadius = ARENA_RADIUS + 2.9;
    const endRadius = clampedIdx === 0 ? ARENA_RADIUS - 4.0 : ARENA_RADIUS - 3.3;

    outStart.set(
      ARENA_CENTER.x + sinA * startRadius,
      ARENA_CENTER.y,
      ARENA_CENTER.z + cosA * startRadius,
    );
    outEnd.set(
      ARENA_CENTER.x + sinA * endRadius,
      ARENA_CENTER.y,
      ARENA_CENTER.z + cosA * endRadius,
    );
    return Math.atan2(outInwardDir.x, outInwardDir.z);
  }

  public getBreachWallPoint(breachIndex: number, outPos: THREE.Vector3): THREE.Vector3 {
    const clampedIdx = Math.max(0, Math.min(this.wallBreaches.length - 1, breachIndex));
    const section = this.wallBreaches[clampedIdx];
    outPos.copy(section.worldFacePos);
    return outPos;
  }

  public getBreachInwardDir(breachIndex: number, outDir: THREE.Vector3): THREE.Vector3 {
    const clampedIdx = Math.max(0, Math.min(this.wallBreaches.length - 1, breachIndex));
    outDir.copy(this.wallBreaches[clampedIdx].inwardDir);
    return outDir;
  }

  public getBreachCount(): number {
    return this.wallBreaches.length;
  }

  public setGateLocked(locked: boolean): void {
    this.gateLocked = locked;
  }

  public isGateLocked(): boolean {
    return this.gateLocked;
  }

  public triggerBluePulse(strength = 1.0): void {
    this.pulseIntensity = Math.max(this.pulseIntensity, strength);
  }

  public setEnragedAtmosphere(enraged: boolean): void {
    this.enragedAtmosphere = enraged;
    if (enraged) {
      this.pulseIntensity = Math.max(this.pulseIntensity, 1.35);
      this.arenaPulseLight.color.setHex(0xb6ecff);
      this.runeRingMat.emissive.setHex(0x88e2ff);
      for (let i = 0; i < this.flameMats.length; i++) {
        this.flameMats[i].color.setHex(0xb8eeff);
        this.flameMats[i].emissive.setHex(0x8ae4ff);
      }
    } else {
      this.arenaPulseLight.color.setHex(0x2cd8ff);
      this.runeRingMat.emissive.setHex(0x28d6ff);
      for (let i = 0; i < this.flameMats.length; i++) {
        this.flameMats[i].color.setHex(0x45e0ff);
        this.flameMats[i].emissive.setHex(0x26cfff);
      }
    }
  }

  public hasEnteredCombatZone(pos: THREE.Vector3): boolean {
    return pos.y < -20 && pos.z < ARENA_CENTER.z + 22.5;
  }

  public setSurfaceGateOpen(open: boolean, instant = false): void {
    this.surfaceGateTargetOpen = open;
    if (instant) {
      this.surfaceGateOpenProgress = open ? 1 : 0;
      this.surfaceGateLeftPivot.rotation.y = this.surfaceGateOpenProgress * (Math.PI * 0.48);
      this.surfaceGateRightPivot.rotation.y = -this.surfaceGateOpenProgress * (Math.PI * 0.48);
    }
  }

  public getSurfacePrompt(pos: THREE.Vector3): ActivePromptInfo | null {
    const d = Math.hypot(pos.x - SURFACE_PORTAL_POS.x, pos.z - (SURFACE_PORTAL_POS.z + 1.65));
    if (d <= 3.85 && Math.abs(pos.y - SURFACE_PORTAL_POS.y) < 2.2) {
      return {
        id: 'boss-arena-enter',
        kind: 'arena_enter',
        labelAr: 'اضغط F · فتح بوابة البرج ودخول عرين الزعيم',
        sublabelAr: 'معركة زعيم من مرحلتين تحت الأرض',
      };
    }
    return null;
  }

  public getArenaPrompt(pos: THREE.Vector3, encounterComplete: boolean): ActivePromptInfo | null {
    const dExit = Math.hypot(pos.x - ARENA_EXIT_PORTAL_POS.x, pos.z - ARENA_EXIT_PORTAL_POS.z);
    if (encounterComplete && dExit <= 4.4) {
      return {
        id: 'boss-arena-exit',
        kind: 'arena_exit',
        labelAr: 'اضغط F · العودة إلى المدينة الخام',
        sublabelAr: 'بوابة الخروج المفتوحة',
      };
    }
    if (!this.gateLocked && pos.z > ARENA_CENTER.z + 25.5) {
      const dVest = Math.hypot(pos.x - ARENA_CENTER.x, pos.z - (ARENA_CENTER.z + 32.5));
      if (dVest <= 3.4) {
        return {
          id: 'boss-arena-exit',
          kind: 'arena_exit',
          labelAr: 'اضغط F · العودة إلى المدينة الخام',
          sublabelAr: 'مخرج الدهليز الجنوبي',
        };
      }
    }
    return null;
  }

  public resolveArenaConstraints(
    pos: THREE.Vector3,
    entityRadius: number,
    isPlayer: boolean,
  ): void {
    // 1. Pillar cylinder collisions
    for (let i = 0; i < ARENA_PILLARS.length; i++) {
      const p = ARENA_PILLARS[i];
      const dx = pos.x - p.x;
      const dz = pos.z - p.z;
      const dist = Math.hypot(dx, dz);
      const minD = p.radius + entityRadius;
      if (dist < minD) {
        if (dist > 1e-4) {
          pos.x = p.x + (dx / dist) * minD;
          pos.z = p.z + (dz / dist) * minD;
        } else {
          pos.x = p.x + minD;
        }
      }
    }

    // 2. If in vestibule (before crossing gate threshold), clamp inside vestibule corridor
    const gateZ = ARENA_CENTER.z + 24.8;
    if (isPlayer && !this.gateLocked && pos.z > gateZ - 0.5) {
      pos.x = THREE.MathUtils.clamp(pos.x, -3.5 + entityRadius, 3.5 - entityRadius);
      pos.z = Math.min(pos.z, ARENA_CENTER.z + 33.8 - entityRadius);
      return;
    }

    // 3. Locked entrance gate prevents exiting south
    if (this.gateLocked) {
      pos.z = Math.min(pos.z, gateZ - 0.7 - entityRadius);
    }

    // 4. Circular arena wall boundary (allow slight indentation into northern exit alcove when close to x=0)
    const inExitAlcove = Math.abs(pos.x) < 2.2 - entityRadius && pos.z < ARENA_CENTER.z - 20;
    if (inExitAlcove) {
      pos.z = Math.max(pos.z, ARENA_CENTER.z - 24.4 + entityRadius);
      return;
    }

    const dx = pos.x - ARENA_CENTER.x;
    const dz = pos.z - ARENA_CENTER.z;
    const dist = Math.hypot(dx, dz);
    const limit = ARENA_RADIUS - 0.8 - entityRadius;
    if (dist > limit && dist > 1e-4) {
      pos.x = ARENA_CENTER.x + (dx / dist) * limit;
      pos.z = ARENA_CENTER.z + (dz / dist) * limit;
    }
  }

  public update(delta: number, elapsed: number, encounterComplete: boolean): void {
    const targetClosed = this.gateLocked ? 1 : 0;
    this.gateClosedProgress = THREE.MathUtils.damp(this.gateClosedProgress, targetClosed, 5.5, delta);
    // Open Y = 6.2, Closed Y = 3.1
    this.entranceGateMesh.position.y = THREE.MathUtils.lerp(6.4, 3.1, this.gateClosedProgress);

    // Animate Boss Gate Tower twin surface doors smoothly
    const targetSurfaceOpen = this.surfaceGateTargetOpen ? 1 : 0;
    this.surfaceGateOpenProgress = THREE.MathUtils.damp(
      this.surfaceGateOpenProgress,
      targetSurfaceOpen,
      4.8,
      delta,
    );
    this.surfaceGateLeftPivot.rotation.y = this.surfaceGateOpenProgress * (Math.PI * 0.48);
    this.surfaceGateRightPivot.rotation.y = -this.surfaceGateOpenProgress * (Math.PI * 0.48);

    // Tower crown ring & skyward energy beam pulse
    this.towerCrownRing.rotation.z += delta * 0.85;
    this.towerBeamCoreMat.opacity = 0.66 + Math.sin(elapsed * 3.1) * 0.14;
    this.towerBeamOuterMat.opacity = 0.21 + Math.sin(elapsed * 2.2 + 0.8) * 0.06;

    this.pulseIntensity = Math.max(0, this.pulseIntensity - delta * 0.65);

    const idlePulse = this.enragedAtmosphere
      ? 1.15 + Math.sin(elapsed * 5.8) * 0.35
      : 0.55 + Math.sin(elapsed * 2.1) * 0.14;
    this.runeRingMat.emissiveIntensity = idlePulse + this.pulseIntensity * 2.4;
    this.arenaPulseLight.intensity = (this.enragedAtmosphere ? 4.8 : 2.0) + this.pulseIntensity * 14.0;
    this.surfacePortalLight.intensity =
      2.6 + this.surfaceGateOpenProgress * 2.4 + Math.sin(elapsed * 2.6) * 0.45;

    for (let i = 0; i < this.flameMats.length; i++) {
      this.flameMats[i].emissiveIntensity =
        (this.enragedAtmosphere ? 2.6 : 1.7) +
        Math.sin(elapsed * (this.enragedAtmosphere ? 8.4 : 5.2) + i * 1.1) * 0.4 +
        this.pulseIntensity * 1.2;
    }

    // Update shaking / cracking / breached wall sections
    for (let i = 0; i < this.wallBreaches.length; i++) {
      const s = this.wallBreaches[i];
      if (s.mode === 'shaking') {
        const amp = 0.08 * s.shakeIntensity;
        for (let b = 0; b < s.blocks.length; b++) {
          const blk = s.blocks[b];
          const phase = elapsed * 46 + b * 1.7 + i * 2.3;
          blk.mesh.position.set(
            blk.restPos.x + Math.sin(phase) * amp,
            blk.restPos.y + Math.cos(phase * 1.2) * (amp * 0.55),
            blk.restPos.z + Math.sin(phase * 0.85) * amp,
          );
          blk.mesh.rotation.z = Math.sin(phase * 0.7) * 0.025;
        }
        s.crackMat.emissiveIntensity = 0.7 + Math.sin(elapsed * 18) * 0.25;
      } else if (s.mode === 'cracking') {
        const amp = 0.14 * s.shakeIntensity;
        for (let b = 0; b < s.blocks.length; b++) {
          const blk = s.blocks[b];
          const phase = elapsed * 58 + b * 2.1 + i * 1.9;
          const pushOut = b % 2 === 0 ? -0.18 : -0.06;
          blk.mesh.position.set(
            blk.restPos.x + Math.sin(phase) * amp + Math.sign(blk.restPos.x) * 0.11,
            blk.restPos.y + Math.cos(phase * 1.1) * (amp * 0.65),
            blk.restPos.z + pushOut + Math.sin(phase * 0.9) * amp,
          );
          blk.mesh.rotation.set(
            Math.sin(phase * 0.6) * 0.04,
            Math.cos(phase * 0.5) * 0.04,
            Math.sin(phase * 0.8) * 0.05,
          );
        }
        s.crackMat.emissiveIntensity = 2.6 + Math.sin(elapsed * 26) * 0.75;
        s.breachLight.intensity = 6.2 + Math.sin(elapsed * 24) * 1.8;
      } else if (s.mode === 'breached') {
        s.breachLight.intensity = Math.max(0, s.breachLight.intensity - delta * 2.8);
        for (let b = 0; b < s.blocks.length; b++) {
          const blk = s.blocks[b];
          if (blk.settled) continue;
          blk.vel.y -= 21 * delta;
          blk.mesh.position.addScaledVector(blk.vel, delta);
          blk.mesh.rotation.x += blk.rotVel.x * delta;
          blk.mesh.rotation.y += blk.rotVel.y * delta;
          blk.mesh.rotation.z += blk.rotVel.z * delta;
          if (blk.mesh.position.y <= 0.42) {
            blk.mesh.position.y = 0.42;
            blk.vel.y = 0;
            blk.vel.x *= Math.max(0, 1 - delta * 7.5);
            blk.vel.z *= Math.max(0, 1 - delta * 7.5);
            blk.rotVel.multiplyScalar(Math.max(0, 1 - delta * 8.5));
            if (Math.hypot(blk.vel.x, blk.vel.z) < 0.14) {
              blk.settled = true;
            }
          }
        }
      }
    }

    // Update overhead ceiling rifts (shaking / cracking / falling cap boulders)
    for (let i = 0; i < this.ceilingRifts.length; i++) {
      const r = this.ceilingRifts[i];
      if (r.mode === 'shaking') {
        const amp = 0.085 * r.shakeIntensity;
        for (let b = 0; b < r.blocks.length; b++) {
          const blk = r.blocks[b];
          const phase = elapsed * 48 + b * 1.9 + i * 2.1;
          blk.mesh.position.set(
            blk.restPos.x + Math.sin(phase) * amp,
            blk.restPos.y + Math.cos(phase * 1.3) * amp * 0.7,
            blk.restPos.z + Math.cos(phase * 0.9) * amp,
          );
        }
        r.crackMat.emissiveIntensity = 0.9 + Math.sin(elapsed * 18) * 0.3;
      } else if (r.mode === 'cracking') {
        const amp = 0.14 * r.shakeIntensity;
        for (let b = 0; b < r.blocks.length; b++) {
          const blk = r.blocks[b];
          const phase = elapsed * 58 + b * 2.2 + i * 1.7;
          blk.mesh.position.set(
            blk.restPos.x + Math.sin(phase) * amp,
            blk.restPos.y - 0.16 + Math.cos(phase * 1.1) * (amp * 0.8),
            blk.restPos.z + Math.cos(phase * 0.85) * amp,
          );
          blk.mesh.rotation.x = Math.sin(phase * 0.65) * 0.06;
          blk.mesh.rotation.z = Math.cos(phase * 0.7) * 0.06;
        }
        r.crackMat.emissiveIntensity = 3.0 + Math.sin(elapsed * 26) * 0.85;
        r.riftLight.intensity = 7.6 + Math.sin(elapsed * 24) * 2.0;
      } else if (r.mode === 'breached') {
        r.riftLight.intensity = Math.max(0, r.riftLight.intensity - delta * 2.2);
        const floorLocalY = -r.ceilingHeight + 0.55;
        for (let b = 0; b < r.blocks.length; b++) {
          const blk = r.blocks[b];
          if (blk.settled) continue;
          blk.vel.y -= 26 * delta;
          blk.mesh.position.addScaledVector(blk.vel, delta);
          blk.mesh.rotation.x += blk.rotVel.x * delta;
          blk.mesh.rotation.y += blk.rotVel.y * delta;
          blk.mesh.rotation.z += blk.rotVel.z * delta;
          if (blk.mesh.position.y <= floorLocalY) {
            blk.mesh.position.y = floorLocalY;
            blk.vel.y = 0;
            blk.vel.x *= Math.max(0, 1 - delta * 8.5);
            blk.vel.z *= Math.max(0, 1 - delta * 8.5);
            blk.rotVel.multiplyScalar(Math.max(0, 1 - delta * 9.0));
            if (Math.hypot(blk.vel.x, blk.vel.z) < 0.18) {
              blk.settled = true;
            }
          }
        }
      }
    }

    // Exit portal glows bright cyan once full encounter completes, dim slate before completion
    const exitMat = this.exitPortalVeil.material as THREE.MeshStandardMaterial;
    if (encounterComplete) {
      exitMat.opacity = 0.55 + Math.sin(elapsed * 3.2) * 0.12;
      exitMat.emissiveIntensity = 1.35 + Math.sin(elapsed * 3.2) * 0.25;
    } else {
      exitMat.opacity = 0.14;
      exitMat.emissiveIntensity = 0.18;
    }

    const surfMat = this.surfacePortalVeil.material as THREE.MeshStandardMaterial;
    surfMat.opacity = 0.46 + Math.sin(elapsed * 2.7) * 0.08;
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
