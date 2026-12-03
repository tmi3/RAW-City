import * as THREE from 'three';
import { WarBossId, WarMonsterType } from '../types/game';

export interface WarArticulatedRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cloak?: THREE.Object3D;
  auraRing?: THREE.Mesh;
  weaponPivot?: THREE.Object3D;
  emissiveParts: THREE.Mesh[];
  leftOrb?: THREE.Mesh;
  rightOrb?: THREE.Mesh;
  dispose?: () => void;
}

/**
 * Shared geometry & material pool so 70–90+ simultaneous monsters run smoothly
 * with minimal draw-call & GPU allocation overhead while preserving faithful 3D silhouettes.
 */
export class WarArmyModelPool {
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];

  // Shared unit primitives scaled per monster class
  private readonly boxGeo: THREE.BoxGeometry;
  private readonly cylGeo: THREE.CylinderGeometry;
  private readonly coneGeo: THREE.ConeGeometry;
  private readonly sphereGeo: THREE.SphereGeometry;
  private readonly octaGeo: THREE.OctahedronGeometry;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly crescentGeo: THREE.TorusGeometry;

  // 1. Fast Monster (Wolf-beast with glowing red veins)
  private readonly wolfFurMat: THREE.MeshStandardMaterial;
  private readonly wolfDarkMat: THREE.MeshStandardMaterial;
  private readonly wolfVeinRedMat: THREE.MeshStandardMaterial;
  private readonly fangMat: THREE.MeshStandardMaterial;

  // 2. Massive Monster (Slate-grey tusked ogre + leather strap + bronze bracers)
  private readonly ogreSkinMat: THREE.MeshStandardMaterial;
  private readonly ogreDarkSkinMat: THREE.MeshStandardMaterial;
  private readonly ogreLeatherMat: THREE.MeshStandardMaterial;
  private readonly ogreBronzeMat: THREE.MeshStandardMaterial;
  private readonly ogreEyeMat: THREE.MeshStandardMaterial;

  // 3. Ranged Monster (Hooded dark-violet void warlock + glowing orbs)
  private readonly warlockRobeMat: THREE.MeshStandardMaterial;
  private readonly warlockArmorMat: THREE.MeshStandardMaterial;
  private readonly warlockVioletGlowMat: THREE.MeshStandardMaterial;
  private readonly warlockOrbCoreMat: THREE.MeshBasicMaterial;

  // 4. Armored Monster (Gothic dark-steel horned knight + crimson trim)
  private readonly knightSteelMat: THREE.MeshStandardMaterial;
  private readonly knightDarkIronMat: THREE.MeshStandardMaterial;
  private readonly knightCrimsonMat: THREE.MeshStandardMaterial;

  // Boss 1: Destruction Boss (Obsidian charred Titan + molten magma cracks + spiked mace)
  private readonly destrObsidianMat: THREE.MeshStandardMaterial;
  private readonly destrIronMat: THREE.MeshStandardMaterial;
  private readonly destrMagmaMat: THREE.MeshStandardMaterial;

  // Boss 2: Hunter Boss (Pale hair + black crimson-filigree armor + dual crimson scythes)
  private readonly hunterArmorMat: THREE.MeshStandardMaterial;
  private readonly hunterPaleHairMat: THREE.MeshStandardMaterial;
  private readonly hunterCrimsonGlowMat: THREE.MeshStandardMaterial;
  private readonly hunterSteelEdgeMat: THREE.MeshStandardMaterial;

  // Boss 3: Darkness Boss (Multi-horned overlord + violet runes + shadow cloak flames)
  private readonly darkOverlordMat: THREE.MeshStandardMaterial;
  private readonly darkCloakMat: THREE.MeshStandardMaterial;
  private readonly darkVioletGlowMat: THREE.MeshStandardMaterial;
  private readonly darkFlameMat: THREE.MeshStandardMaterial;

  // Kingdom Guards (Syrian Royal Citadel Guards)
  private readonly guardArmorMat: THREE.MeshStandardMaterial;
  private readonly guardBrassMat: THREE.MeshStandardMaterial;
  private readonly guardEmeraldMat: THREE.MeshStandardMaterial;
  private readonly guardSteelMat: THREE.MeshStandardMaterial;

  // Shadow Commander (Army Commander Chamber summon)
  private readonly cmdObsidianMat: THREE.MeshStandardMaterial;
  private readonly cmdRuneGlowMat: THREE.MeshStandardMaterial;
  private readonly cmdEyeGlowMat: THREE.MeshStandardMaterial;
  private readonly cmdRingMat: THREE.MeshBasicMaterial;

  constructor() {
    this.boxGeo = this.regGeo(new THREE.BoxGeometry(1, 1, 1));
    this.cylGeo = this.regGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 8));
    this.coneGeo = this.regGeo(new THREE.ConeGeometry(0.5, 1, 7));
    this.sphereGeo = this.regGeo(new THREE.SphereGeometry(0.5, 10, 8));
    this.octaGeo = this.regGeo(new THREE.OctahedronGeometry(0.5, 0));
    this.ringGeo = this.regGeo(new THREE.RingGeometry(0.75, 1.0, 24));
    this.ringGeo.rotateX(-Math.PI / 2);
    this.crescentGeo = this.regGeo(new THREE.TorusGeometry(0.45, 0.065, 6, 14, Math.PI * 1.12));

    // Fast Wolf-Beast Materials
    this.wolfFurMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x3b3d46, roughness: 0.78, metalness: 0.12 }),
    );
    this.wolfDarkMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x1e2028, roughness: 0.72, metalness: 0.2 }),
    );
    this.wolfVeinRedMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xef233c,
        emissive: 0xd90429,
        emissiveIntensity: 2.2,
        roughness: 0.22,
        toneMapped: false,
      }),
    );
    this.fangMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.4, metalness: 0.1 }),
    );

    // Massive Ogre Materials
    this.ogreSkinMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x676b73, roughness: 0.85, metalness: 0.08 }),
    );
    this.ogreDarkSkinMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x454850, roughness: 0.88, metalness: 0.1 }),
    );
    this.ogreLeatherMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x4d3423, roughness: 0.86, metalness: 0.1 }),
    );
    this.ogreBronzeMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x8d6338, roughness: 0.45, metalness: 0.65 }),
    );
    this.ogreEyeMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xf77f00,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      }),
    );

    // Ranged Warlock Materials
    this.warlockRobeMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x26173d, roughness: 0.76, metalness: 0.18 }),
    );
    this.warlockArmorMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x161224, roughness: 0.42, metalness: 0.68 }),
    );
    this.warlockVioletGlowMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xb76eff,
        emissive: 0x9333ea,
        emissiveIntensity: 2.5,
        roughness: 0.18,
        toneMapped: false,
      }),
    );
    this.warlockOrbCoreMat = this.regMat(
      new THREE.MeshBasicMaterial({ color: 0xd8b4fe }),
    );

    // Armored Knight Materials
    this.knightSteelMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x2a2d38, roughness: 0.34, metalness: 0.82 }),
    );
    this.knightDarkIronMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x171920, roughness: 0.42, metalness: 0.75 }),
    );
    this.knightCrimsonMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0xb91c1c,
        emissiveIntensity: 1.95,
        roughness: 0.25,
        toneMapped: false,
      }),
    );

    // Boss 1: Destruction Boss Materials
    this.destrObsidianMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x1c1718, roughness: 0.74, metalness: 0.28 }),
    );
    this.destrIronMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x333036, roughness: 0.42, metalness: 0.78 }),
    );
    this.destrMagmaMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xff7b1a,
        emissive: 0xff4500,
        emissiveIntensity: 2.8,
        roughness: 0.18,
        toneMapped: false,
      }),
    );

    // Boss 2: Hunter Boss Materials
    this.hunterArmorMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x15151b, roughness: 0.35, metalness: 0.8 }),
    );
    this.hunterPaleHairMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xd8dce6, roughness: 0.55, metalness: 0.1 }),
    );
    this.hunterCrimsonGlowMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xff2a44,
        emissive: 0xe11d48,
        emissiveIntensity: 2.35,
        roughness: 0.2,
        toneMapped: false,
      }),
    );
    this.hunterSteelEdgeMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.9 }),
    );

    // Boss 3: Darkness Boss Materials
    this.darkOverlordMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x110e1d, roughness: 0.34, metalness: 0.84 }),
    );
    this.darkCloakMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x1d1332, roughness: 0.72, metalness: 0.22 }),
    );
    this.darkVioletGlowMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0x8b5cf6,
        emissiveIntensity: 2.75,
        roughness: 0.16,
        toneMapped: false,
      }),
    );
    this.darkFlameMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x7c3aed,
        emissiveIntensity: 2.2,
        transparent: true,
        opacity: 0.84,
        roughness: 0.22,
      }),
    );

    // Kingdom Royal Guard Materials
    this.guardArmorMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x2f3b4a, roughness: 0.38, metalness: 0.76 }),
    );
    this.guardBrassMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xd4a34a, roughness: 0.28, metalness: 0.82 }),
    );
    this.guardEmeraldMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.7, metalness: 0.15 }),
    );
    this.guardSteelMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.88 }),
    );

    // Shadow Commander Materials
    this.cmdObsidianMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x0a0d18,
        emissive: 0x1e1b4b,
        emissiveIntensity: 0.42,
        roughness: 0.3,
        metalness: 0.85,
      }),
    );
    this.cmdRuneGlowMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x818cf8,
        emissive: 0x6366f1,
        emissiveIntensity: 2.6,
        roughness: 0.18,
        toneMapped: false,
      }),
    );
    this.cmdEyeGlowMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 3.1,
        roughness: 0.12,
        toneMapped: false,
      }),
    );
    this.cmdRingMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x6366f1,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
    );
  }

  private regGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private regMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private addScaled(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    castShadow = false,
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    if (rx !== 0 || ry !== 0 || rz !== 0) {
      m.rotation.set(rx, ry, rz);
    }
    m.castShadow = castShadow;
    parent.add(m);
    return m;
  }

  public createWarMonsterRig(type: WarMonsterType): WarArticulatedRig {
    switch (type) {
      case 'fast':
        return this.buildFastWolfRig();
      case 'massive':
        return this.buildMassiveOgreRig();
      case 'ranged':
        return this.buildRangedWarlockRig();
      case 'armored':
        return this.buildArmoredKnightRig();
    }
  }

  public createWarBossRig(bossId: WarBossId, shadowMode = false): WarArticulatedRig {
    switch (bossId) {
      case 'war-boss-destruction':
        return this.buildDestructionBossRig(shadowMode);
      case 'war-boss-hunter':
        return this.buildHunterBossRig(shadowMode);
      case 'war-boss-darkness':
        return this.buildDarknessBossRig(shadowMode);
    }
  }

  // ===========================================================================
  // 1. FAST MONSTER ("وحش سريع") — Digitigrade Ash Wolf-Beast + Red Vein Glows
  // ===========================================================================
  private buildFastWolfRig(): WarArticulatedRig {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const torso = new THREE.Group();
    torso.position.set(0, 1.02, 0);
    bodyPivot.add(torso);

    const emissiveParts: THREE.Mesh[] = [];

    // Muscular V-taper wolf chest + waist
    this.addScaled(torso, this.cylGeo, this.wolfFurMat, 0.56, 0.52, 0.44, 0, 0.22, 0.04, 0.14, 0, 0);
    this.addScaled(torso, this.cylGeo, this.wolfDarkMat, 0.36, 0.38, 0.32, 0, -0.14, 0, 0, 0, 0);
    // Glowing crimson vein streaks on chest, abs & spine
    emissiveParts.push(
      this.addScaled(torso, this.boxGeo, this.wolfVeinRedMat, 0.06, 0.44, 0.05, -0.11, 0.2, 0.21, 0, 0, 0.22),
      this.addScaled(torso, this.boxGeo, this.wolfVeinRedMat, 0.06, 0.44, 0.05, 0.11, 0.2, 0.21, 0, 0, -0.22),
      this.addScaled(torso, this.boxGeo, this.wolfVeinRedMat, 0.05, 0.52, 0.05, 0, 0.16, -0.19, 0, 0, 0),
    );
    // Fur ruff around neck/shoulders
    this.addScaled(torso, this.coneGeo, this.wolfDarkMat, 0.48, 0.32, 0.42, 0, 0.48, -0.02, Math.PI, 0, 0);

    // Curved wolf tail
    const tail = this.addScaled(torso, this.coneGeo, this.wolfDarkMat, 0.18, 0.72, 0.18, 0, -0.45, -0.28, -2.55, 0, 0);
    emissiveParts.push(
      this.addScaled(tail, this.boxGeo, this.wolfVeinRedMat, 0.12, 0.55, 0.12, 0, 0.02, 0.22, 0, 0, 0),
    );

    // Wolf Head, Pointed Ears, Snout, Fangs & Red Eyes
    const head = new THREE.Group();
    head.position.set(0, 0.58, 0.1);
    torso.add(head);
    this.addScaled(head, this.sphereGeo, this.wolfFurMat, 0.34, 0.32, 0.38, 0, 0.08, 0);
    this.addScaled(head, this.boxGeo, this.wolfDarkMat, 0.18, 0.15, 0.28, 0, 0.04, 0.21);
    this.addScaled(head, this.boxGeo, this.wolfDarkMat, 0.14, 0.08, 0.24, 0, -0.05, 0.19, 0.14, 0, 0);
    // Pointed ears
    this.addScaled(head, this.coneGeo, this.wolfDarkMat, 0.1, 0.25, 0.1, -0.12, 0.27, -0.02, -0.15, 0, 0.24);
    this.addScaled(head, this.coneGeo, this.wolfDarkMat, 0.1, 0.25, 0.1, 0.12, 0.27, -0.02, -0.15, 0, -0.24);
    // Fangs & glowing red eyes
    this.addScaled(head, this.coneGeo, this.fangMat, 0.04, 0.09, 0.04, -0.05, -0.03, 0.3, Math.PI, 0, 0);
    this.addScaled(head, this.coneGeo, this.fangMat, 0.04, 0.09, 0.04, 0.05, -0.03, 0.3, Math.PI, 0, 0);
    emissiveParts.push(
      this.addScaled(head, this.boxGeo, this.wolfVeinRedMat, 0.065, 0.038, 0.05, -0.08, 0.12, 0.17),
      this.addScaled(head, this.boxGeo, this.wolfVeinRedMat, 0.065, 0.038, 0.05, 0.08, 0.12, 0.17),
    );

    // Clawed Wolf Arms
    const buildWolfArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.36, 0.42, 0.04);
      this.addScaled(arm, this.cylGeo, this.wolfFurMat, 0.16, 0.4, 0.16, 0, -0.18, 0);
      this.addScaled(arm, this.cylGeo, this.wolfDarkMat, 0.13, 0.4, 0.14, 0, -0.52, 0.06, -0.22, 0, 0);
      emissiveParts.push(
        this.addScaled(arm, this.boxGeo, this.wolfVeinRedMat, 0.035, 0.56, 0.035, side * 0.05, -0.34, 0.06),
      );
      // 3 sharp claws
      for (let c = -1; c <= 1; c++) {
        this.addScaled(arm, this.coneGeo, this.fangMat, 0.028, 0.15, 0.028, c * 0.04, -0.76, 0.13, Math.PI * 0.72, 0, 0);
      }
      torso.add(arm);
      return arm;
    };
    const leftArm = buildWolfArm(-1);
    const rightArm = buildWolfArm(1);

    // Digitigrade Wolf Hind Legs
    const buildWolfLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.18, 0.88, 0);
      this.addScaled(leg, this.cylGeo, this.wolfFurMat, 0.2, 0.42, 0.22, 0, -0.2, 0.05, -0.26, 0, 0);
      this.addScaled(leg, this.cylGeo, this.wolfDarkMat, 0.14, 0.42, 0.15, 0, -0.52, -0.08, 0.34, 0, 0);
      this.addScaled(leg, this.boxGeo, this.wolfDarkMat, 0.16, 0.12, 0.28, 0, -0.82, 0.04);
      emissiveParts.push(
        this.addScaled(leg, this.boxGeo, this.wolfVeinRedMat, 0.04, 0.48, 0.04, side * 0.07, -0.32, 0.06),
      );
      bodyPivot.add(leg);
      return leg;
    };
    const leftLeg = buildWolfLeg(-1);
    const rightLeg = buildWolfLeg(1);

    return { root, bodyPivot, torso, head, leftArm, rightArm, leftLeg, rightLeg, emissiveParts };
  }

  // ===========================================================================
  // 2. MASSIVE MONSTER ("وحش ضخم") — Hulking Slate-Grey Spiked Ogre Brute
  // ===========================================================================
  private buildMassiveOgreRig(): WarArticulatedRig {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.scale.setScalar(1.36);
    root.add(bodyPivot);

    const torso = new THREE.Group();
    torso.position.set(0, 1.15, 0);
    bodyPivot.add(torso);

    // Huge muscular slate-grey trunk & broad traps
    this.addScaled(torso, this.cylGeo, this.ogreSkinMat, 0.96, 0.72, 0.62, 0, 0.24, 0);
    this.addScaled(torso, this.cylGeo, this.ogreDarkSkinMat, 0.72, 0.44, 0.52, 0, -0.22, 0);
    // Diagonal brown leather chest strap + brass buckle
    this.addScaled(torso, this.boxGeo, this.ogreLeatherMat, 0.92, 0.12, 0.66, 0, 0.25, 0.02, 0, 0, -0.48);
    this.addScaled(torso, this.boxGeo, this.ogreBronzeMat, 0.18, 0.16, 0.08, 0.12, 0.3, 0.34);
    // Upper-back/shoulder bone & iron spikes (per reference sheet)
    for (const sx of [-0.36, -0.22, 0.22, 0.36]) {
      this.addScaled(torso, this.coneGeo, this.fangMat, 0.085, 0.32, 0.085, sx, 0.66, -0.08, -0.28, 0, -sx * 0.5);
    }
    // Waist belt + ragged loincloth
    this.addScaled(torso, this.boxGeo, this.ogreLeatherMat, 0.78, 0.16, 0.58, 0, -0.34, 0);
    this.addScaled(torso, this.boxGeo, this.ogreLeatherMat, 0.44, 0.42, 0.12, 0, -0.56, 0.26);
    this.addScaled(torso, this.boxGeo, this.ogreLeatherMat, 0.48, 0.42, 0.12, 0, -0.56, -0.26);

    // Tusked Brute Head
    const head = new THREE.Group();
    head.position.set(0, 0.68, 0.12);
    torso.add(head);
    this.addScaled(head, this.sphereGeo, this.ogreSkinMat, 0.42, 0.44, 0.42, 0, 0.14, 0);
    this.addScaled(head, this.boxGeo, this.ogreDarkSkinMat, 0.34, 0.12, 0.28, 0, 0.24, 0.12);
    // Jaw tusks
    this.addScaled(head, this.coneGeo, this.fangMat, 0.055, 0.16, 0.055, -0.1, 0.04, 0.22, -0.25, 0, 0.15);
    this.addScaled(head, this.coneGeo, this.fangMat, 0.055, 0.16, 0.055, 0.1, 0.04, 0.22, -0.25, 0, -0.15);
    const eyeL = this.addScaled(head, this.boxGeo, this.ogreEyeMat, 0.065, 0.04, 0.05, -0.09, 0.18, 0.21);
    const eyeR = this.addScaled(head, this.boxGeo, this.ogreEyeMat, 0.065, 0.04, 0.05, 0.09, 0.18, 0.21);

    // Massive Arms with Bronze Studded Bracers
    const buildOgreArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.58, 0.44, 0);
      this.addScaled(arm, this.sphereGeo, this.ogreSkinMat, 0.34, 0.34, 0.34, 0, -0.04, 0);
      this.addScaled(arm, this.cylGeo, this.ogreSkinMat, 0.24, 0.46, 0.24, 0, -0.34, 0);
      this.addScaled(arm, this.cylGeo, this.ogreBronzeMat, 0.26, 0.38, 0.26, 0, -0.72, 0.04);
      this.addScaled(arm, this.sphereGeo, this.ogreDarkSkinMat, 0.24, 0.24, 0.24, 0, -0.96, 0.06);
      torso.add(arm);
      return arm;
    };
    const leftArm = buildOgreArm(-1);
    const rightArm = buildOgreArm(1);

    // Heavy Pillar Legs
    const buildOgreLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.24, 0.86, 0);
      this.addScaled(leg, this.cylGeo, this.ogreSkinMat, 0.32, 0.48, 0.34, 0, -0.24, 0);
      this.addScaled(leg, this.cylGeo, this.ogreDarkSkinMat, 0.28, 0.44, 0.3, 0, -0.64, 0);
      this.addScaled(leg, this.boxGeo, this.ogreDarkSkinMat, 0.3, 0.14, 0.42, 0, -0.82, 0.08);
      bodyPivot.add(leg);
      return leg;
    };
    const leftLeg = buildOgreLeg(-1);
    const rightLeg = buildOgreLeg(1);

    return {
      root,
      bodyPivot,
      torso,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      emissiveParts: [eyeL, eyeR],
    };
  }

  // ===========================================================================
  // 3. RANGED MONSTER ("وحش بعيد المدى") — Hooded Purple Void Warlock + Orbs
  // ===========================================================================
  private buildRangedWarlockRig(): WarArticulatedRig {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const torso = new THREE.Group();
    torso.position.set(0, 1.06, 0);
    bodyPivot.add(torso);

    const emissiveParts: THREE.Mesh[] = [];

    // Robed chest armor + tattered indigo-violet flowing mantle & front/back tattered hem
    this.addScaled(torso, this.cylGeo, this.warlockArmorMat, 0.44, 0.62, 0.34, 0, 0.18, 0);
    this.addScaled(torso, this.boxGeo, this.warlockRobeMat, 0.56, 0.22, 0.42, 0, 0.44, -0.04);
    emissiveParts.push(
      this.addScaled(torso, this.octaGeo, this.warlockVioletGlowMat, 0.14, 0.2, 0.08, 0, 0.22, 0.19),
    );
    const cloak = new THREE.Group();
    this.addScaled(cloak, this.boxGeo, this.warlockRobeMat, 0.56, 1.1, 0.08, 0, -0.32, -0.2, 0.12, 0, 0);
    this.addScaled(cloak, this.boxGeo, this.warlockRobeMat, 0.46, 0.92, 0.06, 0, -0.44, 0.16, -0.06, 0, 0);
    torso.add(cloak);

    // Deep Hooded Skull-Shadow Head + Bright Glowing Violet Eyes
    const head = new THREE.Group();
    head.position.set(0, 0.6, 0);
    torso.add(head);
    this.addScaled(head, this.coneGeo, this.warlockRobeMat, 0.42, 0.48, 0.46, 0, 0.16, -0.02);
    this.addScaled(head, this.sphereGeo, this.warlockArmorMat, 0.24, 0.26, 0.24, 0, 0.1, 0.06);
    emissiveParts.push(
      this.addScaled(head, this.sphereGeo, this.warlockVioletGlowMat, 0.055, 0.045, 0.05, -0.065, 0.12, 0.17),
      this.addScaled(head, this.sphereGeo, this.warlockVioletGlowMat, 0.055, 0.045, 0.05, 0.065, 0.12, 0.17),
    );

    // Gauntleted Arms with Glowing Purple Magic Spheres in both hands
    let leftOrb: THREE.Mesh | undefined;
    let rightOrb: THREE.Mesh | undefined;
    const buildWarlockArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.33, 0.42, 0);
      this.addScaled(arm, this.boxGeo, this.warlockRobeMat, 0.2, 0.18, 0.24, side * 0.04, 0.02, 0);
      this.addScaled(arm, this.cylGeo, this.warlockArmorMat, 0.14, 0.62, 0.14, 0, -0.3, 0.06);
      const orb = this.addScaled(arm, this.sphereGeo, this.warlockVioletGlowMat, 0.24, 0.24, 0.24, 0, -0.68, 0.18);
      this.addScaled(orb, this.sphereGeo, this.warlockOrbCoreMat, 0.56, 0.56, 0.56, 0, 0, 0);
      emissiveParts.push(orb);
      if (side === -1) leftOrb = orb;
      else rightOrb = orb;
      torso.add(arm);
      return arm;
    };
    const leftArm = buildWarlockArm(-1);
    const rightArm = buildWarlockArm(1);

    const buildWarlockLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.14, 0.86, 0);
      this.addScaled(leg, this.cylGeo, this.warlockArmorMat, 0.16, 0.84, 0.18, 0, -0.42, 0);
      bodyPivot.add(leg);
      return leg;
    };
    const leftLeg = buildWarlockLeg(-1);
    const rightLeg = buildWarlockLeg(1);

    return {
      root,
      bodyPivot,
      torso,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      cloak,
      emissiveParts,
      leftOrb,
      rightOrb,
    };
  }

  // ===========================================================================
  // 4. ARMORED MONSTER ("وحش مدرع") — Gothic Horned Dark-Steel Plate Knight
  // ===========================================================================
  private buildArmoredKnightRig(): WarArticulatedRig {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.scale.setScalar(1.08);
    root.add(bodyPivot);

    const torso = new THREE.Group();
    torso.position.set(0, 1.06, 0);
    bodyPivot.add(torso);

    const emissiveParts: THREE.Mesh[] = [];

    // Segmented dark-steel gothic breastplate + red seam highlights + plated tassets
    this.addScaled(torso, this.cylGeo, this.knightSteelMat, 0.6, 0.66, 0.44, 0, 0.22, 0);
    this.addScaled(torso, this.boxGeo, this.knightDarkIronMat, 0.54, 0.34, 0.46, 0, 0.28, 0.04);
    emissiveParts.push(
      this.addScaled(torso, this.boxGeo, this.knightCrimsonMat, 0.08, 0.38, 0.48, 0, 0.22, 0.02),
      this.addScaled(torso, this.boxGeo, this.knightCrimsonMat, 0.52, 0.04, 0.48, 0, -0.02, 0),
    );
    this.addScaled(torso, this.boxGeo, this.knightDarkIronMat, 0.22, 0.38, 0.36, -0.18, -0.28, 0, 0, 0, -0.14);
    this.addScaled(torso, this.boxGeo, this.knightDarkIronMat, 0.22, 0.38, 0.36, 0.18, -0.28, 0, 0, 0, 0.14);

    // Horned Dark-Steel Greathelm + Crimson Visor Eyes
    const head = new THREE.Group();
    head.position.set(0, 0.64, 0);
    torso.add(head);
    this.addScaled(head, this.boxGeo, this.knightSteelMat, 0.3, 0.36, 0.32, 0, 0.12, 0);
    this.addScaled(head, this.coneGeo, this.knightDarkIronMat, 0.07, 0.34, 0.07, -0.17, 0.34, 0, 0, 0, 0.35);
    this.addScaled(head, this.coneGeo, this.knightDarkIronMat, 0.07, 0.34, 0.07, 0.17, 0.34, 0, 0, 0, -0.35);
    emissiveParts.push(
      this.addScaled(head, this.boxGeo, this.knightCrimsonMat, 0.07, 0.035, 0.05, -0.07, 0.14, 0.16),
      this.addScaled(head, this.boxGeo, this.knightCrimsonMat, 0.07, 0.035, 0.05, 0.07, 0.14, 0.16),
    );

    // Spiked Gothic Pauldrons + Heavy Warblade
    let weaponPivot: THREE.Object3D | undefined;
    const buildKnightArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.4, 0.44, 0);
      this.addScaled(arm, this.boxGeo, this.knightSteelMat, 0.28, 0.24, 0.3, side * 0.06, 0.04, 0, 0, 0, -side * 0.28);
      this.addScaled(arm, this.coneGeo, this.knightCrimsonMat, 0.06, 0.18, 0.06, side * 0.12, 0.22, 0, 0, 0, -side * 0.42);
      this.addScaled(arm, this.cylGeo, this.knightDarkIronMat, 0.18, 0.62, 0.18, 0, -0.32, 0);
      if (side === 1) {
        const wGroup = new THREE.Group();
        wGroup.position.set(0, -0.62, 0.12);
        this.addScaled(wGroup, this.boxGeo, this.knightDarkIronMat, 0.07, 0.07, 1.1, 0, 0, 0.44);
        this.addScaled(wGroup, this.boxGeo, this.knightCrimsonMat, 0.04, 0.16, 0.36, 0, 0, 0.92);
        arm.add(wGroup);
        weaponPivot = wGroup;
      }
      torso.add(arm);
      return arm;
    };
    const leftArm = buildKnightArm(-1);
    const rightArm = buildKnightArm(1);

    const buildKnightLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.18, 0.88, 0);
      this.addScaled(leg, this.boxGeo, this.knightSteelMat, 0.22, 0.86, 0.24, 0, -0.43, 0);
      this.addScaled(leg, this.boxGeo, this.knightDarkIronMat, 0.24, 0.14, 0.34, 0, -0.82, 0.05);
      bodyPivot.add(leg);
      return leg;
    };
    const leftLeg = buildKnightLeg(-1);
    const rightLeg = buildKnightLeg(1);

    return {
      root,
      bodyPivot,
      torso,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      weaponPivot,
      emissiveParts,
    };
  }

  // ===========================================================================
  // BOSS 1: DESTRUCTION BOSS ("زعيم التدمير") — Molten Volcanic Giant + War-Mace
  // ===========================================================================
  private buildDestructionBossRig(shadowMode: boolean): WarArticulatedRig {
    const rockMat = shadowMode ? this.cmdObsidianMat : this.destrObsidianMat;
    const ironMat = shadowMode ? this.darkOverlordMat : this.destrIronMat;
    const glowMat = shadowMode ? this.darkVioletGlowMat : this.destrMagmaMat;

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.scale.setScalar(1.88);
    root.add(bodyPivot);

    const torso = new THREE.Group();
    torso.position.set(0, 1.16, 0);
    bodyPivot.add(torso);

    const emissiveParts: THREE.Mesh[] = [];

    // Charred obsidian chest & abdominal core with blazing magma fissures front & back
    this.addScaled(torso, this.cylGeo, rockMat, 0.86, 0.74, 0.58, 0, 0.24, 0, 0, 0, 0, true);
    this.addScaled(torso, this.cylGeo, rockMat, 0.62, 0.44, 0.46, 0, -0.22, 0, 0, 0, 0, true);
    emissiveParts.push(
      this.addScaled(torso, this.boxGeo, glowMat, 0.09, 0.56, 0.62, -0.14, 0.22, 0, 0, 0, 0.28),
      this.addScaled(torso, this.boxGeo, glowMat, 0.09, 0.56, 0.62, 0.14, 0.22, 0, 0, 0, -0.28),
      this.addScaled(torso, this.boxGeo, glowMat, 0.56, 0.075, 0.54, 0, 0.08, 0),
      this.addScaled(torso, this.boxGeo, glowMat, 0.46, 0.07, 0.48, 0, -0.16, 0),
    );
    // Belt buckle & tattered volcanic kilt
    this.addScaled(torso, this.boxGeo, ironMat, 0.72, 0.16, 0.52, 0, -0.34, 0);
    this.addScaled(torso, this.boxGeo, ironMat, 0.52, 0.48, 0.48, 0, -0.58, 0);

    // Volcanic Horned Skull-Brow Head
    const head = new THREE.Group();
    head.position.set(0, 0.68, 0.05);
    torso.add(head);
    this.addScaled(head, this.sphereGeo, rockMat, 0.36, 0.42, 0.38, 0, 0.12, 0, 0, 0, 0, true);
    this.addScaled(head, this.coneGeo, ironMat, 0.085, 0.42, 0.085, -0.16, 0.4, 0, -0.18, 0, 0.32);
    this.addScaled(head, this.coneGeo, ironMat, 0.085, 0.42, 0.085, 0.16, 0.4, 0, -0.18, 0, -0.32);
    emissiveParts.push(
      this.addScaled(head, this.boxGeo, glowMat, 0.07, 0.04, 0.05, -0.075, 0.16, 0.18),
      this.addScaled(head, this.boxGeo, glowMat, 0.07, 0.04, 0.05, 0.075, 0.16, 0.18),
      this.addScaled(head, this.boxGeo, glowMat, 0.14, 0.12, 0.06, 0, 0.34, 0),
    );

    // Arms + Spiked Pauldrons + Colossal Spiked Molten War-Mace
    let weaponPivot: THREE.Object3D | undefined;
    const buildDestrArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.54, 0.44, 0);
      this.addScaled(arm, this.boxGeo, ironMat, 0.34, 0.28, 0.36, side * 0.05, 0.04, 0, 0, 0, -side * 0.3, true);
      for (const sOff of [-0.08, 0.08]) {
        this.addScaled(arm, this.coneGeo, glowMat, 0.065, 0.24, 0.065, side * 0.12, 0.24, sOff, 0, 0, -side * 0.45);
      }
      this.addScaled(arm, this.cylGeo, rockMat, 0.22, 0.72, 0.22, 0, -0.36, 0, 0, 0, 0, true);
      emissiveParts.push(
        this.addScaled(arm, this.boxGeo, glowMat, 0.05, 0.54, 0.24, 0, -0.34, 0),
      );
      this.addScaled(arm, this.cylGeo, ironMat, 0.25, 0.2, 0.25, 0, -0.64, 0);

      if (side === 1) {
        const mace = new THREE.Group();
        mace.position.set(0, -0.78, 0.14);
        mace.rotation.x = Math.PI * 0.38;
        this.addScaled(mace, this.cylGeo, ironMat, 0.075, 1.35, 0.075, 0, 0.42, 0, 0, 0, 0, true);
        const headBall = this.addScaled(mace, this.sphereGeo, ironMat, 0.42, 0.42, 0.42, 0, 1.12, 0, 0, 0, 0, true);
        emissiveParts.push(
          this.addScaled(mace, this.octaGeo, glowMat, 0.45, 0.45, 0.45, 0, 1.12, 0),
        );
        // Mace spikes
        for (const [dx, dy, dz] of [
          [0, 0.24, 0],
          [0.24, 0, 0],
          [-0.24, 0, 0],
          [0, 0, 0.24],
          [0, 0, -0.24],
        ]) {
          const sp = this.addScaled(headBall, this.coneGeo, ironMat, 0.22, 0.5, 0.22, dx * 2, dy * 2, dz * 2);
          sp.lookAt(dx * 5, dy * 5, dz * 5);
          sp.rotateX(Math.PI * 0.5);
        }
        arm.add(mace);
        weaponPivot = mace;
      }

      torso.add(arm);
      return arm;
    };
    const leftArm = buildDestrArm(-1);
    const rightArm = buildDestrArm(1);

    const buildDestrLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.24, 0.88, 0);
      this.addScaled(leg, this.cylGeo, rockMat, 0.28, 0.84, 0.3, 0, -0.42, 0, 0, 0, 0, true);
      emissiveParts.push(
        this.addScaled(leg, this.boxGeo, glowMat, 0.06, 0.64, 0.32, 0, -0.38, 0),
      );
      this.addScaled(leg, this.boxGeo, ironMat, 0.28, 0.16, 0.38, 0, -0.82, 0.06);
      bodyPivot.add(leg);
      return leg;
    };
    const leftLeg = buildDestrLeg(-1);
    const rightLeg = buildDestrLeg(1);

    const auraRing = this.addScaled(root, this.ringGeo, glowMat, 2.25, 1, 2.25, 0, 0.04, 0);
    return {
      root,
      bodyPivot,
      torso,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      weaponPivot,
      auraRing,
      emissiveParts,
    };
  }

  // ===========================================================================
  // BOSS 2: HUNTER BOSS ("زعيم الصياد") — Pale Hair + Black/Crimson Scythes
  // ===========================================================================
  private buildHunterBossRig(shadowMode: boolean): WarArticulatedRig {
    const armorMat = shadowMode ? this.cmdObsidianMat : this.hunterArmorMat;
    const hairMat = shadowMode ? this.warlockRobeMat : this.hunterPaleHairMat;
    const glowMat = shadowMode ? this.darkVioletGlowMat : this.hunterCrimsonGlowMat;
    const edgeMat = shadowMode ? this.cmdRuneGlowMat : this.hunterSteelEdgeMat;

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.scale.setScalar(1.36);
    root.add(bodyPivot);

    const torso = new THREE.Group();
    torso.position.set(0, 1.08, 0);
    bodyPivot.add(torso);

    const emissiveParts: THREE.Mesh[] = [];

    // Sleek segmented gothic breastplate with crimson blood-filigree V-lines
    this.addScaled(torso, this.cylGeo, armorMat, 0.56, 0.66, 0.4, 0, 0.22, 0, 0, 0, 0, true);
    emissiveParts.push(
      this.addScaled(torso, this.boxGeo, glowMat, 0.06, 0.46, 0.42, -0.1, 0.2, 0, 0, 0, 0.34),
      this.addScaled(torso, this.boxGeo, glowMat, 0.06, 0.46, 0.42, 0.1, 0.2, 0, 0, 0, -0.34),
      this.addScaled(torso, this.boxGeo, glowMat, 0.48, 0.05, 0.42, 0, 0.02, 0),
    );

    // Split long dark gothic coat-tails (front & back)
    const cloak = new THREE.Group();
    this.addScaled(cloak, this.boxGeo, armorMat, 0.42, 0.96, 0.06, -0.18, -0.38, -0.18, 0.16, 0, -0.08);
    this.addScaled(cloak, this.boxGeo, armorMat, 0.42, 0.96, 0.06, 0.18, -0.38, -0.18, 0.16, 0, 0.08);
    this.addScaled(cloak, this.boxGeo, armorMat, 0.24, 0.84, 0.05, -0.18, -0.38, 0.17, -0.08, 0, -0.08);
    this.addScaled(cloak, this.boxGeo, armorMat, 0.24, 0.84, 0.05, 0.18, -0.38, 0.17, -0.08, 0, 0.08);
    torso.add(cloak);

    // Hooded Cowl + Pale White Flowing Hair + Glowing Crimson Eyes
    const head = new THREE.Group();
    head.position.set(0, 0.64, 0);
    torso.add(head);
    this.addScaled(head, this.coneGeo, armorMat, 0.42, 0.46, 0.44, 0, 0.18, -0.02);
    this.addScaled(head, this.sphereGeo, armorMat, 0.26, 0.28, 0.26, 0, 0.1, 0.04);
    // Flowing pale hair framing face & back
    this.addScaled(head, this.boxGeo, hairMat, 0.1, 0.44, 0.12, -0.13, -0.02, 0.06, 0, 0, 0.08);
    this.addScaled(head, this.boxGeo, hairMat, 0.1, 0.44, 0.12, 0.13, -0.02, 0.06, 0, 0, -0.08);
    this.addScaled(head, this.boxGeo, hairMat, 0.3, 0.56, 0.12, 0, -0.1, -0.12, 0.18, 0, 0);
    emissiveParts.push(
      this.addScaled(head, this.boxGeo, glowMat, 0.065, 0.036, 0.05, -0.065, 0.12, 0.16),
      this.addScaled(head, this.boxGeo, glowMat, 0.065, 0.036, 0.05, 0.065, 0.12, 0.16),
    );

    // Dual Curved Crimson Crescent Scythes
    const buildHunterArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.38, 0.44, 0);
      this.addScaled(arm, this.boxGeo, armorMat, 0.26, 0.24, 0.28, side * 0.05, 0.05, 0, 0, 0, -side * 0.35, true);
      this.addScaled(arm, this.coneGeo, glowMat, 0.05, 0.2, 0.05, side * 0.12, 0.2, 0, 0, 0, -side * 0.45);
      this.addScaled(arm, this.cylGeo, armorMat, 0.15, 0.62, 0.15, 0, -0.3, 0);

      // Curved Crescent Scythe Blade
      const scythe = new THREE.Group();
      scythe.position.set(0, -0.62, 0.12);
      this.addScaled(scythe, this.cylGeo, armorMat, 0.05, 0.68, 0.05, 0, 0, 0.18, Math.PI * 0.42, 0, 0);
      this.addScaled(scythe, this.crescentGeo, edgeMat, 0.92, 0.92, 0.42, 0, -0.1, 0.62, Math.PI * 0.5, Math.PI * 0.5, 0);
      emissiveParts.push(
        this.addScaled(scythe, this.crescentGeo, glowMat, 0.98, 0.98, 0.32, 0, -0.1, 0.66, Math.PI * 0.5, Math.PI * 0.5, 0),
      );
      arm.add(scythe);
      torso.add(arm);
      return arm;
    };
    const leftArm = buildHunterArm(-1);
    const rightArm = buildHunterArm(1);

    const buildHunterLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.16, 0.88, 0);
      this.addScaled(leg, this.cylGeo, armorMat, 0.18, 0.86, 0.2, 0, -0.43, 0, 0, 0, 0, true);
      emissiveParts.push(
        this.addScaled(leg, this.boxGeo, glowMat, 0.04, 0.52, 0.21, 0, -0.36, 0),
      );
      bodyPivot.add(leg);
      return leg;
    };
    const leftLeg = buildHunterLeg(-1);
    const rightLeg = buildHunterLeg(1);

    const auraRing = this.addScaled(root, this.ringGeo, glowMat, 1.55, 1, 1.55, 0, 0.04, 0);
    return {
      root,
      bodyPivot,
      torso,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      cloak,
      auraRing,
      emissiveParts,
    };
  }

  // ===========================================================================
  // BOSS 3: DARKNESS BOSS ("زعيم الظلام") — Crowned Overlord + Shadow Sword
  // ===========================================================================
  private buildDarknessBossRig(shadowMode: boolean): WarArticulatedRig {
    const bodyMat = shadowMode ? this.cmdObsidianMat : this.darkOverlordMat;
    const cloakMat = shadowMode ? this.cmdObsidianMat : this.darkCloakMat;
    const glowMat = shadowMode ? this.cmdRuneGlowMat : this.darkVioletGlowMat;
    const flameMat = shadowMode ? this.darkFlameMat : this.darkFlameMat;

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.scale.setScalar(1.68);
    root.add(bodyPivot);

    const torso = new THREE.Group();
    torso.position.set(0, 1.12, 0);
    bodyPivot.add(torso);

    const emissiveParts: THREE.Mesh[] = [];

    // Regal spiked breastplate + violet rune filigree
    this.addScaled(torso, this.cylGeo, bodyMat, 0.64, 0.72, 0.44, 0, 0.22, 0, 0, 0, 0, true);
    emissiveParts.push(
      this.addScaled(torso, this.octaGeo, glowMat, 0.16, 0.22, 0.08, 0, 0.28, 0.23),
      this.addScaled(torso, this.boxGeo, glowMat, 0.06, 0.52, 0.46, -0.14, 0.2, 0, 0, 0, 0.28),
      this.addScaled(torso, this.boxGeo, glowMat, 0.06, 0.52, 0.46, 0.14, 0.2, 0, 0, 0, -0.28),
    );

    // Long flowing shadow cloak wreathed with purple shadow flames around lower hem
    const cloak = new THREE.Group();
    this.addScaled(cloak, this.boxGeo, cloakMat, 0.78, 1.24, 0.08, 0, -0.34, -0.22, 0.15, 0, 0);
    for (let f = -3; f <= 3; f++) {
      emissiveParts.push(
        this.addScaled(
          cloak,
          this.coneGeo,
          flameMat,
          0.16,
          0.52 + (Math.abs(f) % 2) * 0.16,
          0.14,
          f * 0.14,
          -0.88,
          -0.25,
        ),
      );
    }
    torso.add(cloak);

    // Multi-Horned Obsidian Crown Helm + Glowing Violet Eyes
    const head = new THREE.Group();
    head.position.set(0, 0.66, 0);
    torso.add(head);
    this.addScaled(head, this.boxGeo, bodyMat, 0.28, 0.34, 0.3, 0, 0.12, 0, 0, 0, 0, true);
    // Crown horns (center + outer twin horns)
    this.addScaled(head, this.coneGeo, bodyMat, 0.06, 0.34, 0.06, 0, 0.4, 0.04);
    this.addScaled(head, this.coneGeo, glowMat, 0.075, 0.44, 0.075, -0.16, 0.42, 0, 0, 0, 0.26);
    this.addScaled(head, this.coneGeo, glowMat, 0.075, 0.44, 0.075, 0.16, 0.42, 0, 0, 0, -0.26);
    emissiveParts.push(
      this.addScaled(head, this.boxGeo, glowMat, 0.068, 0.036, 0.05, -0.068, 0.14, 0.155),
      this.addScaled(head, this.boxGeo, glowMat, 0.068, 0.036, 0.05, 0.068, 0.14, 0.155),
    );

    // Tall Jagged Gothic Pauldrons + Glowing Violet Sovereign Greatsword
    let weaponPivot: THREE.Object3D | undefined;
    const buildDarkArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.44, 0.46, 0);
      this.addScaled(arm, this.boxGeo, bodyMat, 0.32, 0.26, 0.32, side * 0.08, 0.06, 0, 0, 0, -side * 0.38, true);
      this.addScaled(arm, this.coneGeo, glowMat, 0.08, 0.34, 0.08, side * 0.16, 0.3, 0, 0, 0, -side * 0.45);
      this.addScaled(arm, this.cylGeo, bodyMat, 0.16, 0.64, 0.16, 0, -0.32, 0);
      if (side === 1) {
        const sword = new THREE.Group();
        sword.position.set(0, -0.64, 0.14);
        sword.rotation.x = Math.PI * 0.4;
        this.addScaled(sword, this.boxGeo, bodyMat, 0.06, 0.26, 0.06, 0, -0.08, 0);
        this.addScaled(sword, this.boxGeo, bodyMat, 0.32, 0.07, 0.09, 0, 0.08, 0);
        this.addScaled(sword, this.boxGeo, bodyMat, 0.1, 1.38, 0.045, 0, 0.78, 0, 0, 0, 0, true);
        emissiveParts.push(
          this.addScaled(sword, this.boxGeo, glowMat, 0.045, 1.32, 0.065, 0, 0.78, 0),
        );
        arm.add(sword);
        weaponPivot = sword;
      }
      torso.add(arm);
      return arm;
    };
    const leftArm = buildDarkArm(-1);
    const rightArm = buildDarkArm(1);

    const buildDarkLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.18, 0.88, 0);
      this.addScaled(leg, this.cylGeo, bodyMat, 0.2, 0.86, 0.22, 0, -0.43, 0, 0, 0, 0, true);
      emissiveParts.push(
        this.addScaled(leg, this.coneGeo, flameMat, 0.22, 0.4, 0.22, 0, -0.68, 0),
      );
      bodyPivot.add(leg);
      return leg;
    };
    const leftLeg = buildDarkLeg(-1);
    const rightLeg = buildDarkLeg(1);

    const auraRing = this.addScaled(root, this.ringGeo, glowMat, 2.0, 1, 2.0, 0, 0.04, 0);
    return {
      root,
      bodyPivot,
      torso,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      cloak,
      weaponPivot,
      auraRing,
      emissiveParts,
    };
  }

  // ===========================================================================
  // KINGDOM GUARDS ("حراس المملكة") — Royal Citadel Guards w/ Shield & Spear
  // ===========================================================================
  public createRoyalGuardRig(): WarArticulatedRig {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const torso = new THREE.Group();
    torso.position.set(0, 1.0, 0);
    bodyPivot.add(torso);

    this.addScaled(torso, this.cylGeo, this.guardArmorMat, 0.48, 0.62, 0.34, 0, 0.18, 0, 0, 0, 0, true);
    this.addScaled(torso, this.boxGeo, this.guardEmeraldMat, 0.44, 0.32, 0.37, 0, 0.16, 0.01);
    this.addScaled(torso, this.boxGeo, this.guardBrassMat, 0.5, 0.09, 0.38, 0, -0.1, 0);

    const head = new THREE.Group();
    head.position.set(0, 0.58, 0);
    torso.add(head);
    this.addScaled(head, this.boxGeo, this.guardArmorMat, 0.26, 0.3, 0.28, 0, 0.1, 0, 0, 0, 0, true);
    this.addScaled(head, this.coneGeo, this.guardBrassMat, 0.12, 0.22, 0.12, 0, 0.32, 0);
    this.addScaled(head, this.boxGeo, this.guardEmeraldMat, 0.06, 0.14, 0.22, 0, 0.36, -0.05);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.34, 0.4, 0);
    this.addScaled(leftArm, this.boxGeo, this.guardBrassMat, 0.2, 0.16, 0.2, -0.04, 0.02, 0);
    this.addScaled(leftArm, this.cylGeo, this.guardArmorMat, 0.14, 0.54, 0.14, 0, -0.26, 0);
    // Royal Citadel Kite Shield
    this.addScaled(leftArm, this.boxGeo, this.guardBrassMat, 0.06, 0.72, 0.5, -0.12, -0.34, 0.1);
    this.addScaled(leftArm, this.boxGeo, this.guardEmeraldMat, 0.07, 0.56, 0.36, -0.13, -0.34, 0.1);
    torso.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.34, 0.4, 0);
    this.addScaled(rightArm, this.boxGeo, this.guardBrassMat, 0.2, 0.16, 0.2, 0.04, 0.02, 0);
    this.addScaled(rightArm, this.cylGeo, this.guardArmorMat, 0.14, 0.54, 0.14, 0, -0.26, 0);
    // Halberd / Spear
    const spear = new THREE.Group();
    spear.position.set(0, -0.52, 0.12);
    spear.rotation.x = Math.PI * 0.44;
    this.addScaled(spear, this.cylGeo, this.ogreLeatherMat, 0.045, 1.55, 0.045, 0, 0.45, 0);
    this.addScaled(spear, this.coneGeo, this.guardSteelMat, 0.12, 0.36, 0.06, 0, 1.32, 0);
    rightArm.add(spear);
    torso.add(rightArm);

    const buildGuardLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.15, 0.82, 0);
      this.addScaled(leg, this.cylGeo, this.guardArmorMat, 0.16, 0.78, 0.18, 0, -0.39, 0);
      bodyPivot.add(leg);
      return leg;
    };

    return {
      root,
      bodyPivot,
      torso,
      head,
      leftArm,
      rightArm,
      leftLeg: buildGuardLeg(-1),
      rightLeg: buildGuardLeg(1),
      weaponPivot: spear,
      emissiveParts: [],
    };
  }

  // ===========================================================================
  // SHADOW COMMANDER ("قائد الجيش") — Towering Obsidian Sovereign Knight
  // ===========================================================================
  public createShadowCommanderRig(): WarArticulatedRig {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.scale.setScalar(1.52);
    root.add(bodyPivot);

    const torso = new THREE.Group();
    torso.position.set(0, 1.1, 0);
    bodyPivot.add(torso);

    const emissiveParts: THREE.Mesh[] = [];

    this.addScaled(torso, this.cylGeo, this.cmdObsidianMat, 0.62, 0.7, 0.42, 0, 0.22, 0, 0, 0, 0, true);
    emissiveParts.push(
      this.addScaled(torso, this.octaGeo, this.cmdRuneGlowMat, 0.15, 0.22, 0.08, 0, 0.28, 0.22),
      this.addScaled(torso, this.boxGeo, this.cmdRuneGlowMat, 0.06, 0.48, 0.44, -0.14, 0.2, 0, 0, 0, 0.28),
      this.addScaled(torso, this.boxGeo, this.cmdRuneGlowMat, 0.06, 0.48, 0.44, 0.14, 0.2, 0, 0, 0, -0.28),
    );

    const cloak = new THREE.Group();
    this.addScaled(cloak, this.boxGeo, this.cmdObsidianMat, 0.74, 1.18, 0.08, 0, -0.34, -0.2, 0.16, 0, 0);
    emissiveParts.push(
      this.addScaled(cloak, this.boxGeo, this.cmdRuneGlowMat, 0.74, 0.08, 0.09, 0, -0.9, -0.28, 0.16, 0, 0),
    );
    torso.add(cloak);

    const head = new THREE.Group();
    head.position.set(0, 0.64, 0);
    torso.add(head);
    this.addScaled(head, this.boxGeo, this.cmdObsidianMat, 0.28, 0.34, 0.3, 0, 0.12, 0, 0, 0, 0, true);
    this.addScaled(head, this.coneGeo, this.cmdRuneGlowMat, 0.065, 0.4, 0.065, -0.15, 0.4, 0, -0.15, 0, 0.32);
    this.addScaled(head, this.coneGeo, this.cmdRuneGlowMat, 0.065, 0.4, 0.065, 0.15, 0.4, 0, -0.15, 0, -0.32);
    emissiveParts.push(
      this.addScaled(head, this.boxGeo, this.cmdEyeGlowMat, 0.19, 0.042, 0.05, 0, 0.14, 0.155),
    );

    let weaponPivot: THREE.Object3D | undefined;
    const buildCmdArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.42, 0.44, 0);
      this.addScaled(arm, this.boxGeo, this.cmdObsidianMat, 0.3, 0.24, 0.3, side * 0.07, 0.06, 0, 0, 0, -side * 0.36, true);
      this.addScaled(arm, this.coneGeo, this.cmdRuneGlowMat, 0.06, 0.24, 0.06, side * 0.15, 0.25, 0, 0, 0, -side * 0.45);
      this.addScaled(arm, this.cylGeo, this.cmdObsidianMat, 0.16, 0.62, 0.16, 0, -0.3, 0);
      if (side === 1) {
        const sword = new THREE.Group();
        sword.position.set(0, -0.62, 0.12);
        sword.rotation.x = Math.PI * 0.4;
        this.addScaled(sword, this.boxGeo, this.cmdObsidianMat, 0.06, 0.24, 0.06, 0, -0.06, 0);
        this.addScaled(sword, this.boxGeo, this.cmdRuneGlowMat, 0.32, 0.07, 0.08, 0, 0.08, 0);
        this.addScaled(sword, this.boxGeo, this.cmdObsidianMat, 0.1, 1.32, 0.045, 0, 0.74, 0, 0, 0, 0, true);
        emissiveParts.push(
          this.addScaled(sword, this.boxGeo, this.cmdEyeGlowMat, 0.045, 1.24, 0.065, 0, 0.74, 0),
        );
        arm.add(sword);
        weaponPivot = sword;
      }
      torso.add(arm);
      return arm;
    };

    const buildCmdLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.18, 0.88, 0);
      this.addScaled(leg, this.cylGeo, this.cmdObsidianMat, 0.2, 0.84, 0.22, 0, -0.42, 0, 0, 0, 0, true);
      bodyPivot.add(leg);
      return leg;
    };

    const auraRing = this.addScaled(root, this.ringGeo, this.cmdRingMat, 1.85, 1, 1.85, 0, 0.04, 0);
    return {
      root,
      bodyPivot,
      torso,
      head,
      leftArm: buildCmdArm(-1),
      rightArm: buildCmdArm(1),
      leftLeg: buildCmdLeg(-1),
      rightLeg: buildCmdLeg(1),
      cloak,
      weaponPivot,
      auraRing,
      emissiveParts,
    };
  }

  public animateRig(
    rig: WarArticulatedRig,
    moveSpeed: number,
    swingProgress: number, // 0 when not swinging, 0..1 during swing
    elapsed: number,
    phaseOffset: number,
    dt: number,
  ): void {
    const strideFreq = moveSpeed > 4.2 ? 9.6 : moveSpeed > 0.3 ? 6.6 : 0;
    if (strideFreq > 0) {
      const p = elapsed * strideFreq + phaseOffset;
      const s = Math.sin(p) * Math.min(0.7, 0.36 + moveSpeed * 0.05);
      rig.leftLeg.rotation.x = s;
      rig.rightLeg.rotation.x = -s;
      rig.leftArm.rotation.x = -s * 0.72;
      if (swingProgress <= 0) {
        rig.rightArm.rotation.x = s * 0.72;
      }
      rig.torso.rotation.x = 0.08 + Math.min(0.14, moveSpeed * 0.02);
      rig.bodyPivot.position.y = Math.abs(Math.cos(p)) * 0.06;
    } else {
      const breath = Math.sin(elapsed * 2.4 + phaseOffset);
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.08 + breath * 0.04, 8, dt);
      if (swingProgress <= 0) {
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.14 - breath * 0.04, 8, dt);
      }
      rig.torso.rotation.x = breath * 0.03;
      rig.bodyPivot.position.y = breath * 0.03;
    }

    if (swingProgress > 0) {
      if (swingProgress < 0.36) {
        const up = swingProgress / 0.36;
        rig.rightArm.rotation.x = THREE.MathUtils.lerp(-0.2, -2.05, up);
        rig.leftArm.rotation.x = THREE.MathUtils.lerp(-0.2, -1.15, up);
        rig.torso.rotation.y = THREE.MathUtils.lerp(0, -0.38, up);
      } else {
        const dn = (swingProgress - 0.36) / 0.64;
        rig.rightArm.rotation.x = THREE.MathUtils.lerp(-2.05, 0.78, dn);
        rig.leftArm.rotation.x = THREE.MathUtils.lerp(-1.15, 0.25, dn);
        rig.torso.rotation.y = THREE.MathUtils.lerp(-0.38, 0.45, dn);
      }
    } else {
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 10, dt);
    }

    if (rig.cloak) {
      rig.cloak.rotation.x = moveSpeed > 0.4 ? 0.22 + Math.sin(elapsed * 9 + phaseOffset) * 0.08 : 0.08;
    }
    if (rig.auraRing) {
      rig.auraRing.rotation.z += dt * 1.45;
    }
    if (rig.leftOrb && rig.rightOrb) {
      const pulse = 0.22 + Math.sin(elapsed * 6.5 + phaseOffset) * 0.045;
      rig.leftOrb.scale.setScalar(pulse);
      rig.rightOrb.scale.setScalar(pulse);
    }
  }

  public dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}
