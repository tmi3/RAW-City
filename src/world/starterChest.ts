import * as THREE from 'three';
import {
  CITADEL_SABRE_ID,
  createBasicHoodieDisplayModel,
  createBasicSwordModel,
  createHoodieDisplayModel,
  createSwordModelById,
  EquipmentMaterialSet,
  GUARDIAN_HUNTER_HOODIE_ID,
  GUARDIAN_SLAYER_SWORD_ID,
} from './items';
import { MaterialLibrary } from './materials';
import { CollisionWorld } from './physics';

/**
 * Placed directly beside the upgraded Central City Gate (Bab Al-Salam at x=0, z=-10),
 * clearly visible from Sahat Al-Yasmin while leaving roadways completely unobstructed.
 */
export const PRE_BOSS_CHEST_POS = new THREE.Vector3(-8.6, 0.12, -5.8);

export class StarterChestObject {
  public readonly root = new THREE.Group();
  public readonly position = new THREE.Vector3(-2.8, 0.1, 15.2);
  private readonly lidPivot = new THREE.Group();
  private readonly displayGroup = new THREE.Group();
  private readonly hoodieDisplay: THREE.Group;
  private readonly swordDisplay: THREE.Group;
  private readonly innerGlow: THREE.PointLight;
  private readonly geometries: THREE.BufferGeometry[] = [];

  private opened = false;
  private claimed = false;
  private lidAngle = 0;
  private revealProgress = 0;

  constructor(
    worldMaterials: MaterialLibrary,
    equipMaterials: EquipmentMaterialSet,
    physics: CollisionWorld,
  ) {
    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };

    this.root.position.copy(this.position);
    this.root.rotation.y = 0.48;

    const w = 1.28;
    const h = 0.62;
    const d = 0.78;

    const plinth = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w + 0.18, 0.08, d + 0.18)),
      worldMaterials.limestoneTrim,
    );
    plinth.position.y = 0.04;
    plinth.receiveShadow = true;
    this.root.add(plinth);

    const body = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w, h, d)),
      worldMaterials.woodDark,
    );
    body.position.y = 0.08 + h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    this.root.add(body);

    const cavity = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w - 0.12, 0.04, d - 0.12)),
      worldMaterials.basaltDark,
    );
    cavity.position.y = 0.08 + h - 0.01;
    this.root.add(cavity);

    const bandGeo = regGeo(new THREE.BoxGeometry(0.065, h + 0.02, d + 0.03));
    for (const bx of [-0.48, 0.48]) {
      const band = new THREE.Mesh(bandGeo, worldMaterials.wroughtIron);
      band.position.set(bx, 0.08 + h * 0.5, 0);
      band.castShadow = true;
      this.root.add(band);
    }

    const trimGeo = regGeo(new THREE.BoxGeometry(w + 0.04, 0.055, d + 0.04));
    const topTrim = new THREE.Mesh(trimGeo, worldMaterials.wroughtIron);
    topTrim.position.y = 0.08 + h - 0.02;
    this.root.add(topTrim);

    const lockPlate = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.18, 0.2, 0.04)),
      worldMaterials.brass,
    );
    lockPlate.position.set(0, 0.08 + h - 0.06, d * 0.5 + 0.015);
    this.root.add(lockPlate);

    const latch = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.08, 0.12, 0.05)),
      worldMaterials.brass,
    );
    latch.position.set(0, 0.08 + h + 0.02, d * 0.5 + 0.025);
    this.root.add(latch);

    this.lidPivot.position.set(0, 0.08 + h, -d * 0.5);
    this.root.add(this.lidPivot);

    const lidBase = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w + 0.04, 0.14, d + 0.04)),
      worldMaterials.woodDark,
    );
    lidBase.position.set(0, 0.07, d * 0.5);
    lidBase.castShadow = true;
    this.lidPivot.add(lidBase);

    const lidArch = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(d * 0.48, d * 0.48, w + 0.02, 14, 1, false, 0, Math.PI)),
      worldMaterials.woodDark,
    );
    lidArch.rotation.z = Math.PI / 2;
    lidArch.rotation.y = Math.PI / 2;
    lidArch.scale.set(1, 0.45, 1);
    lidArch.position.set(0, 0.14, d * 0.5);
    lidArch.castShadow = true;
    this.lidPivot.add(lidArch);

    const lidStrapGeo = regGeo(new THREE.BoxGeometry(0.065, 0.18, d + 0.06));
    for (const bx of [-0.48, 0.48]) {
      const strap = new THREE.Mesh(lidStrapGeo, worldMaterials.wroughtIron);
      strap.position.set(bx, 0.11, d * 0.5);
      this.lidPivot.add(strap);
    }

    this.innerGlow = new THREE.PointLight(0xffcb78, 0, 5.5, 1.8);
    this.innerGlow.position.set(0, 0.95, 0);
    this.root.add(this.innerGlow);

    this.displayGroup.position.set(0, 0.72, 0);
    this.displayGroup.visible = false;
    this.root.add(this.displayGroup);

    this.hoodieDisplay = createBasicHoodieDisplayModel(equipMaterials, this.geometries);
    this.hoodieDisplay.position.set(-0.36, 0.05, 0);
    this.hoodieDisplay.scale.setScalar(0.95);
    this.displayGroup.add(this.hoodieDisplay);

    this.swordDisplay = createBasicSwordModel(equipMaterials, this.geometries);
    this.swordDisplay.position.set(0.38, 0.24, 0);
    this.swordDisplay.rotation.z = -0.32;
    this.swordDisplay.scale.setScalar(0.92);
    this.displayGroup.add(this.swordDisplay);

    physics.addCenteredBox(this.position.x, 0.55, this.position.z, 1.5, 1.1, 1.1, 'solid', 'wood');
  }

  public setState(opened: boolean, claimed: boolean): void {
    this.opened = opened;
    this.claimed = claimed;
    this.lidAngle = opened ? -1.88 : 0;
    this.lidPivot.rotation.x = this.lidAngle;

    if (opened && !claimed) {
      this.revealProgress = 1;
      this.displayGroup.visible = true;
      this.innerGlow.intensity = 2.2;
    } else {
      this.revealProgress = 0;
      this.displayGroup.visible = false;
      this.innerGlow.intensity = 0;
    }
  }

  public open(): void {
    if (this.opened) return;
    this.opened = true;
    this.displayGroup.visible = true;
  }

  public claim(): void {
    this.opened = true;
    this.claimed = true;
    this.displayGroup.visible = false;
    this.innerGlow.intensity = 0;
  }

  public isOpened(): boolean {
    return this.opened;
  }

  public isClaimed(): boolean {
    return this.claimed;
  }

  public isAwaitingClaim(): boolean {
    return this.opened && !this.claimed;
  }

  public isNear(pos: THREE.Vector3): boolean {
    const dx = pos.x - this.position.x;
    const dz = pos.z - this.position.z;
    return dx * dx + dz * dz <= 3.3 * 3.3;
  }

  public update(delta: number, elapsed: number): void {
    const targetLid = this.opened ? -1.88 : 0;
    this.lidAngle = THREE.MathUtils.damp(this.lidAngle, targetLid, 7.5, delta);
    this.lidPivot.rotation.x = this.lidAngle;

    if (this.opened && !this.claimed) {
      this.revealProgress = THREE.MathUtils.damp(this.revealProgress, 1, 5.5, delta);
      this.displayGroup.visible = true;
      this.displayGroup.position.y = 0.55 + this.revealProgress * 0.42 + Math.sin(elapsed * 2.2) * 0.04;
      this.displayGroup.scale.setScalar(0.35 + this.revealProgress * 0.65);

      this.hoodieDisplay.rotation.y = elapsed * 0.9;
      this.swordDisplay.rotation.y = -elapsed * 1.1;
      this.innerGlow.intensity = 2.2 * this.revealProgress;
    } else {
      this.innerGlow.intensity = THREE.MathUtils.damp(this.innerGlow.intensity, 0, 8, delta);
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
  }
}

/**
 * Syrian Brass & Walnut Combat Supply Chest placed beside the Training Area
 * containing Rare/Epic swords, Aleppo Hoodie, Materials, and Jasmine Healing Tonics.
 */
export class ArsenalChestObject {
  public readonly root = new THREE.Group();
  public readonly position = new THREE.Vector3(8.5, 0.1, 16.5);
  private readonly lidPivot = new THREE.Group();
  private readonly displaySword: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private claimed = false;
  private lidAngle = 0;

  constructor(
    worldMaterials: MaterialLibrary,
    equipMaterials: EquipmentMaterialSet,
    physics: CollisionWorld,
  ) {
    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };

    this.root.position.copy(this.position);
    this.root.rotation.y = -0.65;

    const w = 1.36;
    const h = 0.66;
    const d = 0.82;

    const plinth = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w + 0.16, 0.08, d + 0.16)),
      worldMaterials.ablaq,
    );
    plinth.position.y = 0.04;
    this.root.add(plinth);

    const body = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w, h, d)),
      worldMaterials.woodDark,
    );
    body.position.y = 0.08 + h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    this.root.add(body);

    const bandGeo = regGeo(new THREE.BoxGeometry(0.08, h + 0.02, d + 0.04));
    for (const bx of [-0.46, 0.46]) {
      const band = new THREE.Mesh(bandGeo, worldMaterials.brass);
      band.position.set(bx, 0.08 + h * 0.5, 0);
      this.root.add(band);
    }

    this.lidPivot.position.set(0, 0.08 + h, -d * 0.5);
    this.root.add(this.lidPivot);

    const lid = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w + 0.04, 0.16, d + 0.04)),
      worldMaterials.woodDark,
    );
    lid.position.set(0, 0.08, d * 0.5);
    lid.castShadow = true;
    this.lidPivot.add(lid);

    // Mounted showcase sword on top while unopened
    this.displaySword = createSwordModelById(CITADEL_SABRE_ID, equipMaterials, this.geometries);
    this.displaySword.position.set(0, 0.92, 0);
    this.displaySword.rotation.z = Math.PI * 0.38;
    this.displaySword.scale.setScalar(0.82);
    this.root.add(this.displaySword);

    physics.addCenteredBox(this.position.x, 0.55, this.position.z, 1.55, 1.1, 1.1, 'solid', 'wood');
  }

  public setClaimed(claimed: boolean): void {
    this.claimed = claimed;
    this.lidAngle = claimed ? -1.85 : 0;
    this.lidPivot.rotation.x = this.lidAngle;
    this.displaySword.visible = !claimed;
  }

  public isClaimed(): boolean {
    return this.claimed;
  }

  public isNear(pos: THREE.Vector3): boolean {
    const dx = pos.x - this.position.x;
    const dz = pos.z - this.position.z;
    return dx * dx + dz * dz <= 3.3 * 3.3;
  }

  public update(delta: number, elapsed: number): void {
    const target = this.claimed ? -1.85 : 0;
    this.lidAngle = THREE.MathUtils.damp(this.lidAngle, target, 7.5, delta);
    this.lidPivot.rotation.x = this.lidAngle;
    if (!this.claimed) {
      this.displaySword.position.y = 1.08 + Math.sin(elapsed * 2.4) * 0.05;
      this.displaySword.rotation.y = elapsed * 0.8;
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
  }
}

/**
 * Immortal Stationary 3D Training Dummy fixed in the Sahat Al-Yasmin testing area.
 * Never moves, never attacks, never dies or disappears; supports unlimited combat testing.
 */
export class TrainingDummyObject {
  public readonly root = new THREE.Group();
  public readonly position = new THREE.Vector3(5.6, 0.1, 18.2);
  private readonly postPivot = new THREE.Group();
  private readonly torsoMaterial: THREE.MeshStandardMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private hitWobble = 0;
  private hitTime = 0;
  private flashTimer = 0;

  constructor(materials: MaterialLibrary, physics: CollisionWorld) {
    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };

    this.root.position.copy(this.position);

    // Heavy stone base pedestal
    const base = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.52, 0.58, 0.22, 12)),
      materials.limestoneTrim,
    );
    base.position.y = 0.11;
    base.receiveShadow = true;
    base.castShadow = true;
    this.root.add(base);

    this.postPivot.position.y = 0.2;
    this.root.add(this.postPivot);

    // Main central cedar post
    const trunk = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.11, 0.14, 1.55, 12)),
      materials.woodDark,
    );
    trunk.position.y = 0.77;
    trunk.castShadow = true;
    this.postPivot.add(trunk);

    // Padded straw/canvas torso armor with hit-flash material
    this.torsoMaterial = new THREE.MeshStandardMaterial({
      color: 0xb7905a,
      roughness: 0.85,
      metalness: 0.05,
    });
    const torso = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.68, 14)),
      this.torsoMaterial,
    );
    torso.scale.set(1.15, 1, 0.78);
    torso.position.y = 1.12;
    torso.castShadow = true;
    this.postPivot.add(torso);

    // Iron harness bands
    const bandGeo = regGeo(new THREE.TorusGeometry(0.23, 0.018, 6, 16));
    bandGeo.rotateX(Math.PI / 2);
    bandGeo.scale(1.15, 0.78, 1);
    for (const by of [0.92, 1.28]) {
      const band = new THREE.Mesh(bandGeo, materials.wroughtIron);
      band.position.y = by;
      this.postPivot.add(band);
    }

    // Wooden training arms crossbar + padded cuffs
    const cross = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.052, 0.052, 1.05, 8)),
      materials.woodDark,
    );
    cross.rotation.z = Math.PI / 2;
    cross.position.y = 1.32;
    cross.castShadow = true;
    this.postPivot.add(cross);

    // Head & forged steel training helm
    const head = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.15, 14, 12)),
      materials.plasterWarm,
    );
    head.position.y = 1.63;
    head.castShadow = true;
    this.postPivot.add(head);

    const helm = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      materials.wroughtIron,
    );
    helm.position.y = 1.66;
    helm.castShadow = true;
    this.postPivot.add(helm);

    physics.addCenteredBox(this.position.x, 0.95, this.position.z, 1.05, 1.9, 1.05, 'solid', 'wood');
  }

  public triggerHit(strong = false): void {
    this.hitWobble = strong ? 1.45 : 1.0;
    this.hitTime = 0;
    this.flashTimer = 0.14;
    this.torsoMaterial.emissive.setHex(0xff9933);
    this.torsoMaterial.emissiveIntensity = strong ? 0.85 : 0.55;
  }

  public isNear(pos: THREE.Vector3): boolean {
    const dx = pos.x - this.position.x;
    const dz = pos.z - this.position.z;
    return dx * dx + dz * dz <= 4.2 * 4.2;
  }

  public update(delta: number): void {
    if (this.flashTimer > 0) {
      this.flashTimer -= delta;
      if (this.flashTimer <= 0) {
        this.torsoMaterial.emissiveIntensity = 0;
      }
    }

    if (this.hitWobble > 0.005) {
      this.hitTime += delta * 28;
      this.hitWobble = THREE.MathUtils.damp(this.hitWobble, 0, 6.5, delta);
      this.postPivot.rotation.z = Math.sin(this.hitTime) * 0.16 * this.hitWobble;
      this.postPivot.rotation.x = Math.cos(this.hitTime * 0.7) * 0.1 * this.hitWobble;
    } else {
      this.postPivot.rotation.z = 0;
      this.postPivot.rotation.x = 0;
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.torsoMaterial.dispose();
  }
}

/**
 * Pre-Boss Preparation Gift Chest placed OUTSIDE the First Guardian entrance gate.
 * Holds Guardian Slayer Sword and Guardian Hunter Hoodie (single-claim).
 */
export class PreBossGiftChestObject {
  public readonly root = new THREE.Group();
  public readonly position = PRE_BOSS_CHEST_POS.clone();
  private readonly lidPivot = new THREE.Group();
  private readonly displayGroup = new THREE.Group();
  private readonly hoodieDisplay: THREE.Group;
  private readonly swordDisplay: THREE.Group;
  private readonly innerGlow: THREE.PointLight;
  private readonly beaconOrb: THREE.Mesh;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private opened = false;
  private claimed = false;
  private lidAngle = 0;
  private revealProgress = 0;

  constructor(
    worldMaterials: MaterialLibrary,
    equipMaterials: EquipmentMaterialSet,
    physics: CollisionWorld,
  ) {
    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const regMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const blackLacquerMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x151821,
        roughness: 0.42,
        metalness: 0.35,
      }),
    );

    this.root.position.copy(this.position);
    this.root.rotation.y = 0.28;

    const w = 1.44;
    const h = 0.7;
    const d = 0.88;

    // Stepped luxury dark basalt & gilded bronze pedestal
    const lowerPedestal = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w + 0.62, 0.12, d + 0.62)),
      worldMaterials.basaltDark,
    );
    lowerPedestal.position.y = 0.06;
    lowerPedestal.receiveShadow = true;
    lowerPedestal.castShadow = true;
    this.root.add(lowerPedestal);

    const plinth = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w + 0.3, 0.12, d + 0.3)),
      blackLacquerMat,
    );
    plinth.position.y = 0.18;
    plinth.receiveShadow = true;
    this.root.add(plinth);

    const plinthTrim = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w + 0.34, 0.032, d + 0.34)),
      equipMaterials.guardianHunterBlueTrim,
    );
    plinthTrim.position.y = 0.24;
    this.root.add(plinthTrim);

    const goldBaseTrim = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w + 0.66, 0.03, d + 0.66)),
      worldMaterials.brass,
    );
    goldBaseTrim.position.y = 0.12;
    this.root.add(goldBaseTrim);

    const body = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w, h, d)),
      blackLacquerMat,
    );
    body.position.y = 0.24 + h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    this.root.add(body);

    const cavity = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w - 0.12, 0.04, d - 0.12)),
      worldMaterials.basaltDark,
    );
    cavity.position.y = 0.24 + h - 0.01;
    this.root.add(cavity);

    // Ornate gilded & silver structural filigree bands
    const bandGeo = regGeo(new THREE.BoxGeometry(0.085, h + 0.03, d + 0.045));
    for (const bx of [-0.52, 0.52]) {
      const band = new THREE.Mesh(bandGeo, worldMaterials.brass);
      band.position.set(bx, 0.24 + h * 0.5, 0);
      band.castShadow = true;
      this.root.add(band);
    }

    const topTrim = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w + 0.055, 0.06, d + 0.055)),
      equipMaterials.guardianSlayerSilverEdge,
    );
    topTrim.position.y = 0.24 + h - 0.015;
    this.root.add(topTrim);

    // Sapphire & gold glowing lock emblem on chest front
    const lockPlate = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.24, 0.24, 0.05)),
      worldMaterials.brass,
    );
    lockPlate.position.set(0, 0.24 + h - 0.06, d * 0.5 + 0.02);
    this.root.add(lockPlate);

    const lockGem = new THREE.Mesh(
      regGeo(new THREE.OctahedronGeometry(0.068, 0)),
      equipMaterials.guardianSlayerBlueGlow,
    );
    lockGem.position.set(0, 0.24 + h - 0.06, d * 0.5 + 0.048);
    this.root.add(lockGem);

    this.lidPivot.position.set(0, 0.24 + h, -d * 0.5);
    this.root.add(this.lidPivot);

    const lidBase = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w + 0.05, 0.15, d + 0.05)),
      blackLacquerMat,
    );
    lidBase.position.set(0, 0.075, d * 0.5);
    lidBase.castShadow = true;
    this.lidPivot.add(lidBase);

    const lidArch = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(d * 0.48, d * 0.48, w + 0.02, 14, 1, false, 0, Math.PI)),
      blackLacquerMat,
    );
    lidArch.rotation.z = Math.PI / 2;
    lidArch.rotation.y = Math.PI / 2;
    lidArch.scale.set(1, 0.46, 1);
    lidArch.position.set(0, 0.145, d * 0.5);
    lidArch.castShadow = true;
    this.lidPivot.add(lidArch);

    const lidStrapGeo = regGeo(new THREE.BoxGeometry(0.085, 0.2, d + 0.065));
    for (const bx of [-0.52, 0.52]) {
      const strap = new THREE.Mesh(lidStrapGeo, worldMaterials.brass);
      strap.position.set(bx, 0.115, d * 0.5);
      this.lidPivot.add(strap);
    }

    const lidCrest = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.74, 0.035, 0.05)),
      equipMaterials.guardianSlayerBlueGlow,
    );
    lidCrest.position.set(0, 0.315, d * 0.5);
    this.lidPivot.add(lidCrest);

    // Subtle sapphire beacon orb floating above unclaimed chest so player spots it immediately
    this.beaconOrb = new THREE.Mesh(
      regGeo(new THREE.OctahedronGeometry(0.14, 0)),
      equipMaterials.guardianSlayerBlueGlow,
    );
    this.beaconOrb.position.set(0, 1.72, 0);
    this.root.add(this.beaconOrb);

    this.innerGlow = new THREE.PointLight(0x36a7ff, 1.35, 8.2, 1.6);
    this.innerGlow.position.set(0, 1.25, 0);
    this.root.add(this.innerGlow);

    // Rising 3D display models of Guardian Hunter Hoodie & Guardian Slayer Sword
    this.displayGroup.position.set(0, 0.94, 0);
    this.displayGroup.visible = false;
    this.root.add(this.displayGroup);

    this.hoodieDisplay = createHoodieDisplayModel(
      GUARDIAN_HUNTER_HOODIE_ID,
      equipMaterials,
      this.geometries,
    );
    this.hoodieDisplay.position.set(-0.38, 0.04, 0);
    this.hoodieDisplay.scale.setScalar(0.95);
    this.displayGroup.add(this.hoodieDisplay);

    this.swordDisplay = createSwordModelById(
      GUARDIAN_SLAYER_SWORD_ID,
      equipMaterials,
      this.geometries,
    );
    this.swordDisplay.position.set(0.4, 0.24, 0);
    this.swordDisplay.rotation.z = -0.32;
    this.swordDisplay.scale.setScalar(0.92);
    this.displayGroup.add(this.swordDisplay);

    physics.addCenteredBox(this.position.x, 0.65, this.position.z, 1.85, 1.3, 1.35, 'solid', 'wood');
  }

  public setState(opened: boolean, claimed: boolean): void {
    this.opened = opened;
    this.claimed = claimed;
    this.lidAngle = opened ? -1.88 : 0;
    this.lidPivot.rotation.x = this.lidAngle;
    this.beaconOrb.visible = !claimed;

    if (opened && !claimed) {
      this.revealProgress = 1;
      this.displayGroup.visible = true;
      this.innerGlow.intensity = 2.0;
    } else {
      this.revealProgress = 0;
      this.displayGroup.visible = false;
      this.innerGlow.intensity = claimed ? 0 : 0.9;
    }
  }

  public open(): void {
    if (this.opened) return;
    this.opened = true;
    this.displayGroup.visible = true;
  }

  public claim(): void {
    this.opened = true;
    this.claimed = true;
    this.displayGroup.visible = false;
    this.beaconOrb.visible = false;
    this.innerGlow.intensity = 0;
  }

  public isOpened(): boolean {
    return this.opened;
  }

  public isClaimed(): boolean {
    return this.claimed;
  }

  public isAwaitingClaim(): boolean {
    return this.opened && !this.claimed;
  }

  public isNear(pos: THREE.Vector3): boolean {
    const dx = pos.x - this.position.x;
    const dz = pos.z - this.position.z;
    return dx * dx + dz * dz <= 3.6 * 3.6;
  }

  public update(delta: number, elapsed: number): void {
    const targetLid = this.opened ? -1.88 : 0;
    this.lidAngle = THREE.MathUtils.damp(this.lidAngle, targetLid, 7.5, delta);
    this.lidPivot.rotation.x = this.lidAngle;

    if (!this.claimed) {
      this.beaconOrb.visible = !this.opened;
      this.beaconOrb.position.y = 1.72 + Math.sin(elapsed * 2.5) * 0.09;
      this.beaconOrb.rotation.y = elapsed * 1.4;
    } else {
      this.beaconOrb.visible = false;
    }

    if (this.opened && !this.claimed) {
      this.revealProgress = THREE.MathUtils.damp(this.revealProgress, 1, 5.5, delta);
      this.displayGroup.visible = true;
      this.displayGroup.position.y = 0.74 + this.revealProgress * 0.44 + Math.sin(elapsed * 2.3) * 0.04;
      this.displayGroup.scale.setScalar(0.35 + this.revealProgress * 0.65);

      this.hoodieDisplay.rotation.y = elapsed * 0.9;
      this.swordDisplay.rotation.y = -elapsed * 1.1;
      this.innerGlow.intensity = 2.4 * this.revealProgress;
    } else if (this.claimed) {
      this.innerGlow.intensity = THREE.MathUtils.damp(this.innerGlow.intensity, 0, 8, delta);
    } else {
      this.innerGlow.intensity = 1.2 + Math.sin(elapsed * 2.4) * 0.3;
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
