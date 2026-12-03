import * as THREE from 'three';

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

interface SlashArcEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  spinSpeed: number;
  expandSpeed: number;
  baseOpacity: number;
}

interface ImpactRingEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  expandSpeed: number;
  baseOpacity: number;
}

interface EnergyLanceEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  baseOpacity: number;
}

interface LightningBoltChain {
  segments: THREE.Mesh[];
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface DustPuff {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  baseOpacity: number;
  active: boolean;
}

interface AirStreak {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseOpacity: number;
  active: boolean;
}

interface AmbientMote {
  relPos: THREE.Vector3;
  phase: number;
  speed: number;
}

interface DebrisChunk {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  floorY: number;
  life: number;
  maxLife: number;
  baseScaleX: number;
  baseScaleY: number;
  baseScaleZ: number;
  active: boolean;
}

interface ShadowTendril {
  mesh: THREE.Mesh;
  baseAngle: number;
  baseRadius: number;
  targetHeight: number;
  swaySpeed: number;
  life: number;
  maxLife: number;
  active: boolean;
}

const _upVec = new THREE.Vector3(0, 1, 0);
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _segMid = new THREE.Vector3();

/**
 * Lightweight, mobile-optimized 3D combat & movement VFX pool:
 * - Sword motion arc trails during swings and abilities
 * - Expanding impact shockwave rings + metallic spark bursts scaled by attack strength
 * - Energy lance thrusts for Guardian Execution
 * - Jagged 3D sky-to-target lightning bolts for Guardian Thunder
 * - Footstep dust puffs, sprint slipstream streaks, and sunlit ambient motes around the hero
 */
export class CombatVfxSystem {
  public readonly root = new THREE.Group();
  private readonly sparks: SparkParticle[] = [];
  private readonly arcs: SlashArcEffect[] = [];
  private readonly rings: ImpactRingEffect[] = [];
  private readonly lances: EnergyLanceEffect[] = [];
  private readonly bolts: LightningBoltChain[] = [];
  private readonly dustPuffs: DustPuff[] = [];
  private readonly airStreaks: AirStreak[] = [];
  private readonly ambientMotes: AmbientMote[] = [];
  private ambientPoints!: THREE.Points;
  private ambientPosAttr!: THREE.BufferAttribute;
  private readonly debrisChunks: DebrisChunk[] = [];
  private readonly shadowTendrils: ShadowTendril[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor() {
    const sparkGeo = new THREE.OctahedronGeometry(0.048, 0);
    this.geometries.push(sparkGeo);

    for (let i = 0; i < 84; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffcf70,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.materials.push(mat);
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.4,
        active: false,
      });
    }

    const arcGeo = new THREE.RingGeometry(0.82, 1.56, 24, 1, -Math.PI * 0.48, Math.PI * 0.96);
    arcGeo.rotateX(-Math.PI / 2);
    this.geometries.push(arcGeo);

    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe6edf5,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.materials.push(mat);
      const mesh = new THREE.Mesh(arcGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.arcs.push({
        mesh,
        life: 0,
        maxLife: 0.24,
        spinSpeed: 8,
        expandSpeed: 0.4,
        baseOpacity: 0.78,
      });
    }

    const ringGeo = new THREE.RingGeometry(0.28, 0.46, 20);
    this.geometries.push(ringGeo);

    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd170,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.materials.push(mat);
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.rings.push({
        mesh,
        life: 0,
        maxLife: 0.26,
        expandSpeed: 4.5,
        baseOpacity: 0.8,
      });
    }

    // Energy lance cone geometry pointing forward (+Z) for Guardian Execution thrust
    const lanceGeo = new THREE.ConeGeometry(0.42, 3.8, 12, 1, true);
    lanceGeo.rotateX(Math.PI / 2);
    this.geometries.push(lanceGeo);

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x39e4ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.materials.push(mat);
      const mesh = new THREE.Mesh(lanceGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.lances.push({
        mesh,
        life: 0,
        maxLife: 0.34,
        baseOpacity: 0.9,
      });
    }

    // Jagged 3D lightning bolt segment pool (4 chains x 6 segments)
    const boltGeo = new THREE.CylinderGeometry(0.055, 0.085, 1, 6);
    this.geometries.push(boltGeo);

    for (let b = 0; b < 4; b++) {
      const mat = new THREE.MeshBasicMaterial({
        color: b % 2 === 0 ? 0x4ae8ff : 0xd4f8ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.materials.push(mat);
      const segments: THREE.Mesh[] = [];
      for (let s = 0; s < 6; s++) {
        const segMesh = new THREE.Mesh(boltGeo, mat);
        segMesh.visible = false;
        this.root.add(segMesh);
        segments.push(segMesh);
      }
      this.bolts.push({
        segments,
        mat,
        life: 0,
        maxLife: 0.38,
      });
    }

    // Soft footstep / landing / dodge / breach dust puffs
    const dustGeo = new THREE.DodecahedronGeometry(0.085, 0);
    this.geometries.push(dustGeo);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe6dac5,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.materials.push(mat);
      const mesh = new THREE.Mesh(dustGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.dustPuffs.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.4,
        startScale: 0.7,
        baseOpacity: 0.38,
        active: false,
      });
    }

    // Subtle sprint air slipstream streaks
    const streakGeo = new THREE.BoxGeometry(0.014, 0.014, 0.68);
    this.geometries.push(streakGeo);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf4f8ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.materials.push(mat);
      const mesh = new THREE.Mesh(streakGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.airStreaks.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.24,
        baseOpacity: 0.28,
        active: false,
      });
    }

    // Floating sunlit dust motes orbiting around the hero (batched into 1 Points draw call)
    const moteCount = 26;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const ang = (i / moteCount) * Math.PI * 2;
      const rad = 1.2 + (i % 7) * 0.75;
      const relPos = new THREE.Vector3(
        Math.cos(ang) * rad,
        0.4 + (i % 5) * 0.42,
        Math.sin(ang) * rad,
      );
      motePositions[i * 3] = relPos.x;
      motePositions[i * 3 + 1] = relPos.y;
      motePositions[i * 3 + 2] = relPos.z;
      this.ambientMotes.push({
        relPos,
        phase: i * 0.9,
        speed: 0.45 + (i % 4) * 0.16,
      });
    }
    const moteGeo = new THREE.BufferGeometry();
    this.ambientPosAttr = new THREE.BufferAttribute(motePositions, 3);
    moteGeo.setAttribute('position', this.ambientPosAttr);
    this.geometries.push(moteGeo);
    const moteMat = new THREE.PointsMaterial({
      color: 0xffefc9,
      size: 0.085,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.materials.push(moteMat);
    this.ambientPoints = new THREE.Points(moteGeo, moteMat);
    this.ambientPoints.frustumCulled = false;
    this.root.add(this.ambientPoints);

    // Pooled fractured stone debris chunks for wall breaches & giant stomps
    const debrisGeo = new THREE.DodecahedronGeometry(0.28, 0);
    this.geometries.push(debrisGeo);
    for (let i = 0; i < 44; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? 0x3b3f4a : i % 3 === 1 ? 0x262932 : 0x4b4844,
        roughness: 0.9,
        metalness: 0.08,
        transparent: true,
        opacity: 1,
      });
      this.materials.push(mat);
      const mesh = new THREE.Mesh(debrisGeo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.debrisChunks.push({
        mesh,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        floorY: -40,
        life: 0,
        maxLife: 2.2,
        baseScaleX: 1,
        baseScaleY: 1,
        baseScaleZ: 1,
        active: false,
      });
    }

    // Pooled obsidian-violet rising shadow tendrils for Founding Titan summon cinematic
    const tendrilGeo = new THREE.ConeGeometry(0.16, 1.0, 6);
    tendrilGeo.translate(0, 0.5, 0);
    this.geometries.push(tendrilGeo);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0x3b82f6 : i % 3 === 1 ? 0x6d28d9 : 0x090b16,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.materials.push(mat);
      const mesh = new THREE.Mesh(tendrilGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.shadowTendrils.push({
        mesh,
        baseAngle: 0,
        baseRadius: 1,
        targetHeight: 2.0,
        swaySpeed: 3,
        life: 0,
        maxLife: 1.2,
        active: false,
      });
    }
  }

  private allocArc(): SlashArcEffect {
    return this.arcs.find((a) => a.life <= 0) ?? this.arcs[0];
  }

  private allocRing(): ImpactRingEffect {
    return this.rings.find((r) => r.life <= 0) ?? this.rings[0];
  }

  private allocLance(): EnergyLanceEffect {
    return this.lances.find((l) => l.life <= 0) ?? this.lances[0];
  }

  public spawnSlashTrail(
    origin: THREE.Vector3,
    yaw: number,
    comboStep: number,
    abilityId?:
      | 'jump-combo'
      | 'lunge'
      | 'crescent-wave'
      | 'whirlwind'
      | 'guardian-execution'
      | 'brooks-fire-combo'
      | 'seismic-lava-smash'
      | 'crimson-blood-slash'
      | 'abyssal-void-cleave'
      | null,
  ): void {
    const slot = this.allocArc();
    const mat = slot.mesh.material as THREE.MeshBasicMaterial;

    slot.mesh.position.set(origin.x, origin.y + 1.15, origin.z);
    slot.mesh.rotation.set(0, yaw + Math.PI * 0.5, 0);

    if (abilityId === 'brooks-fire-combo' || abilityId === 'seismic-lava-smash') {
      mat.color.setHex(0xff5216);
      slot.mesh.rotation.set(Math.PI * 0.44, yaw, 0.14);
      slot.mesh.scale.set(1.35, 1.35, 1.85);
      slot.maxLife = 0.36;
      slot.spinSpeed = 5.5;
      slot.expandSpeed = 2.4;
      slot.baseOpacity = 0.94;

      const slot2 = this.arcs.find((a) => a !== slot && a.life <= 0);
      if (slot2) {
        const mat2 = slot2.mesh.material as THREE.MeshBasicMaterial;
        mat2.color.setHex(0xffcf54);
        slot2.mesh.position.set(origin.x, origin.y + 1.28, origin.z);
        slot2.mesh.rotation.set(Math.PI * 0.32, yaw + 0.35, -0.2);
        slot2.mesh.scale.setScalar(1.22);
        slot2.maxLife = 0.3;
        slot2.life = 0.3;
        slot2.spinSpeed = -7.5;
        slot2.expandSpeed = 2.8;
        slot2.baseOpacity = 0.82;
        slot2.mesh.visible = true;
        mat2.opacity = 0.82;
      }
    } else if (abilityId === 'crimson-blood-slash') {
      mat.color.setHex(0xf43f5e);
      slot.mesh.scale.setScalar(1.48);
      slot.maxLife = 0.34;
      slot.spinSpeed = 14;
      slot.expandSpeed = 2.3;
      slot.baseOpacity = 0.9;
    } else if (abilityId === 'abyssal-void-cleave') {
      mat.color.setHex(0xa855f7);
      slot.mesh.scale.setScalar(1.62);
      slot.maxLife = 0.42;
      slot.spinSpeed = -12;
      slot.expandSpeed = 2.4;
      slot.baseOpacity = 0.92;
    } else if (abilityId === 'guardian-execution') {
      mat.color.setHex(0x3ce6ff);
      slot.mesh.rotation.set(0.08, yaw + Math.PI * 0.5, Math.PI * 0.46);
      slot.mesh.scale.set(0.85, 0.85, 1.75);
      slot.maxLife = 0.28;
      slot.spinSpeed = 2.0;
      slot.expandSpeed = 1.6;
      slot.baseOpacity = 0.9;
    } else if (abilityId === 'jump-combo') {
      mat.color.setHex(0xffd269);
      slot.mesh.rotation.set(Math.PI * 0.42, yaw, 0);
      slot.mesh.scale.setScalar(1.42);
      slot.maxLife = 0.36;
      slot.spinSpeed = 4.5;
      slot.expandSpeed = 1.65;
      slot.baseOpacity = 0.88;
    } else if (abilityId === 'whirlwind') {
      mat.color.setHex(0xffcb57);
      slot.mesh.scale.setScalar(1.55);
      slot.maxLife = 0.52;
      slot.spinSpeed = 18;
      slot.expandSpeed = 1.9;
      slot.baseOpacity = 0.85;

      const slot2 = this.arcs.find((a) => a !== slot && a.life <= 0);
      if (slot2) {
        const mat2 = slot2.mesh.material as THREE.MeshBasicMaterial;
        mat2.color.setHex(0xfff0b3);
        slot2.mesh.position.set(origin.x, origin.y + 0.9, origin.z);
        slot2.mesh.rotation.set(0.18, yaw, -0.18);
        slot2.mesh.scale.setScalar(1.25);
        slot2.maxLife = 0.44;
        slot2.life = 0.44;
        slot2.spinSpeed = -15;
        slot2.expandSpeed = 2.2;
        slot2.baseOpacity = 0.65;
        slot2.mesh.visible = true;
        mat2.opacity = 0.65;
      }
    } else if (abilityId === 'crescent-wave') {
      mat.color.setHex(0x69e2ff);
      slot.mesh.scale.setScalar(1.38);
      slot.maxLife = 0.38;
      slot.spinSpeed = 11;
      slot.expandSpeed = 2.1;
      slot.baseOpacity = 0.85;

      const slot2 = this.arcs.find((a) => a !== slot && a.life <= 0);
      if (slot2) {
        const mat2 = slot2.mesh.material as THREE.MeshBasicMaterial;
        mat2.color.setHex(0xc7f5ff);
        slot2.mesh.position.set(origin.x, origin.y + 1.25, origin.z);
        slot2.mesh.rotation.set(0.28, yaw + Math.PI * 0.4, 0.2);
        slot2.mesh.scale.setScalar(1.1);
        slot2.maxLife = 0.3;
        slot2.life = 0.3;
        slot2.spinSpeed = 9;
        slot2.expandSpeed = 2.6;
        slot2.baseOpacity = 0.65;
        slot2.mesh.visible = true;
        mat2.opacity = 0.65;
      }
    } else if (abilityId === 'lunge') {
      mat.color.setHex(0xffffff);
      slot.mesh.rotation.z = Math.PI * 0.48;
      slot.mesh.scale.set(0.75, 0.75, 1.5);
      slot.maxLife = 0.26;
      slot.spinSpeed = 2.5;
      slot.expandSpeed = 1.2;
      slot.baseOpacity = 0.82;
    } else if (comboStep === 3) {
      mat.color.setHex(0xffb84d);
      slot.mesh.rotation.z = Math.PI * 0.42;
      slot.mesh.scale.setScalar(1.24);
      slot.maxLife = 0.3;
      slot.spinSpeed = 10;
      slot.expandSpeed = 0.95;
      slot.baseOpacity = 0.84;
    } else {
      mat.color.setHex(comboStep === 2 ? 0xf2f6fa : 0xdce6f2);
      slot.mesh.rotation.z = comboStep === 2 ? -0.36 : 0.36;
      slot.mesh.scale.setScalar(1.04);
      slot.maxLife = 0.23;
      slot.spinSpeed = comboStep === 2 ? -10 : 10;
      slot.expandSpeed = 0.55;
      slot.baseOpacity = 0.74;
    }

    slot.life = slot.maxLife;
    slot.mesh.visible = true;
    mat.opacity = slot.baseOpacity;
  }

  public spawnHitSparks(
    pos: THREE.Vector3,
    kind: 'normal' | 'combo' | 'special',
    colorHex = 0xffcf70,
  ): void {
    const count = kind === 'special' ? 20 : kind === 'combo' ? 14 : 8;
    let spawned = 0;

    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;

      p.active = true;
      p.maxLife = (kind === 'special' ? 0.34 : 0.26) + Math.random() * 0.22;
      p.life = p.maxLife;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.26,
        pos.y + 1.05 + (Math.random() - 0.5) * 0.32,
        pos.z + (Math.random() - 0.5) * 0.26,
      );
      const speed = kind === 'special' ? 5.8 : kind === 'combo' ? 4.4 : 3.5;
      const angle = Math.random() * Math.PI * 2;
      p.vel.set(
        Math.cos(angle) * speed * (0.4 + Math.random() * 0.7),
        1.6 + Math.random() * 3.2,
        Math.sin(angle) * speed * (0.4 + Math.random() * 0.7),
      );
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 1;
      p.mesh.scale.setScalar(kind === 'special' ? 1.45 : kind === 'combo' ? 1.2 : 1.0);
      p.mesh.visible = true;
      spawned++;
    }

    const ring = this.allocRing();
    const rMat = ring.mesh.material as THREE.MeshBasicMaterial;
    rMat.color.setHex(colorHex);
    ring.mesh.position.set(pos.x, pos.y + 1.1, pos.z);
    ring.mesh.rotation.set(
      Math.PI * (0.25 + Math.random() * 0.3),
      Math.random() * Math.PI,
      0,
    );
    const startScale = kind === 'special' ? 1.2 : kind === 'combo' ? 0.95 : 0.7;
    ring.mesh.scale.setScalar(startScale);
    ring.maxLife = kind === 'special' ? 0.32 : 0.22;
    ring.life = ring.maxLife;
    ring.expandSpeed = kind === 'special' ? 7.2 : kind === 'combo' ? 5.4 : 4.2;
    ring.baseOpacity = kind === 'special' ? 0.9 : 0.72;
    rMat.opacity = ring.baseOpacity;
    ring.mesh.visible = true;
  }

  public spawnJumpComboSlam(pos: THREE.Vector3): void {
    this.spawnHitSparks(pos, 'special', 0xffd269);
    const groundRing = this.allocRing();
    const gMat = groundRing.mesh.material as THREE.MeshBasicMaterial;
    gMat.color.setHex(0xf5dfb0);
    groundRing.mesh.position.set(pos.x, pos.y + 0.14, pos.z);
    groundRing.mesh.rotation.set(-Math.PI / 2, 0, 0);
    groundRing.mesh.scale.setScalar(1.4);
    groundRing.maxLife = 0.42;
    groundRing.life = 0.42;
    groundRing.expandSpeed = 9.2;
    groundRing.baseOpacity = 0.88;
    gMat.opacity = 0.88;
    groundRing.mesh.visible = true;
  }

  public spawnGuardianDashTrail(pos: THREE.Vector3, yaw: number): void {
    const ring = this.allocRing();
    const rMat = ring.mesh.material as THREE.MeshBasicMaterial;
    rMat.color.setHex(0x3be8ff);
    ring.mesh.position.set(pos.x, pos.y + 0.95, pos.z);
    ring.mesh.rotation.set(0, yaw, 0);
    ring.mesh.scale.setScalar(0.95);
    ring.maxLife = 0.25;
    ring.life = 0.25;
    ring.expandSpeed = 4.6;
    ring.baseOpacity = 0.72;
    rMat.opacity = 0.72;
    ring.mesh.visible = true;

    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 5; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.3;
      p.life = 0.3;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.45,
        pos.y + 0.5 + Math.random() * 1.1,
        pos.z + (Math.random() - 0.5) * 0.45,
      );
      p.vel.set(-Math.sin(yaw) * 3.2, 0.8 + Math.random() * 1.2, -Math.cos(yaw) * 3.2);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 2 === 0 ? 0x3de8ff : 0xc2f8ff);
      mat.opacity = 0.92;
      p.mesh.scale.setScalar(1.1);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnGuardianExecutionCharge(pos: THREE.Vector3): void {
    const ring = this.allocRing();
    const rMat = ring.mesh.material as THREE.MeshBasicMaterial;
    rMat.color.setHex(0x3be8ff);
    ring.mesh.position.set(pos.x, pos.y + 0.14, pos.z);
    ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
    ring.mesh.scale.setScalar(1.2);
    ring.maxLife = 0.26;
    ring.life = 0.26;
    ring.expandSpeed = 3.2;
    ring.baseOpacity = 0.82;
    rMat.opacity = 0.82;
    ring.mesh.visible = true;

    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 10; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.28;
      p.life = 0.28;
      const ang = (spawned / 10) * Math.PI * 2;
      p.mesh.position.set(
        pos.x + Math.cos(ang) * 0.8,
        pos.y + 0.7 + Math.random() * 0.6,
        pos.z + Math.sin(ang) * 0.8,
      );
      p.vel.set(-Math.cos(ang) * 2.2, 1.4, -Math.sin(ang) * 2.2);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 2 === 0 ? 0x45e8ff : 0xd0f9ff);
      mat.opacity = 0.95;
      p.mesh.scale.setScalar(1.15);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnGuardianExecutionDash(pos: THREE.Vector3, yaw: number): void {
    this.spawnGuardianDashTrail(pos, yaw);
    const arc = this.allocArc();
    const aMat = arc.mesh.material as THREE.MeshBasicMaterial;
    aMat.color.setHex(0x69efff);
    arc.mesh.position.set(pos.x, pos.y + 1.0, pos.z);
    arc.mesh.rotation.set(Math.PI * 0.5, yaw, 0);
    arc.mesh.scale.set(0.75, 0.75, 1.25);
    arc.maxLife = 0.2;
    arc.life = 0.2;
    arc.spinSpeed = 0;
    arc.expandSpeed = 1.8;
    arc.baseOpacity = 0.72;
    aMat.opacity = 0.72;
    arc.mesh.visible = true;
  }

  public spawnGuardianExecutionThrust(
    playerPos: THREE.Vector3,
    yaw: number,
    hitPos: THREE.Vector3,
  ): void {
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);

    // Primary outer blue energy lance piercing forward from the blade
    const lance1 = this.allocLance();
    const lMat1 = lance1.mesh.material as THREE.MeshBasicMaterial;
    lMat1.color.setHex(0x2ce1ff);
    lance1.mesh.position.set(playerPos.x + fwdX * 1.9, playerPos.y + 1.15, playerPos.z + fwdZ * 1.9);
    lance1.mesh.rotation.set(0, yaw, 0);
    lance1.mesh.scale.set(1.15, 1.15, 1.25);
    lance1.maxLife = 0.34;
    lance1.life = 0.34;
    lance1.baseOpacity = 0.88;
    lMat1.opacity = 0.88;
    lance1.mesh.visible = true;

    // Bright inner core lance
    const lance2 = this.lances.find((l) => l !== lance1 && l.life <= 0);
    if (lance2) {
      const lMat2 = lance2.mesh.material as THREE.MeshBasicMaterial;
      lMat2.color.setHex(0xd6fbff);
      lance2.mesh.position.set(playerPos.x + fwdX * 2.05, playerPos.y + 1.15, playerPos.z + fwdZ * 2.05);
      lance2.mesh.rotation.set(0, yaw, 0);
      lance2.mesh.scale.set(0.55, 0.55, 1.45);
      lance2.maxLife = 0.26;
      lance2.life = 0.26;
      lance2.baseOpacity = 0.96;
      lMat2.opacity = 0.96;
      lance2.mesh.visible = true;
    }

    // Impact burst + vertical piercing shockwave rings at hitPos
    this.spawnHitSparks(hitPos, 'special', 0x3de8ff);
    for (let k = 0; k < 2; k++) {
      const ring = this.allocRing();
      const rMat = ring.mesh.material as THREE.MeshBasicMaterial;
      rMat.color.setHex(k === 0 ? 0x3be8ff : 0xd4fbff);
      ring.mesh.position.set(hitPos.x, hitPos.y + 1.1, hitPos.z);
      ring.mesh.rotation.set(0, yaw, 0);
      ring.mesh.scale.setScalar(0.95 + k * 0.4);
      ring.maxLife = 0.36;
      ring.life = 0.36;
      ring.expandSpeed = 10.5 - k * 2.2;
      ring.baseOpacity = 0.94;
      rMat.opacity = 0.94;
      ring.mesh.visible = true;
    }
  }

  public spawnGuardianThunderCharge(playerPos: THREE.Vector3): void {
    for (let k = 0; k < 2; k++) {
      const ring = this.allocRing();
      const rMat = ring.mesh.material as THREE.MeshBasicMaterial;
      rMat.color.setHex(k === 0 ? 0x39e4ff : 0xc2f6ff);
      ring.mesh.position.set(playerPos.x, playerPos.y + 0.16 + k * 0.65, playerPos.z);
      ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
      ring.mesh.scale.setScalar(1.8 - k * 0.45);
      ring.maxLife = 0.42;
      ring.life = 0.42;
      ring.expandSpeed = 5.4;
      ring.baseOpacity = 0.85;
      rMat.opacity = 0.85;
      ring.mesh.visible = true;
    }

    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 18; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.38;
      p.life = 0.38;
      const ang = (spawned / 18) * Math.PI * 2;
      const rad = 0.7 + Math.random() * 0.8;
      p.mesh.position.set(
        playerPos.x + Math.cos(ang) * rad,
        playerPos.y + 0.25 + Math.random() * 1.3,
        playerPos.z + Math.sin(ang) * rad,
      );
      p.vel.set(-Math.cos(ang) * 1.4, 3.6 + Math.random() * 2.2, -Math.sin(ang) * 1.4);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 2 === 0 ? 0x38e6ff : 0xe0fbff);
      mat.opacity = 1;
      p.mesh.scale.setScalar(1.3);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnGuardianThunderStrike(targetPos: THREE.Vector3): void {
    // Spawn 3 jagged sky-to-target 3D lightning bolts
    for (let b = 0; b < Math.min(3, this.bolts.length); b++) {
      const bolt = this.bolts[b];
      bolt.maxLife = 0.38 + b * 0.04;
      bolt.life = bolt.maxLife;
      bolt.mat.opacity = 0.96;

      const spread = b === 0 ? 0.45 : 1.05;
      let prevX = targetPos.x + (Math.random() - 0.5) * 2.4;
      let prevY = targetPos.y + 15.5;
      let prevZ = targetPos.z + (Math.random() - 0.5) * 2.4;

      const segCount = bolt.segments.length;
      for (let s = 0; s < segCount; s++) {
        const tNext = (s + 1) / segCount;
        const isLast = s === segCount - 1;
        const nextX = isLast
          ? targetPos.x + (b - 1) * 0.14
          : THREE.MathUtils.lerp(prevX, targetPos.x, 0.38) + (Math.random() - 0.5) * spread;
        const nextY = THREE.MathUtils.lerp(targetPos.y + 15.5, targetPos.y + 0.25, tNext);
        const nextZ = isLast
          ? targetPos.z + (b - 1) * 0.14
          : THREE.MathUtils.lerp(prevZ, targetPos.z, 0.38) + (Math.random() - 0.5) * spread;

        _p0.set(prevX, prevY, prevZ);
        _p1.set(nextX, nextY, nextZ);
        _segMid.addVectors(_p0, _p1).multiplyScalar(0.5);
        _segDir.subVectors(_p1, _p0);
        const len = Math.max(0.05, _segDir.length());
        _segDir.multiplyScalar(1 / len);

        const segMesh = bolt.segments[s];
        segMesh.position.copy(_segMid);
        segMesh.quaternion.setFromUnitVectors(_upVec, _segDir);
        const thickness = b === 0 ? 1.55 : 0.95;
        segMesh.scale.set(thickness, len * 1.04, thickness);
        segMesh.visible = true;

        prevX = nextX;
        prevY = nextY;
        prevZ = nextZ;
      }
    }

    // Double electric ground shockwave rings + heavy spark detonation
    this.spawnHitSparks(targetPos, 'special', 0x4ae8ff);
    for (let k = 0; k < 2; k++) {
      const groundRing = this.allocRing();
      const gMat = groundRing.mesh.material as THREE.MeshBasicMaterial;
      gMat.color.setHex(k === 0 ? 0x38e8ff : 0xdbfaff);
      groundRing.mesh.position.set(targetPos.x, targetPos.y + 0.18 + k * 0.32, targetPos.z);
      groundRing.mesh.rotation.set(-Math.PI / 2, 0, 0);
      groundRing.mesh.scale.setScalar(1.3 + k * 0.5);
      groundRing.maxLife = 0.5;
      groundRing.life = 0.5;
      groundRing.expandSpeed = 12.5 - k * 2.5;
      groundRing.baseOpacity = 0.95;
      gMat.opacity = 0.95;
      groundRing.mesh.visible = true;
    }
  }

  public spawnBossDefeatPulse(pos: THREE.Vector3, isFinal: boolean): void {
    this.spawnHitSparks(pos, 'special', isFinal ? 0x9ef6ff : 0x35e2ff);
    const ringCount = isFinal ? 2 : 1;
    for (let k = 0; k < ringCount; k++) {
      const groundRing = this.allocRing();
      const gMat = groundRing.mesh.material as THREE.MeshBasicMaterial;
      gMat.color.setHex(k === 0 ? 0x38e6ff : 0xd4fbff);
      groundRing.mesh.position.set(pos.x, pos.y + 0.25 + k * 0.6, pos.z);
      groundRing.mesh.rotation.set(-Math.PI / 2, 0, 0);
      groundRing.mesh.scale.setScalar(isFinal ? 1.8 + k * 0.6 : 1.15);
      groundRing.maxLife = isFinal ? 0.72 : 0.45;
      groundRing.life = groundRing.maxLife;
      groundRing.expandSpeed = isFinal ? 15 - k * 3 : 9.5;
      groundRing.baseOpacity = isFinal ? 0.95 : 0.85;
      gMat.opacity = groundRing.baseOpacity;
      groundRing.mesh.visible = true;
    }
  }

  public spawnGuardianSlashTrail(pos: THREE.Vector3, yaw: number, strikeNum: number): void {
    const slot = this.allocArc();
    const mat = slot.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(strikeNum === 4 ? 0x8ef5ff : 0x2de1ff);
    slot.mesh.position.set(pos.x, pos.y + 1.15, pos.z);
    const tilt = strikeNum === 1 ? 0.55 : strikeNum === 2 ? -0.45 : strikeNum === 3 ? 0.15 : Math.PI * 0.46;
    slot.mesh.rotation.set(tilt, yaw + Math.PI * 0.45, strikeNum === 2 ? -0.35 : 0.35);
    slot.mesh.scale.setScalar(strikeNum === 4 ? 1.85 : 1.38);
    slot.maxLife = strikeNum === 4 ? 0.38 : 0.28;
    slot.life = slot.maxLife;
    slot.spinSpeed = strikeNum % 2 === 0 ? -16 : 16;
    slot.expandSpeed = strikeNum === 4 ? 2.6 : 1.5;
    slot.baseOpacity = 0.9;
    slot.mesh.visible = true;
    mat.opacity = 0.9;
  }

  public spawnGuardianFinisherBurst(pos: THREE.Vector3): void {
    this.spawnHitSparks(pos, 'special', 0x3be8ff);
    for (let k = 0; k < 2; k++) {
      const groundRing = this.allocRing();
      const gMat = groundRing.mesh.material as THREE.MeshBasicMaterial;
      gMat.color.setHex(k === 0 ? 0x3be8ff : 0xbcf7ff);
      groundRing.mesh.position.set(pos.x, pos.y + 0.18 + k * 0.45, pos.z);
      groundRing.mesh.rotation.set(-Math.PI / 2, 0, 0);
      groundRing.mesh.scale.setScalar(1.2 + k * 0.45);
      groundRing.maxLife = 0.48;
      groundRing.life = 0.48;
      groundRing.expandSpeed = 11.5 - k * 2.5;
      groundRing.baseOpacity = 0.92;
      gMat.opacity = 0.92;
      groundRing.mesh.visible = true;
    }
  }

  public spawnBossShockwave(pos: THREE.Vector3, colorHex = 0xff5a36, expand = 12): void {
    this.spawnHitSparks(pos, 'special', colorHex);
    const groundRing = this.allocRing();
    const gMat = groundRing.mesh.material as THREE.MeshBasicMaterial;
    gMat.color.setHex(colorHex);
    groundRing.mesh.position.set(pos.x, pos.y + 0.16, pos.z);
    groundRing.mesh.rotation.set(-Math.PI / 2, 0, 0);
    groundRing.mesh.scale.setScalar(1.4);
    groundRing.maxLife = 0.58;
    groundRing.life = 0.58;
    groundRing.expandSpeed = expand;
    groundRing.baseOpacity = 0.9;
    gMat.opacity = 0.9;
    groundRing.mesh.visible = true;
  }

  public spawnTitanSteamBurst(pos: THREE.Vector3, radius = 2.0, colorHex = 0xf4ead8, count = 16): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.5 + Math.random() * 0.35;
      p.life = p.maxLife;
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * radius;
      p.mesh.position.set(
        pos.x + Math.cos(ang) * r,
        pos.y + 0.45 + Math.random() * 2.2,
        pos.z + Math.sin(ang) * r,
      );
      const out = 2.2 + Math.random() * 3.4;
      p.vel.set(Math.cos(ang) * out, 2.8 + Math.random() * 3.5, Math.sin(ang) * out);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 0.85;
      p.mesh.scale.setScalar(1.5 + Math.random() * 0.9);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnBlueWhiteLightningBurst(pos: THREE.Vector3, radius = 5.5, boltCount = 4): void {
    // High-voltage jagged blue-white electrical arcs radiating from the Titan
    for (let b = 0; b < Math.min(boltCount, this.bolts.length); b++) {
      const bolt = this.bolts[b];
      bolt.maxLife = 0.42 + b * 0.04;
      bolt.life = bolt.maxLife;
      bolt.mat.color.setHex(b % 2 === 0 ? 0x9ce7ff : 0xf2fbff);
      bolt.mat.opacity = 0.98;

      const ang = (b / Math.max(1, boltCount)) * Math.PI * 2 + Math.random() * 0.6;
      const startR = 0.5 + Math.random() * 0.8;
      const endR = Math.max(2.2, radius * (0.72 + Math.random() * 0.35));
      let prevX = pos.x + Math.cos(ang) * startR;
      let prevY = pos.y + 5.8 + Math.random() * 3.4;
      let prevZ = pos.z + Math.sin(ang) * startR;
      const targetX = pos.x + Math.cos(ang + 0.25) * endR;
      const targetY = pos.y + 0.22;
      const targetZ = pos.z + Math.sin(ang + 0.25) * endR;

      const segCount = bolt.segments.length;
      for (let s = 0; s < segCount; s++) {
        const tNext = (s + 1) / segCount;
        const isLast = s === segCount - 1;
        const nextX = isLast
          ? targetX
          : THREE.MathUtils.lerp(prevX, targetX, 0.42) + (Math.random() - 0.5) * 1.45;
        const nextY = THREE.MathUtils.lerp(prevY, targetY, tNext) + (isLast ? 0 : (Math.random() - 0.5) * 0.65);
        const nextZ = isLast
          ? targetZ
          : THREE.MathUtils.lerp(prevZ, targetZ, 0.42) + (Math.random() - 0.5) * 1.45;

        _p0.set(prevX, prevY, prevZ);
        _p1.set(nextX, nextY, nextZ);
        _segMid.addVectors(_p0, _p1).multiplyScalar(0.5);
        _segDir.subVectors(_p1, _p0);
        const len = Math.max(0.05, _segDir.length());
        _segDir.multiplyScalar(1 / len);

        const segMesh = bolt.segments[s];
        segMesh.position.copy(_segMid);
        segMesh.quaternion.setFromUnitVectors(_upVec, _segDir);
        const thickness = b % 2 === 0 ? 1.45 : 1.05;
        segMesh.scale.set(thickness, len * 1.05, thickness);
        segMesh.visible = true;

        prevX = nextX;
        prevY = nextY;
        prevZ = nextZ;
      }
    }

    // Blue-white electric sparks + ground arc rings
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 26; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.42 + Math.random() * 0.28;
      p.life = p.maxLife;
      const ang = Math.random() * Math.PI * 2;
      const r = 0.45 + Math.random() * (radius * 0.55);
      p.mesh.position.set(
        pos.x + Math.cos(ang) * r,
        pos.y + 0.35 + Math.random() * 4.5,
        pos.z + Math.sin(ang) * r,
      );
      const out = 3.2 + Math.random() * 4.8;
      p.vel.set(Math.cos(ang) * out, 2.5 + Math.random() * 4.2, Math.sin(ang) * out);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 2 === 0 ? 0x9ce7ff : 0xf4fcff);
      mat.opacity = 1;
      p.mesh.scale.setScalar(1.65);
      p.mesh.visible = true;
      spawned++;
    }

    for (let k = 0; k < 2; k++) {
      const ring = this.allocRing();
      const mat = ring.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(k === 0 ? 0xa3e8ff : 0xf2fbff);
      ring.mesh.position.set(pos.x, pos.y + 0.22 + k * 0.38, pos.z);
      ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
      ring.mesh.scale.setScalar(1.4 + k * 0.6);
      ring.maxLife = 0.58;
      ring.life = 0.58;
      ring.expandSpeed = 16 - k * 3.5;
      ring.baseOpacity = 0.96;
      mat.opacity = 0.96;
      ring.mesh.visible = true;
    }
  }

  public spawnLightningTelegraph(targetPos: THREE.Vector3, radius = 4.6): void {
    const ring = this.allocRing();
    const mat = ring.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(0xb4ecff);
    ring.mesh.position.set(targetPos.x, targetPos.y + 0.14, targetPos.z);
    ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
    ring.mesh.scale.setScalar(Math.max(1.2, radius * 0.55));
    ring.maxLife = 0.52;
    ring.life = 0.52;
    ring.expandSpeed = 5.4;
    ring.baseOpacity = 0.88;
    mat.opacity = 0.88;
    ring.mesh.visible = true;

    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 10; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.42;
      p.life = 0.42;
      const ang = (spawned / 10) * Math.PI * 2;
      p.mesh.position.set(
        targetPos.x + Math.cos(ang) * (radius * 0.65),
        targetPos.y + 0.25,
        targetPos.z + Math.sin(ang) * (radius * 0.65),
      );
      p.vel.set(-Math.cos(ang) * 1.1, 4.2 + Math.random() * 1.8, -Math.sin(ang) * 1.1);
      const sm = p.mesh.material as THREE.MeshBasicMaterial;
      sm.color.setHex(spawned % 2 === 0 ? 0xa3e8ff : 0xf4fcff);
      sm.opacity = 0.95;
      p.mesh.scale.setScalar(1.25);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnFoundingLightningStrike(targetPos: THREE.Vector3): void {
    for (let b = 0; b < Math.min(3, this.bolts.length); b++) {
      const bolt = this.bolts[b];
      bolt.maxLife = 0.42 + b * 0.04;
      bolt.life = bolt.maxLife;
      bolt.mat.color.setHex(b === 0 ? 0xf2fbff : 0x9ce7ff);
      bolt.mat.opacity = 0.98;

      const spread = b === 0 ? 0.55 : 1.25;
      let prevX = targetPos.x + (Math.random() - 0.5) * 3.0;
      let prevY = targetPos.y + 20.5;
      let prevZ = targetPos.z + (Math.random() - 0.5) * 3.0;

      const segCount = bolt.segments.length;
      for (let s = 0; s < segCount; s++) {
        const tNext = (s + 1) / segCount;
        const isLast = s === segCount - 1;
        const nextX = isLast
          ? targetPos.x + (b - 1) * 0.22
          : THREE.MathUtils.lerp(prevX, targetPos.x, 0.36) + (Math.random() - 0.5) * spread;
        const nextY = THREE.MathUtils.lerp(targetPos.y + 20.5, targetPos.y + 0.2, tNext);
        const nextZ = isLast
          ? targetPos.z + (b - 1) * 0.22
          : THREE.MathUtils.lerp(prevZ, targetPos.z, 0.36) + (Math.random() - 0.5) * spread;

        _p0.set(prevX, prevY, prevZ);
        _p1.set(nextX, nextY, nextZ);
        _segMid.addVectors(_p0, _p1).multiplyScalar(0.5);
        _segDir.subVectors(_p1, _p0);
        const len = Math.max(0.05, _segDir.length());
        _segDir.multiplyScalar(1 / len);

        const segMesh = bolt.segments[s];
        segMesh.position.copy(_segMid);
        segMesh.quaternion.setFromUnitVectors(_upVec, _segDir);
        const thickness = b === 0 ? 1.85 : 1.15;
        segMesh.scale.set(thickness, len * 1.05, thickness);
        segMesh.visible = true;

        prevX = nextX;
        prevY = nextY;
        prevZ = nextZ;
      }
    }

    this.spawnHitSparks(targetPos, 'special', 0xa8e8ff);
    for (let k = 0; k < 2; k++) {
      const groundRing = this.allocRing();
      const gMat = groundRing.mesh.material as THREE.MeshBasicMaterial;
      gMat.color.setHex(k === 0 ? 0xa3e8ff : 0xf2fbff);
      groundRing.mesh.position.set(targetPos.x, targetPos.y + 0.2 + k * 0.35, targetPos.z);
      groundRing.mesh.rotation.set(-Math.PI / 2, 0, 0);
      groundRing.mesh.scale.setScalar(1.6 + k * 0.6);
      groundRing.maxLife = 0.55;
      groundRing.life = 0.55;
      groundRing.expandSpeed = 14.5 - k * 3;
      groundRing.baseOpacity = 0.96;
      gMat.opacity = 0.96;
      groundRing.mesh.visible = true;
    }
  }

  public spawnEnragedElectricSpark(pos: THREE.Vector3, radius = 2.8): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 3; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.26 + Math.random() * 0.14;
      p.life = p.maxLife;
      const ang = Math.random() * Math.PI * 2;
      const r = 0.7 + Math.random() * radius;
      p.mesh.position.set(
        pos.x + Math.cos(ang) * r,
        pos.y + 0.9 + Math.random() * 6.5,
        pos.z + Math.sin(ang) * r,
      );
      p.vel.set((Math.random() - 0.5) * 3.5, 2.2 + Math.random() * 3.0, (Math.random() - 0.5) * 3.5);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 2 === 0 ? 0xa3e8ff : 0xf4fcff);
      mat.opacity = 0.95;
      p.mesh.scale.setScalar(1.35);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnTitanTransformBurst(pos: THREE.Vector3, stage: 'buildup' | 'eruption'): void {
    const isEruption = stage === 'eruption';
    this.spawnTitanSteamBurst(
      pos,
      isEruption ? 4.4 : 2.4,
      isEruption ? 0xb4ebff : 0xa3e8ff,
      isEruption ? 28 : 12,
    );
    this.spawnBlueWhiteLightningBurst(pos, isEruption ? 7.2 : 4.2, isEruption ? 4 : 2);
    if (isEruption) {
      this.spawnHitSparks(pos, 'special', 0xa8e8ff);
    }
    const rings = isEruption ? 3 : 1;
    for (let k = 0; k < rings; k++) {
      const ring = this.allocRing();
      const mat = ring.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(k === 0 ? 0xa3e8ff : k === 1 ? 0xf2fbff : 0xffd166);
      ring.mesh.position.set(pos.x, pos.y + 0.24 + k * 0.65, pos.z);
      ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
      ring.mesh.scale.setScalar(isEruption ? 2.2 + k * 0.9 : 1.35);
      ring.maxLife = isEruption ? 0.88 : 0.44;
      ring.life = ring.maxLife;
      ring.expandSpeed = isEruption ? 21 - k * 3.5 : 11;
      ring.baseOpacity = 0.96;
      mat.opacity = 0.96;
      ring.mesh.visible = true;
    }
  }

  public spawnDefeatPuff(pos: THREE.Vector3): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 16; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.45 + Math.random() * 0.25;
      p.life = p.maxLife;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.4,
        pos.y + 0.8 + Math.random() * 0.5,
        pos.z + (Math.random() - 0.5) * 0.4,
      );
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 1.6;
      p.vel.set(Math.cos(angle) * spd, 2.2 + Math.random() * 2.0, Math.sin(angle) * spd);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 2 === 0 ? 0xf6eedb : 0xd4a359);
      mat.opacity = 0.9;
      p.mesh.scale.setScalar(1.25);
      p.mesh.visible = true;
      spawned++;
    }

    const ring = this.allocRing();
    const rMat = ring.mesh.material as THREE.MeshBasicMaterial;
    rMat.color.setHex(0xe8d9b8);
    ring.mesh.position.set(pos.x, pos.y + 0.15, pos.z);
    ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
    ring.mesh.scale.setScalar(0.8);
    ring.maxLife = 0.38;
    ring.life = 0.38;
    ring.expandSpeed = 4.5;
    ring.baseOpacity = 0.7;
    rMat.opacity = 0.7;
    ring.mesh.visible = true;
  }

  public spawnShadowExtractBurst(pos: THREE.Vector3, success: boolean, isBoss = false): void {
    const primaryHex = success ? 0x7c3aed : 0x3b2f63;
    const secondaryHex = success ? 0x2563eb : 0x1e3a8a;
    const count = isBoss ? 26 : 16;
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = (success ? 0.65 : 0.42) + Math.random() * 0.25;
      p.life = p.maxLife;
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.35 + Math.random() * (isBoss ? 1.0 : 0.55);
      p.mesh.position.set(pos.x + Math.cos(ang) * rad, pos.y + 0.25 + Math.random() * 0.6, pos.z + Math.sin(ang) * rad);
      const outSpd = success ? 1.8 + Math.random() * 2.2 : 1.1 + Math.random() * 1.4;
      p.vel.set(Math.cos(ang) * outSpd, success ? 3.8 + Math.random() * 2.4 : 1.4 + Math.random() * 1.4, Math.sin(ang) * outSpd);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 2 === 0 ? primaryHex : secondaryHex);
      mat.opacity = 0.95;
      p.mesh.scale.setScalar(isBoss ? 1.65 : 1.25);
      p.mesh.visible = true;
      spawned++;
    }

    const r1 = this.allocRing();
    const m1 = r1.mesh.material as THREE.MeshBasicMaterial;
    m1.color.setHex(primaryHex);
    r1.mesh.position.set(pos.x, pos.y + 0.14, pos.z);
    r1.mesh.rotation.set(-Math.PI / 2, 0, 0);
    r1.mesh.scale.setScalar(isBoss ? 1.4 : 0.9);
    r1.maxLife = success ? 0.55 : 0.36;
    r1.life = r1.maxLife;
    r1.expandSpeed = isBoss ? 8.5 : 5.5;
    r1.baseOpacity = 0.9;
    m1.opacity = 0.9;
    r1.mesh.visible = true;

    if (success) {
      const r2 = this.allocRing();
      const m2 = r2.mesh.material as THREE.MeshBasicMaterial;
      m2.color.setHex(secondaryHex);
      r2.mesh.position.set(pos.x, pos.y + 0.35, pos.z);
      r2.mesh.rotation.set(-Math.PI / 2, 0, 0);
      r2.mesh.scale.setScalar(0.7);
      r2.maxLife = 0.48;
      r2.life = 0.48;
      r2.expandSpeed = isBoss ? 6.8 : 4.2;
      r2.baseOpacity = 0.85;
      m2.opacity = 0.85;
      r2.mesh.visible = true;
    }
  }

  public spawnShadowSlash(pos: THREE.Vector3, yaw: number, isBoss = false): void {
    const arc = this.allocArc();
    const mat = arc.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(isBoss ? 0x9333ea : 0x3b82f6);
    arc.mesh.position.set(pos.x, pos.y + (isBoss ? 1.25 : 1.05), pos.z);
    arc.mesh.rotation.set(0.25, yaw, 0.35);
    arc.mesh.scale.setScalar(isBoss ? 1.38 : 0.95);
    arc.maxLife = 0.24;
    arc.life = 0.24;
    arc.spinSpeed = 10;
    arc.expandSpeed = 0.65;
    arc.baseOpacity = 0.82;
    mat.opacity = 0.82;
    arc.mesh.visible = true;
    this.spawnHitSparks(pos, isBoss ? 'special' : 'combo', isBoss ? 0x9333ea : 0x2563eb);
  }

  public spawnFootstepDust(
    pos: THREE.Vector3,
    isHeavy = false,
    colorHex = 0xe5d8c2,
  ): void {
    const count = isHeavy ? 6 : 3;
    let spawned = 0;
    for (let i = 0; i < this.dustPuffs.length && spawned < count; i++) {
      const d = this.dustPuffs[i];
      if (d.active) continue;
      d.active = true;
      d.maxLife = (isHeavy ? 0.42 : 0.32) + Math.random() * 0.16;
      d.life = d.maxLife;
      const ang = Math.random() * Math.PI * 2;
      const rad = isHeavy ? 0.24 : 0.14;
      d.mesh.position.set(
        pos.x + Math.cos(ang) * rad,
        pos.y + 0.06,
        pos.z + Math.sin(ang) * rad,
      );
      const outSpd = isHeavy ? 1.05 + Math.random() * 0.8 : 0.45 + Math.random() * 0.45;
      d.vel.set(Math.cos(ang) * outSpd, 0.45 + Math.random() * 0.55, Math.sin(ang) * outSpd);
      d.startScale = isHeavy ? 0.85 : 0.56;
      d.baseOpacity = isHeavy ? 0.4 : 0.26;
      const mat = d.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = d.baseOpacity;
      d.mesh.scale.setScalar(d.startScale);
      d.mesh.visible = true;
      spawned++;
    }
  }

  public spawnWallBreachDebris(
    wallPos: THREE.Vector3,
    inwardDir: THREE.Vector3,
    heavy = true,
    floorY = -40,
  ): void {
    const chunkCount = heavy ? 16 : 9;
    let spawnedChunks = 0;
    const tangentX = -inwardDir.z;
    const tangentZ = inwardDir.x;

    for (let i = 0; i < this.debrisChunks.length && spawnedChunks < chunkCount; i++) {
      const c = this.debrisChunks[i];
      if (c.active) continue;
      c.active = true;
      c.maxLife = (heavy ? 2.1 : 1.7) + Math.random() * 0.8;
      c.life = c.maxLife;
      c.floorY = floorY + 0.16;

      const lateral = (Math.random() - 0.5) * (heavy ? 4.4 : 3.2);
      const up = 0.8 + Math.random() * (heavy ? 5.6 : 4.2);
      c.mesh.position.set(
        wallPos.x + tangentX * lateral + inwardDir.x * (0.4 + Math.random() * 0.8),
        floorY + up,
        wallPos.z + tangentZ * lateral + inwardDir.z * (0.4 + Math.random() * 0.8),
      );
      const fwdSpd = (heavy ? 4.5 : 3.2) + Math.random() * (heavy ? 7.2 : 5.0);
      const sideSpd = (Math.random() - 0.5) * 4.6;
      c.vel.set(
        inwardDir.x * fwdSpd + tangentX * sideSpd,
        2.2 + Math.random() * (heavy ? 5.4 : 4.0),
        inwardDir.z * fwdSpd + tangentZ * sideSpd,
      );
      c.rotVel.set(
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9,
      );
      const base = heavy ? 0.9 + Math.random() * 1.15 : 0.65 + Math.random() * 0.8;
      c.baseScaleX = base * (0.75 + Math.random() * 0.65);
      c.baseScaleY = base * (0.65 + Math.random() * 0.6);
      c.baseScaleZ = base * (0.75 + Math.random() * 0.65);
      c.mesh.scale.set(c.baseScaleX, c.baseScaleY, c.baseScaleZ);
      (c.mesh.material as THREE.MeshStandardMaterial).opacity = 1;
      c.mesh.visible = true;
      spawnedChunks++;
    }

    // Billowing stone dust cloud from wall fracture
    const dustCount = heavy ? 14 : 8;
    let spawnedDust = 0;
    for (let i = 0; i < this.dustPuffs.length && spawnedDust < dustCount; i++) {
      const d = this.dustPuffs[i];
      if (d.active) continue;
      d.active = true;
      d.maxLife = 0.85 + Math.random() * 0.55;
      d.life = d.maxLife;
      const lat = (Math.random() - 0.5) * 3.8;
      d.mesh.position.set(
        wallPos.x + tangentX * lat + inwardDir.x * (0.7 + Math.random() * 1.2),
        floorY + 0.5 + Math.random() * 4.4,
        wallPos.z + tangentZ * lat + inwardDir.z * (0.7 + Math.random() * 1.2),
      );
      const outSpd = 1.6 + Math.random() * 3.2;
      d.vel.set(
        inwardDir.x * outSpd + (Math.random() - 0.5) * 1.5,
        0.9 + Math.random() * 1.6,
        inwardDir.z * outSpd + (Math.random() - 0.5) * 1.5,
      );
      d.startScale = heavy ? 4.2 + Math.random() * 3.0 : 2.8 + Math.random() * 2.0;
      d.baseOpacity = 0.48;
      const mat = d.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawnedDust % 2 === 0 ? 0xa39784 : 0x777168);
      mat.opacity = d.baseOpacity;
      d.mesh.scale.setScalar(d.startScale);
      d.mesh.visible = true;
      spawnedDust++;
    }

    this.spawnHitSparks(wallPos, heavy ? 'special' : 'combo', 0xff9d4a);
  }

  public spawnGiantStompDust(pos: THREE.Vector3, radius = 2.6, floorY = pos.y): void {
    let spawnedDust = 0;
    for (let i = 0; i < this.dustPuffs.length && spawnedDust < 10; i++) {
      const d = this.dustPuffs[i];
      if (d.active) continue;
      d.active = true;
      d.maxLife = 0.62 + Math.random() * 0.25;
      d.life = d.maxLife;
      const ang = (spawnedDust / 10) * Math.PI * 2 + Math.random() * 0.35;
      const rad = 0.5 + Math.random() * (radius * 0.5);
      d.mesh.position.set(pos.x + Math.cos(ang) * rad, floorY + 0.18, pos.z + Math.sin(ang) * rad);
      const spd = 2.1 + Math.random() * 2.4;
      d.vel.set(Math.cos(ang) * spd, 0.75 + Math.random() * 0.85, Math.sin(ang) * spd);
      d.startScale = 2.4 + Math.random() * 1.2;
      d.baseOpacity = 0.42;
      const mat = d.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(0xb8ab96);
      mat.opacity = d.baseOpacity;
      d.mesh.scale.setScalar(d.startScale);
      d.mesh.visible = true;
      spawnedDust++;
    }

    const ring = this.allocRing();
    const rMat = ring.mesh.material as THREE.MeshBasicMaterial;
    rMat.color.setHex(0xd69a5c);
    ring.mesh.position.set(pos.x, floorY + 0.16, pos.z);
    ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
    ring.mesh.scale.setScalar(Math.max(1.1, radius * 0.55));
    ring.maxLife = 0.48;
    ring.life = 0.48;
    ring.expandSpeed = Math.max(7.5, radius * 4.2);
    ring.baseOpacity = 0.78;
    rMat.opacity = 0.78;
    ring.mesh.visible = true;
  }

  public spawnFoundingSummonTendrils(
    pos: THREE.Vector3,
    radius = 1.9,
    heightScale = 1.0,
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.shadowTendrils.length && spawned < 10; i++) {
      const t = this.shadowTendrils[i];
      if (t.active) continue;
      t.active = true;
      t.maxLife = 1.05 + Math.random() * 0.45;
      t.life = t.maxLife;
      t.baseAngle = (spawned / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      t.baseRadius = radius * (0.45 + Math.random() * 0.62);
      t.targetHeight = (1.65 + Math.random() * 1.95) * heightScale;
      t.swaySpeed = 2.8 + Math.random() * 2.4;
      t.mesh.position.set(
        pos.x + Math.cos(t.baseAngle) * t.baseRadius,
        pos.y + 0.02,
        pos.z + Math.sin(t.baseAngle) * t.baseRadius,
      );
      t.mesh.rotation.set(
        (Math.random() - 0.5) * 0.28,
        t.baseAngle,
        (Math.random() - 0.5) * 0.28,
      );
      t.mesh.scale.set(0.85, 0.1, 0.85);
      const mat = t.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 3 === 0 ? 0x38bdf8 : spawned % 3 === 1 ? 0x7c3aed : 0x0b0e1a);
      mat.opacity = 0.88;
      t.mesh.visible = true;
      spawned++;
    }

    // Dark violet-indigo billowing shadow mist around base
    let dustCount = 0;
    for (let i = 0; i < this.dustPuffs.length && dustCount < 10; i++) {
      const d = this.dustPuffs[i];
      if (d.active) continue;
      d.active = true;
      d.maxLife = 0.78 + Math.random() * 0.35;
      d.life = d.maxLife;
      const ang = (dustCount / 10) * Math.PI * 2 + Math.random() * 0.3;
      const rad = 0.4 + Math.random() * (radius * 0.85);
      d.mesh.position.set(pos.x + Math.cos(ang) * rad, pos.y + 0.2, pos.z + Math.sin(ang) * rad);
      d.vel.set(Math.cos(ang) * 0.85, 1.35 + Math.random() * 1.4, Math.sin(ang) * 0.85);
      d.startScale = 2.6 + Math.random() * 1.4;
      d.baseOpacity = 0.52;
      const mat = d.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(dustCount % 2 === 0 ? 0x16142c : 0x311d6b);
      mat.opacity = d.baseOpacity;
      d.mesh.scale.setScalar(d.startScale);
      d.mesh.visible = true;
      dustCount++;
    }
  }

  public spawnFoundingSummonVortex(pos: THREE.Vector3, intensity = 1.0): void {
    // Swirling blue & violet concentric ground shockwaves
    for (let k = 0; k < 2; k++) {
      const ring = this.allocRing();
      const mat = ring.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(k === 0 ? 0x38bdf8 : 0x9333ea);
      ring.mesh.position.set(pos.x, pos.y + 0.16 + k * 0.24, pos.z);
      ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
      ring.mesh.scale.setScalar(1.0 + k * 0.5);
      ring.maxLife = 0.56;
      ring.life = 0.56;
      ring.expandSpeed = (8.5 + k * 3.0) * intensity;
      ring.baseOpacity = 0.92;
      mat.opacity = 0.92;
      ring.mesh.visible = true;
    }

    // Crackling blue-violet lightning around summoning seal
    this.spawnBlueWhiteLightningBurst(pos, 3.6 * intensity, Math.round(2 + intensity));

    // Upward spiraling cyan/purple shadow sparks
    let spawned = 0;
    const sparkTarget = Math.round(14 * intensity);
    for (let i = 0; i < this.sparks.length && spawned < sparkTarget; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.52 + Math.random() * 0.3;
      p.life = p.maxLife;
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.6 + Math.random() * 2.1;
      p.mesh.position.set(
        pos.x + Math.cos(ang) * rad,
        pos.y + 0.2 + Math.random() * 1.4,
        pos.z + Math.sin(ang) * rad,
      );
      p.vel.set(
        -Math.sin(ang) * 2.8 + Math.cos(ang) * 1.2,
        4.2 + Math.random() * 3.5,
        Math.cos(ang) * 2.8 + Math.sin(ang) * 1.2,
      );
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 2 === 0 ? 0x60a5fa : 0xa855f7);
      mat.opacity = 0.98;
      p.mesh.scale.setScalar(1.45);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnFoundingExtractionTendrils(
    pos: THREE.Vector3,
    radius = 2.2,
    heightScale = 1.15,
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.shadowTendrils.length && spawned < 12; i++) {
      const t = this.shadowTendrils[i];
      if (t.active) continue;
      t.active = true;
      t.maxLife = 1.15 + Math.random() * 0.45;
      t.life = t.maxLife;
      t.baseAngle = (spawned / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      t.baseRadius = radius * (0.42 + Math.random() * 0.68);
      t.targetHeight = (1.9 + Math.random() * 2.2) * heightScale;
      t.swaySpeed = 3.2 + Math.random() * 2.4;
      t.mesh.position.set(
        pos.x + Math.cos(t.baseAngle) * t.baseRadius,
        pos.y + 0.02,
        pos.z + Math.sin(t.baseAngle) * t.baseRadius,
      );
      t.mesh.rotation.set(
        (Math.random() - 0.5) * 0.25,
        t.baseAngle,
        (Math.random() - 0.5) * 0.25,
      );
      t.mesh.scale.set(0.92, 0.1, 0.92);
      const mat = t.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 3 === 0 ? 0x38bdf8 : spawned % 3 === 1 ? 0x060914 : 0x1d4ed8);
      mat.opacity = 0.92;
      t.mesh.visible = true;
      spawned++;
    }

    let dustCount = 0;
    for (let i = 0; i < this.dustPuffs.length && dustCount < 12; i++) {
      const d = this.dustPuffs[i];
      if (d.active) continue;
      d.active = true;
      d.maxLife = 0.85 + Math.random() * 0.35;
      d.life = d.maxLife;
      const ang = (dustCount / 12) * Math.PI * 2 + Math.random() * 0.3;
      const rad = 0.45 + Math.random() * (radius * 0.9);
      d.mesh.position.set(pos.x + Math.cos(ang) * rad, pos.y + 0.22, pos.z + Math.sin(ang) * rad);
      d.vel.set(Math.cos(ang) * 0.75, 1.55 + Math.random() * 1.45, Math.sin(ang) * 0.75);
      d.startScale = 2.8 + Math.random() * 1.6;
      d.baseOpacity = 0.58;
      const mat = d.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(dustCount % 2 === 0 ? 0x050814 : 0x0c3459);
      mat.opacity = d.baseOpacity;
      d.mesh.scale.setScalar(d.startScale);
      d.mesh.visible = true;
      dustCount++;
    }
  }

  public spawnFoundingExtractionVortex(pos: THREE.Vector3, intensity = 1.2): void {
    for (let k = 0; k < 2; k++) {
      const ring = this.allocRing();
      const mat = ring.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(k === 0 ? 0x38bdf8 : 0x1d4ed8);
      ring.mesh.position.set(pos.x, pos.y + 0.16 + k * 0.26, pos.z);
      ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
      ring.mesh.scale.setScalar(1.2 + k * 0.55);
      ring.maxLife = 0.58;
      ring.life = 0.58;
      ring.expandSpeed = (9.2 + k * 3.4) * intensity;
      ring.baseOpacity = 0.94;
      mat.opacity = 0.94;
      ring.mesh.visible = true;
    }

    this.spawnBlueWhiteLightningBurst(pos, 4.2 * intensity, Math.round(2 + intensity));

    let spawned = 0;
    const sparkTarget = Math.round(16 * intensity);
    for (let i = 0; i < this.sparks.length && spawned < sparkTarget; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.56 + Math.random() * 0.3;
      p.life = p.maxLife;
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.5 + Math.random() * 2.4;
      p.mesh.position.set(
        pos.x + Math.cos(ang) * rad,
        pos.y + 0.25 + Math.random() * 1.6,
        pos.z + Math.sin(ang) * rad,
      );
      p.vel.set(
        -Math.sin(ang) * 3.2 + Math.cos(ang) * 1.1,
        4.6 + Math.random() * 3.8,
        Math.cos(ang) * 3.2 + Math.sin(ang) * 1.1,
      );
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 3 === 0 ? 0xa5f3fc : spawned % 3 === 1 ? 0x38bdf8 : 0x1e40af);
      mat.opacity = 0.98;
      p.mesh.scale.setScalar(1.55);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnFoundingSummonScreamShockwave(pos: THREE.Vector3): void {
    // Ground-cracking radial waves & dramatic blue-violet discharge
    for (let k = 0; k < 3; k++) {
      const ring = this.allocRing();
      const mat = ring.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(k === 0 ? 0xa5f3fc : k === 1 ? 0x60a5fa : 0xa855f7);
      ring.mesh.position.set(pos.x, pos.y + 0.18 + k * 0.45, pos.z);
      ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
      ring.mesh.scale.setScalar(1.8 + k * 0.75);
      ring.maxLife = 0.85;
      ring.life = 0.85;
      ring.expandSpeed = 19 - k * 3.2;
      ring.baseOpacity = 0.96;
      mat.opacity = 0.96;
      ring.mesh.visible = true;
    }

    this.spawnBlueWhiteLightningBurst(pos, 5.2, 4);
    this.spawnFoundingSummonTendrils(pos, 2.4, 1.35);

    // Fractured floor stone chunks bursting outward from Founding Titan emergence
    let spawnedChunks = 0;
    for (let i = 0; i < this.debrisChunks.length && spawnedChunks < 12; i++) {
      const c = this.debrisChunks[i];
      if (c.active) continue;
      c.active = true;
      c.maxLife = 1.45 + Math.random() * 0.55;
      c.life = c.maxLife;
      c.floorY = pos.y + 0.12;
      const ang = (spawnedChunks / 12) * Math.PI * 2 + Math.random() * 0.25;
      const rad = 0.8 + Math.random() * 1.4;
      c.mesh.position.set(pos.x + Math.cos(ang) * rad, pos.y + 0.35, pos.z + Math.sin(ang) * rad);
      const outSpd = 2.6 + Math.random() * 4.2;
      c.vel.set(Math.cos(ang) * outSpd, 3.8 + Math.random() * 3.8, Math.sin(ang) * outSpd);
      c.rotVel.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      const s = 0.55 + Math.random() * 0.6;
      c.baseScaleX = s;
      c.baseScaleY = s * 0.72;
      c.baseScaleZ = s;
      c.mesh.scale.set(c.baseScaleX, c.baseScaleY, c.baseScaleZ);
      (c.mesh.material as THREE.MeshStandardMaterial).opacity = 1;
      c.mesh.visible = true;
      spawnedChunks++;
    }
  }

  public spawnSprintAirStreak(pos: THREE.Vector3, yaw: number): void {
    for (let i = 0; i < this.airStreaks.length; i++) {
      const s = this.airStreaks[i];
      if (s.active) continue;
      s.active = true;
      s.maxLife = 0.22;
      s.life = 0.22;
      s.baseOpacity = 0.24;
      const side = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.22);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      s.mesh.position.set(
        pos.x + rightX * side - fwdX * 0.15,
        pos.y + 0.68 + Math.random() * 0.72,
        pos.z + rightZ * side - fwdZ * 0.15,
      );
      s.mesh.rotation.set(0, yaw, 0);
      s.mesh.scale.set(1, 1, 0.85 + Math.random() * 0.5);
      s.vel.set(-fwdX * 3.8, 0.18, -fwdZ * 3.8);
      const mat = s.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = s.baseOpacity;
      s.mesh.visible = true;
      break;
    }
  }

  public spawnAreaTelegraph(pos: THREE.Vector3, radius: number, colorHex = 0xff4d6d): void {
    for (let k = 0; k < 2; k++) {
      const ring = this.allocRing();
      const mat = ring.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      ring.mesh.position.set(pos.x, pos.y + 0.12 + k * 0.08, pos.z);
      ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
      const startScale = Math.max(1.2, radius * (0.45 + k * 0.25));
      ring.mesh.scale.setScalar(startScale);
      ring.maxLife = 0.56;
      ring.life = 0.56;
      ring.expandSpeed = Math.max(3.2, (radius * 1.15 - startScale) * 1.85);
      ring.baseOpacity = k === 0 ? 0.9 : 0.58;
      mat.opacity = ring.baseOpacity;
      ring.mesh.visible = true;
    }
  }

  public spawnRescueTransformBurst(pos: THREE.Vector3): void {
    this.spawnHitSparks(pos, 'special', 0x38bdf8);
    for (let k = 0; k < 3; k++) {
      const ring = this.allocRing();
      const mat = ring.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(k === 0 ? 0x0f172a : k === 1 ? 0x7c3aed : 0x38bdf8);
      ring.mesh.position.set(pos.x, pos.y + 0.25 + k * 0.35, pos.z);
      ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
      ring.mesh.scale.setScalar(1.0 + k * 0.45);
      ring.maxLife = 0.62;
      ring.life = 0.62;
      ring.expandSpeed = 11.5 - k * 2.2;
      ring.baseOpacity = 0.92;
      mat.opacity = 0.92;
      ring.mesh.visible = true;
    }
    this.spawnFoundingSummonTendrils(pos, 1.5, 0.95);
  }

  public spawnRescueFlightTrail(pos: THREE.Vector3): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 4; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.42 + Math.random() * 0.2;
      p.life = p.maxLife;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 1.1,
        pos.y + (Math.random() - 0.5) * 0.65,
        pos.z + (Math.random() - 0.5) * 1.1,
      );
      p.vel.set((Math.random() - 0.5) * 1.4, -0.8 - Math.random() * 1.1, (Math.random() - 0.5) * 1.4);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 2 === 0 ? 0x6d28d9 : 0x38bdf8);
      mat.opacity = 0.85;
      p.mesh.scale.setScalar(1.35);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnShadowHealingAura(pos: THREE.Vector3): void {
    for (let k = 0; k < 2; k++) {
      const ring = this.allocRing();
      const mat = ring.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(k === 0 ? 0x38bdf8 : 0x8b5cf6);
      ring.mesh.position.set(pos.x, pos.y + 0.14 + k * 0.4, pos.z);
      ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
      ring.mesh.scale.setScalar(1.0 + k * 0.35);
      ring.maxLife = 0.72;
      ring.life = 0.72;
      ring.expandSpeed = 4.6 + k * 1.8;
      ring.baseOpacity = 0.86;
      mat.opacity = 0.86;
      ring.mesh.visible = true;
    }

    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 8; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.75 + Math.random() * 0.3;
      p.life = p.maxLife;
      const ang = (spawned / 8) * Math.PI * 2 + Math.random() * 0.4;
      const r = 0.55 + Math.random() * 0.85;
      p.mesh.position.set(pos.x + Math.cos(ang) * r, pos.y + 0.2, pos.z + Math.sin(ang) * r);
      p.vel.set(-Math.sin(ang) * 0.65, 3.6 + Math.random() * 1.8, Math.cos(ang) * 0.65);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 3 === 0 ? 0x22d3ee : spawned % 3 === 1 ? 0x8b5cf6 : 0xe0f2fe);
      mat.opacity = 0.95;
      p.mesh.scale.setScalar(1.25);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnDistantBattleBeacon(pos: THREE.Vector3): void {
    this.spawnBlueWhiteLightningBurst(pos, 7.2, 2);
    const ring = this.allocRing();
    const mat = ring.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(0x38bdf8);
    ring.mesh.position.set(pos.x, pos.y + 0.5, pos.z);
    ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
    ring.mesh.scale.setScalar(3.5);
    ring.maxLife = 0.75;
    ring.life = 0.75;
    ring.expandSpeed = 16;
    ring.baseOpacity = 0.75;
    mat.opacity = 0.75;
    ring.mesh.visible = true;
  }

  public spawnBrooksSwordIgnite(bladePos: THREE.Vector3): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 18; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.36 + Math.random() * 0.24;
      p.life = p.maxLife;
      const a = (spawned / 18) * Math.PI * 2 + Math.random() * 0.35;
      p.mesh.position.set(
        bladePos.x + Math.cos(a) * 0.16,
        bladePos.y + (Math.random() - 0.5) * 0.32,
        bladePos.z + Math.sin(a) * 0.16,
      );
      p.vel.set(
        Math.cos(a) * (1.2 + Math.random() * 1.8),
        2.4 + Math.random() * 3.1,
        Math.sin(a) * (1.2 + Math.random() * 1.8),
      );
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(spawned % 3 === 0 ? 0xffdf6a : spawned % 3 === 1 ? 0xff6218 : 0xff2808);
      mat.opacity = 1;
      p.mesh.scale.setScalar(1.3 + Math.random() * 0.4);
      p.mesh.visible = true;
      spawned++;
    }

    const ring = this.allocRing();
    const rMat = ring.mesh.material as THREE.MeshBasicMaterial;
    rMat.color.setHex(0xff6b1a);
    ring.mesh.position.copy(bladePos);
    ring.mesh.rotation.set(Math.PI * 0.35, Math.random() * Math.PI, 0);
    ring.mesh.scale.setScalar(0.38);
    ring.maxLife = 0.32;
    ring.life = 0.32;
    ring.expandSpeed = 4.8;
    ring.baseOpacity = 0.92;
    rMat.opacity = 0.92;
    ring.mesh.visible = true;
  }

  public spawnBrooksFireImpact(pos: THREE.Vector3): void {
    this.spawnHitSparks(pos, 'special', 0xff6a16);

    const fireColors = [0xff2a08, 0xff7818, 0xffdf68];
    for (let k = 0; k < 3; k++) {
      const ring = this.allocRing();
      const mat = ring.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(fireColors[k]);
      ring.mesh.position.set(pos.x, pos.y + 0.18 + k * 0.28, pos.z);
      ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
      ring.mesh.scale.setScalar(0.9 + k * 0.45);
      ring.maxLife = 0.44 + k * 0.08;
      ring.life = ring.maxLife;
      ring.expandSpeed = 12.5 - k * 2.2;
      ring.baseOpacity = 0.96 - k * 0.12;
      mat.opacity = ring.baseOpacity;
      ring.mesh.visible = true;
    }

    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 28; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.42 + Math.random() * 0.32;
      p.life = p.maxLife;
      const a = Math.random() * Math.PI * 2;
      const spd = 4.2 + Math.random() * 6.5;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.55,
        pos.y + 0.65 + Math.random() * 0.9,
        pos.z + (Math.random() - 0.5) * 0.55,
      );
      p.vel.set(Math.cos(a) * spd, 2.8 + Math.random() * 5.2, Math.sin(a) * spd);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(fireColors[spawned % 3]);
      mat.opacity = 1;
      p.mesh.scale.setScalar(1.65 + Math.random() * 0.65);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public updateAmbientDust(playerPos: THREE.Vector3, elapsed: number, delta: number): void {
    const arr = this.ambientPosAttr.array as Float32Array;
    for (let i = 0; i < this.ambientMotes.length; i++) {
      const m = this.ambientMotes[i];
      const t = elapsed * m.speed + m.phase;
      m.relPos.y += delta * 0.08;
      if (m.relPos.y > 2.45) {
        m.relPos.y = 0.22;
      }
      const idx = i * 3;
      arr[idx] = playerPos.x + m.relPos.x + Math.sin(t) * 0.35;
      arr[idx + 1] = playerPos.y + m.relPos.y + Math.cos(t * 1.3) * 0.14;
      arr[idx + 2] = playerPos.z + m.relPos.z + Math.cos(t * 0.85) * 0.35;
    }
    this.ambientPosAttr.needsUpdate = true;
  }

  public update(delta: number): void {
    for (let i = 0; i < this.arcs.length; i++) {
      const a = this.arcs[i];
      if (a.life <= 0) continue;
      a.life -= delta;
      if (a.life <= 0) {
        a.mesh.visible = false;
        continue;
      }
      const ratio = a.life / a.maxLife;
      a.mesh.rotation.y += a.spinSpeed * delta;
      a.mesh.scale.addScalar(a.expandSpeed * delta);
      (a.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * a.baseOpacity;
    }

    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (r.life <= 0) continue;
      r.life -= delta;
      if (r.life <= 0) {
        r.mesh.visible = false;
        continue;
      }
      const ratio = r.life / r.maxLife;
      r.mesh.scale.addScalar(r.expandSpeed * delta);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * r.baseOpacity;
    }

    for (let i = 0; i < this.lances.length; i++) {
      const l = this.lances[i];
      if (l.life <= 0) continue;
      l.life -= delta;
      if (l.life <= 0) {
        l.mesh.visible = false;
        continue;
      }
      const ratio = l.life / l.maxLife;
      const mat = l.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = ratio * l.baseOpacity;
      l.mesh.scale.z += 5.5 * delta;
      l.mesh.scale.x = Math.max(0.25, l.mesh.scale.x - 1.4 * delta);
      l.mesh.scale.y = Math.max(0.25, l.mesh.scale.y - 1.4 * delta);
    }

    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (b.life <= 0) continue;
      b.life -= delta;
      if (b.life <= 0) {
        for (let s = 0; s < b.segments.length; s++) {
          b.segments[s].visible = false;
        }
        continue;
      }
      const ratio = b.life / b.maxLife;
      // Subtle high-frequency flicker on lightning bolt opacity
      b.mat.opacity = ratio * (0.75 + Math.sin(b.life * 80) * 0.25);
    }

    for (let i = 0; i < this.sparks.length; i++) {
      const p = this.sparks[i];
      if (!p.active) continue;
      p.life -= delta;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 9.8 * delta;
      p.mesh.position.addScaledVector(p.vel, delta);
      const ratio = p.life / p.maxLife;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
      p.mesh.scale.setScalar(ratio);
    }

    for (let i = 0; i < this.dustPuffs.length; i++) {
      const d = this.dustPuffs[i];
      if (!d.active) continue;
      d.life -= delta;
      if (d.life <= 0) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      d.vel.multiplyScalar(Math.max(0, 1 - delta * 4.2));
      d.mesh.position.addScaledVector(d.vel, delta);
      const ratio = d.life / d.maxLife;
      const expand = d.startScale * (1 + (1 - ratio) * 1.45);
      d.mesh.scale.setScalar(expand);
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * d.baseOpacity;
    }

    for (let i = 0; i < this.airStreaks.length; i++) {
      const s = this.airStreaks[i];
      if (!s.active) continue;
      s.life -= delta;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.mesh.position.addScaledVector(s.vel, delta);
      const ratio = s.life / s.maxLife;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * s.baseOpacity;
    }

    for (let i = 0; i < this.debrisChunks.length; i++) {
      const c = this.debrisChunks[i];
      if (!c.active) continue;
      c.life -= delta;
      if (c.life <= 0) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.vel.y -= 18.5 * delta;
      c.mesh.position.addScaledVector(c.vel, delta);
      if (c.mesh.position.y < c.floorY) {
        c.mesh.position.y = c.floorY;
        if (Math.abs(c.vel.y) > 1.4) {
          c.vel.y = -c.vel.y * 0.28;
        } else {
          c.vel.y = 0;
        }
        c.vel.x *= Math.max(0, 1 - delta * 6.5);
        c.vel.z *= Math.max(0, 1 - delta * 6.5);
        c.rotVel.multiplyScalar(Math.max(0, 1 - delta * 6.5));
      }
      c.mesh.rotation.x += c.rotVel.x * delta;
      c.mesh.rotation.y += c.rotVel.y * delta;
      c.mesh.rotation.z += c.rotVel.z * delta;
      const ratio = Math.min(1, (c.life / c.maxLife) * 2.4);
      (c.mesh.material as THREE.MeshStandardMaterial).opacity = ratio;
    }

    for (let i = 0; i < this.shadowTendrils.length; i++) {
      const t = this.shadowTendrils[i];
      if (!t.active) continue;
      t.life -= delta;
      if (t.life <= 0) {
        t.active = false;
        t.mesh.visible = false;
        continue;
      }
      const p = 1 - t.life / t.maxLife;
      const surge = p < 0.28 ? p / 0.28 : 1 - (p - 0.28) / 0.72;
      const h = Math.max(0.08, t.targetHeight * surge);
      t.mesh.scale.set(0.95 - p * 0.3, h, 0.95 - p * 0.3);
      t.mesh.rotation.x = Math.sin(p * Math.PI * t.swaySpeed) * 0.22;
      t.mesh.rotation.z = Math.cos(p * Math.PI * t.swaySpeed) * 0.22;
      (t.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.92, surge * 1.15);
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
