import * as THREE from 'three';
import type {
  CustomAssetSpec,
  CustomBuildingSpec,
  CustomEnemySpec,
  CustomMapData,
  CustomNpcSpec,
  CustomQuestSpec,
} from '../types/collab';
import type {
  ActivePromptInfo,
  CityMission,
  NpcDialogueData,
  NpcHealthBarSnapshot,
  SpeechBubbleSnapshot,
} from '../types/game';
import type { MaterialLibrary } from './materials';
import type { CollisionWorld } from './physics';
import { createSignTexture } from './textures';

interface RuntimeShopAnchor {
  spec: CustomBuildingSpec;
  promptPos: THREE.Vector3;
}

interface RuntimeNpc {
  spec: CustomNpcSpec;
  root: THREE.Group;
  head: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  speechTimer: number;
}

export interface RuntimeEnemy {
  spec: CustomEnemySpec;
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  pos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  state: 'patrol' | 'chase' | 'windup' | 'defeated';
  stateTimer: number;
  attackCooldown: number;
  hitFlashTimer: number;
  respawnTimer: number;
  patrolAngle: number;
  bodyMat: THREE.MeshStandardMaterial;
}

function parseHexColor(hex: string | undefined, fallback: number): number {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return Number.parseInt(cleaned, 16);
}

export class CustomMapRuntime {
  public readonly root = new THREE.Group();
  private mapData: CustomMapData | null = null;
  private readonly materials: MaterialLibrary;
  private readonly physics: CollisionWorld;

  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private texs: THREE.Texture[] = [];

  private shops: RuntimeShopAnchor[] = [];
  private npcs: RuntimeNpc[] = [];
  public enemies: RuntimeEnemy[] = [];
  private quests: CustomQuestSpec[] = [];

  private customEnemyKills = 0;
  private visitedQuestIds = new Set<string>();

  constructor(materials: MaterialLibrary, physics: CollisionWorld) {
    this.materials = materials;
    this.physics = physics;
  }

  private regGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private regMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private regTex<T extends THREE.Texture>(t: T): T {
    this.texs.push(t);
    return t;
  }

  public getMapData(): CustomMapData | null {
    return this.mapData;
  }

  public clear(): void {
    this.physics.removeBoxesByTag('custom-map');
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    this.geos = [];
    this.mats = [];
    this.texs = [];
    this.shops = [];
    this.npcs = [];
    this.enemies = [];
    this.quests = [];
    this.mapData = null;
  }

  public applyMapData(data: CustomMapData | null): void {
    this.clear();
    if (!data) return;
    this.mapData = data;
    this.quests = Array.isArray(data.quests) ? [...data.quests] : [];

    for (const b of data.buildings ?? []) {
      this.spawnBuilding(b);
    }
    for (const n of data.npcs ?? []) {
      this.spawnNpc(n);
    }
    for (const e of data.enemies ?? []) {
      this.spawnEnemy(e);
    }
    for (const a of data.assets ?? []) {
      this.spawnAsset(a);
    }
  }

  private spawnBuilding(spec: CustomBuildingSpec): void {
    const g = new THREE.Group();
    g.position.set(spec.x, spec.y, spec.z);
    const rotY =
      spec.facing === 'N'
        ? Math.PI
        : spec.facing === 'E'
          ? Math.PI / 2
          : spec.facing === 'W'
            ? -Math.PI / 2
            : 0;
    g.rotation.y = rotY;
    this.root.add(g);

    const w = Math.max(3, Math.min(22, spec.width || 7));
    const h = Math.max(2.6, Math.min(18, spec.height || 4.4));
    const d = Math.max(3, Math.min(22, spec.depth || 6));

    const mainColor = parseHexColor(spec.colorHex, 0xd8cab2);
    const wallMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: mainColor,
        roughness: spec.style === 'modern_glass' ? 0.28 : 0.85,
        metalness: spec.style === 'modern_glass' ? 0.35 : 0.04,
      }),
    );
    const trimMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: spec.style === 'damascus_ablaq' ? 0x3b3530 : 0xd4a359,
        roughness: 0.72,
        metalness: 0.12,
      }),
    );

    // Base plinth
    const base = new THREE.Mesh(
      this.regGeo(new THREE.BoxGeometry(w + 0.4, 0.3, d + 0.4)),
      this.materials.limestoneTrim,
    );
    base.position.y = 0.15;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    // Main structure body
    const body = new THREE.Mesh(this.regGeo(new THREE.BoxGeometry(w, h, d)), wallMat);
    body.position.y = 0.3 + h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Damascus Ablaq stripe or Aleppo cornice
    const stripe = new THREE.Mesh(
      this.regGeo(new THREE.BoxGeometry(w + 0.14, 0.34, d + 0.14)),
      trimMat,
    );
    stripe.position.y = 0.3 + h * 0.55;
    g.add(stripe);

    const cornice = new THREE.Mesh(
      this.regGeo(new THREE.BoxGeometry(w + 0.28, 0.26, d + 0.28)),
      this.materials.limestoneTrim,
    );
    cornice.position.y = 0.3 + h + 0.1;
    g.add(cornice);

    // Front Doorway & Lanterns on +Z local face
    const doorMesh = new THREE.Mesh(
      this.regGeo(new THREE.BoxGeometry(1.8, 2.5, 0.18)),
      this.materials.woodDark,
    );
    doorMesh.position.set(0, 1.55, d * 0.5 + 0.05);
    g.add(doorMesh);

    const signTex = this.regTex(
      createSignTexture(
        spec.signTextAr || spec.nameAr,
        spec.subtitleAr || (spec.kind === 'shop' ? 'متجر مخصص' : 'مبنى مضاف'),
        '#1b1611',
        '#e8be74',
      ),
    );
    const signMat = this.regMat(
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }),
    );
    const signPlane = new THREE.Mesh(
      this.regGeo(new THREE.PlaneGeometry(Math.min(w - 0.8, 3.8), 0.9)),
      signMat,
    );
    signPlane.position.set(0, 3.35, d * 0.5 + 0.12);
    g.add(signPlane);

    // Collider (rotated bounding extent)
    const worldW = spec.facing === 'E' || spec.facing === 'W' ? d : w;
    const worldD = spec.facing === 'E' || spec.facing === 'W' ? w : d;
    this.physics.addCenteredBox(
      spec.x,
      spec.y + h * 0.5,
      spec.z,
      worldW + 0.2,
      h + 0.6,
      worldD + 0.2,
      'solid',
      'stone',
      'custom-map',
    );

    if (spec.kind === 'shop') {
      const localPrompt = new THREE.Vector3(0, 0, d * 0.5 + 1.85);
      localPrompt.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      localPrompt.add(new THREE.Vector3(spec.x, spec.y, spec.z));
      this.shops.push({
        spec,
        promptPos: localPrompt,
      });
    }
  }

  private spawnNpc(spec: CustomNpcSpec): void {
    const root = new THREE.Group();
    root.position.set(spec.x, spec.y, spec.z);
    root.rotation.y = spec.yaw || 0;
    this.root.add(root);

    const skinMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xc99c7a, roughness: 0.58 }),
    );
    const shirtMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: parseHexColor(spec.shirtHex, 0x3b6359),
        roughness: 0.8,
      }),
    );
    const pantsMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: parseHexColor(spec.pantsHex, 0x262930),
        roughness: 0.85,
      }),
    );
    const headMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: spec.headwear === 'keffiyeh' ? 0xf2ece1 : 0x1f1c19,
        roughness: 0.78,
      }),
    );

    // Legs
    for (const sx of [-0.1, 0.1]) {
      const leg = new THREE.Mesh(
        this.regGeo(new THREE.CylinderGeometry(0.065, 0.055, 0.78, 10)),
        pantsMat,
      );
      leg.position.set(sx, 0.39, 0);
      leg.castShadow = true;
      root.add(leg);
    }

    // Torso
    const torso = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.18, 0.15, 0.54, 12)),
      shirtMat,
    );
    torso.position.y = 1.04;
    torso.castShadow = true;
    root.add(torso);

    // Arms
    for (const sx of [-0.23, 0.23]) {
      const arm = new THREE.Mesh(
        this.regGeo(new THREE.CylinderGeometry(0.048, 0.04, 0.48, 8)),
        shirtMat,
      );
      arm.position.set(sx, 1.02, 0);
      arm.castShadow = true;
      root.add(arm);
    }

    // Head group
    const head = new THREE.Group();
    head.position.set(0, 1.44, 0);
    root.add(head);

    const skull = new THREE.Mesh(this.regGeo(new THREE.SphereGeometry(0.125, 14, 12)), skinMat);
    skull.castShadow = true;
    head.add(skull);

    const cap = new THREE.Mesh(
      this.regGeo(new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      headMat,
    );
    cap.position.y = 0.02;
    head.add(cap);

    this.physics.addCenteredBox(
      spec.x,
      spec.y + 0.9,
      spec.z,
      0.55,
      1.8,
      0.55,
      'solid',
      'stone',
      'custom-map',
    );

    this.npcs.push({
      spec,
      root,
      head,
      pos: new THREE.Vector3(spec.x, spec.y, spec.z),
      yaw: spec.yaw || 0,
      speechTimer: 2 + Math.random() * 6,
    });
  }

  private spawnEnemy(spec: CustomEnemySpec): void {
    const root = new THREE.Group();
    root.position.set(spec.x, spec.y, spec.z);
    this.root.add(root);

    const armorColor = parseHexColor(spec.armorHex, 0x732924);
    const bodyMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: armorColor,
        roughness: 0.5,
        metalness: 0.3,
      }),
    );
    const darkMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x1e1d1b, roughness: 0.8 }),
    );
    const bladeMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8dee6,
        roughness: 0.22,
        metalness: 0.88,
      }),
    );

    for (const sx of [-0.11, 0.11]) {
      const leg = new THREE.Mesh(
        this.regGeo(new THREE.CylinderGeometry(0.072, 0.058, 0.82, 10)),
        darkMat,
      );
      leg.position.set(sx, 0.41, 0);
      leg.castShadow = true;
      root.add(leg);
    }

    const torso = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.21, 0.17, 0.58, 12)),
      bodyMat,
    );
    torso.position.y = 1.08;
    torso.castShadow = true;
    root.add(torso);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.26, 1.3, 0);
    root.add(leftArm);
    const lArmMesh = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.05, 0.044, 0.5, 8)),
      bodyMat,
    );
    lArmMesh.position.y = -0.22;
    leftArm.add(lArmMesh);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.26, 1.3, 0);
    root.add(rightArm);
    const rArmMesh = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.05, 0.044, 0.5, 8)),
      bodyMat,
    );
    rArmMesh.position.y = -0.22;
    rightArm.add(rArmMesh);

    const swordBlade = new THREE.Mesh(
      this.regGeo(new THREE.BoxGeometry(0.04, 0.08, 0.85)),
      bladeMat,
    );
    swordBlade.position.set(0, -0.44, 0.42);
    rightArm.add(swordBlade);

    const helm = new THREE.Mesh(
      this.regGeo(new THREE.SphereGeometry(0.14, 14, 12)),
      bodyMat,
    );
    helm.position.y = 1.52;
    helm.castShadow = true;
    root.add(helm);

    this.enemies.push({
      spec,
      root,
      leftArm,
      rightArm,
      pos: new THREE.Vector3(spec.x, spec.y, spec.z),
      spawnPos: new THREE.Vector3(spec.x, spec.y, spec.z),
      yaw: 0,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      state: 'patrol',
      stateTimer: 0,
      attackCooldown: 0,
      hitFlashTimer: 0,
      respawnTimer: 0,
      patrolAngle: Math.random() * Math.PI * 2,
      bodyMat,
    });
  }

  private spawnAsset(spec: CustomAssetSpec): void {
    const g = new THREE.Group();
    g.position.set(spec.x, spec.y, spec.z);
    g.rotation.y = spec.rotY || 0;
    const sc = Math.max(0.4, Math.min(3.0, spec.scale || 1));
    g.scale.setScalar(sc);
    this.root.add(g);

    const accent = parseHexColor(spec.colorHex, 0xd4a359);
    const accentMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: accent, roughness: 0.72, metalness: 0.12 }),
    );

    if (spec.assetKind === 'olive_tree' || spec.assetKind === 'cypress_tree') {
      const trunk = new THREE.Mesh(
        this.regGeo(new THREE.CylinderGeometry(0.16, 0.24, 1.8, 8)),
        this.materials.woodDark,
      );
      trunk.position.y = 0.9;
      trunk.castShadow = true;
      g.add(trunk);

      const leafMat = this.regMat(
        new THREE.MeshStandardMaterial({
          color: spec.assetKind === 'olive_tree' ? 0x5c7548 : 0x2c4f37,
          roughness: 0.9,
        }),
      );
      const canopyGeo =
        spec.assetKind === 'olive_tree'
          ? this.regGeo(new THREE.DodecahedronGeometry(1.15, 1))
          : this.regGeo(new THREE.ConeGeometry(0.85, 3.2, 9));
      const canopy = new THREE.Mesh(canopyGeo, leafMat);
      canopy.position.y = spec.assetKind === 'olive_tree' ? 2.4 : 3.0;
      canopy.castShadow = true;
      g.add(canopy);
      this.physics.addCenteredBox(spec.x, spec.y + 1, spec.z, 0.8 * sc, 2.2 * sc, 0.8 * sc, 'solid', 'wood', 'custom-map');
    } else if (spec.assetKind === 'stone_arch') {
      for (const sx of [-1.6, 1.6]) {
        const pillar = new THREE.Mesh(
          this.regGeo(new THREE.BoxGeometry(0.65, 3.6, 0.65)),
          this.materials.limestoneTrim,
        );
        pillar.position.set(sx, 1.8, 0);
        pillar.castShadow = true;
        g.add(pillar);
        this.physics.addCenteredBox(spec.x + sx * sc, spec.y + 1.8 * sc, spec.z, 0.7 * sc, 3.6 * sc, 0.7 * sc, 'solid', 'stone', 'custom-map');
      }
      const lintel = new THREE.Mesh(
        this.regGeo(new THREE.BoxGeometry(4.1, 0.65, 0.75)),
        this.materials.limestoneTrim,
      );
      lintel.position.set(0, 3.8, 0);
      lintel.castShadow = true;
      g.add(lintel);
    } else if (spec.assetKind === 'lantern_post') {
      const post = new THREE.Mesh(
        this.regGeo(new THREE.CylinderGeometry(0.07, 0.1, 3.2, 8)),
        this.materials.wroughtIron,
      );
      post.position.y = 1.6;
      post.castShadow = true;
      g.add(post);
      const lampMat = this.regMat(
        new THREE.MeshStandardMaterial({
          color: 0xffe4ad,
          emissive: 0xffad42,
          emissiveIntensity: 1.5,
        }),
      );
      const lamp = new THREE.Mesh(this.regGeo(new THREE.OctahedronGeometry(0.24, 0)), lampMat);
      lamp.position.y = 3.32;
      g.add(lamp);
      this.physics.addCenteredBox(spec.x, spec.y + 1.5, spec.z, 0.35 * sc, 3.0 * sc, 0.35 * sc, 'solid', 'stone', 'custom-map');
    } else if (spec.assetKind === 'market_stall') {
      const counter = new THREE.Mesh(
        this.regGeo(new THREE.BoxGeometry(2.6, 0.95, 1.3)),
        this.materials.woodDark,
      );
      counter.position.y = 0.48;
      counter.castShadow = true;
      g.add(counter);
      const canopy = new THREE.Mesh(
        this.regGeo(new THREE.BoxGeometry(2.9, 0.15, 1.7)),
        accentMat,
      );
      canopy.position.y = 2.45;
      canopy.rotation.x = 0.12;
      g.add(canopy);
      this.physics.addCenteredBox(spec.x, spec.y + 0.6, spec.z, 2.6 * sc, 1.3 * sc, 1.4 * sc, 'solid', 'wood', 'custom-map');
    } else if (spec.assetKind === 'fountain_basin') {
      const basin = new THREE.Mesh(
        this.regGeo(new THREE.CylinderGeometry(1.7, 1.9, 0.6, 8)),
        this.materials.limestoneTrim,
      );
      basin.position.y = 0.3;
      basin.castShadow = true;
      g.add(basin);
      const water = new THREE.Mesh(
        this.regGeo(new THREE.CylinderGeometry(1.4, 1.4, 0.62, 8)),
        this.materials.water,
      );
      water.position.y = 0.32;
      g.add(water);
      this.physics.addCenteredBox(spec.x, spec.y + 0.4, spec.z, 3.2 * sc, 0.8 * sc, 3.2 * sc, 'solid', 'stone', 'custom-map');
    } else if (spec.assetKind === 'banner_pillar') {
      const pillar = new THREE.Mesh(
        this.regGeo(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 10)),
        this.materials.limestoneTrim,
      );
      pillar.position.y = 1.8;
      g.add(pillar);
      const flag = new THREE.Mesh(
        this.regGeo(new THREE.BoxGeometry(0.95, 1.5, 0.06)),
        accentMat,
      );
      flag.position.set(0.55, 2.75, 0);
      g.add(flag);
      this.physics.addCenteredBox(spec.x, spec.y + 1.5, spec.z, 0.5 * sc, 3.0 * sc, 0.5 * sc, 'solid', 'stone', 'custom-map');
    } else {
      // supply_crate
      const crate = new THREE.Mesh(
        this.regGeo(new THREE.BoxGeometry(1.1, 1.0, 1.1)),
        this.materials.woodDark,
      );
      crate.position.y = 0.5;
      crate.castShadow = true;
      g.add(crate);
      const band = new THREE.Mesh(
        this.regGeo(new THREE.BoxGeometry(1.14, 0.14, 1.14)),
        accentMat,
      );
      band.position.y = 0.52;
      g.add(band);
      this.physics.addCenteredBox(spec.x, spec.y + 0.5, spec.z, 1.1 * sc, 1.0 * sc, 1.1 * sc, 'solid', 'wood', 'custom-map');
    }
  }

  public update(
    delta: number,
    playerPos: THREE.Vector3,
    isPlaying: boolean,
    onEnemyAttackPlayer: (dmg: number, reasonAr: string) => void,
  ): void {
    if (!this.mapData) return;

    // Check coordinate quest proximity
    for (const q of this.quests) {
      if (
        q.objectiveType === 'visit_coord' &&
        typeof q.targetX === 'number' &&
        typeof q.targetZ === 'number'
      ) {
        const d = Math.hypot(playerPos.x - q.targetX, playerPos.z - q.targetZ);
        if (d <= Math.max(4, q.targetValue || 6)) {
          this.visitedQuestIds.add(q.id);
        }
      }
    }

    // Update custom NPCs subtle look-at when player is nearby
    for (const npc of this.npcs) {
      const dx = playerPos.x - npc.pos.x;
      const dz = playerPos.z - npc.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 6.0) {
        const targetYaw = Math.atan2(dx, dz);
        npc.root.rotation.y += (targetYaw - npc.root.rotation.y) * Math.min(1, delta * 4);
      } else {
        npc.root.rotation.y += (npc.yaw - npc.root.rotation.y) * Math.min(1, delta * 2);
      }
    }

    // Update custom Enemies AI
    for (const enemy of this.enemies) {
      if (enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - delta);
        enemy.bodyMat.emissive.setHex(enemy.hitFlashTimer > 0 ? 0xff4433 : 0x000000);
        enemy.bodyMat.emissiveIntensity = enemy.hitFlashTimer > 0 ? 0.85 : 0;
      }

      if (enemy.state === 'defeated') {
        enemy.respawnTimer -= delta;
        if (enemy.respawnTimer <= 0) {
          enemy.state = 'patrol';
          enemy.hp = enemy.maxHp;
          enemy.pos.copy(enemy.spawnPos);
          enemy.root.position.copy(enemy.pos);
          enemy.root.visible = true;
        }
        continue;
      }

      if (!isPlaying) continue;
      if (enemy.attackCooldown > 0) enemy.attackCooldown = Math.max(0, enemy.attackCooldown - delta);

      const dx = playerPos.x - enemy.pos.x;
      const dz = playerPos.z - enemy.pos.z;
      const distToPlayer = Math.hypot(dx, dz);

      if (enemy.state === 'windup') {
        enemy.stateTimer -= delta;
        enemy.rightArm.rotation.x = -1.75;
        if (enemy.stateTimer <= 0) {
          enemy.rightArm.rotation.x = 0.5;
          if (distToPlayer <= 2.35) {
            onEnemyAttackPlayer(enemy.spec.baseDamage, `ضربة من ${enemy.spec.nameAr}`);
          }
          enemy.state = 'chase';
          enemy.attackCooldown = 1.6;
        }
        continue;
      }

      if (distToPlayer < 13.5) {
        enemy.state = 'chase';
        const targetYaw = Math.atan2(dx, dz);
        enemy.yaw = targetYaw;
        enemy.root.rotation.y = targetYaw;

        if (distToPlayer <= 2.05 && enemy.attackCooldown <= 0) {
          enemy.state = 'windup';
          enemy.stateTimer = 0.42;
        } else if (distToPlayer > 1.7) {
          const step = enemy.spec.speed * delta;
          enemy.pos.x += (dx / distToPlayer) * step;
          enemy.pos.z += (dz / distToPlayer) * step;
          this.physics.resolveHorizontal(enemy.pos, 0.4, 1.8);
          enemy.root.position.copy(enemy.pos);
          const swing = Math.sin(performance.now() * 0.008) * 0.45;
          enemy.leftArm.rotation.x = swing;
          enemy.rightArm.rotation.x = -swing;
        }
      } else {
        enemy.state = 'patrol';
        enemy.patrolAngle += delta * 0.55;
        const radius = Math.max(1.5, enemy.spec.patrolRadius || 4);
        const goalX = enemy.spawnPos.x + Math.cos(enemy.patrolAngle) * radius;
        const goalZ = enemy.spawnPos.z + Math.sin(enemy.patrolAngle) * radius;
        const gdx = goalX - enemy.pos.x;
        const gdz = goalZ - enemy.pos.z;
        const gd = Math.hypot(gdx, gdz);
        if (gd > 0.25) {
          const step = Math.min(gd, enemy.spec.speed * 0.48 * delta);
          enemy.pos.x += (gdx / gd) * step;
          enemy.pos.z += (gdz / gd) * step;
          enemy.yaw = Math.atan2(gdx, gdz);
          enemy.root.rotation.y = enemy.yaw;
          enemy.root.position.copy(enemy.pos);
        }
        enemy.rightArm.rotation.x *= 0.85;
        enemy.leftArm.rotation.x *= 0.85;
      }
    }
  }

  public getNearestPrompt(playerPos: THREE.Vector3): ActivePromptInfo | null {
    if (!this.mapData) return null;
    for (const s of this.shops) {
      const d = Math.hypot(playerPos.x - s.promptPos.x, playerPos.z - s.promptPos.z);
      if (d <= 3.1) {
        return {
          id: `custom-shop-${s.spec.id}`,
          kind: 'shop',
          labelAr: `اضغط F · دخول ${s.spec.nameAr}`,
          sublabelAr: s.spec.npcNameAr || 'متجر المشروع المشترك',
          shopType: s.spec.shopType || 'market',
          buildingId: s.spec.id,
        };
      }
    }
    for (const npc of this.npcs) {
      const d = Math.hypot(playerPos.x - npc.pos.x, playerPos.z - npc.pos.z);
      if (d <= 3.1) {
        return {
          id: `custom-npc-${npc.spec.id}`,
          kind: 'npc',
          labelAr: `اضغط F · التحدث مع ${npc.spec.nameAr}`,
          sublabelAr: npc.spec.roleAr,
          npcId: npc.spec.id,
        };
      }
    }
    return null;
  }

  public getShopSpec(buildingId: string): CustomBuildingSpec | null {
    return this.shops.find((s) => s.spec.id === buildingId)?.spec ?? null;
  }

  public getNpcDialogue(npcId: string): NpcDialogueData | null {
    const found = this.npcs.find((n) => n.spec.id === npcId);
    if (!found) return null;
    return {
      npcId: found.spec.id,
      nameAr: found.spec.nameAr,
      roleAr: found.spec.roleAr,
      districtAr: found.spec.districtAr,
      isShopkeeper: Boolean(found.spec.isShopkeeper),
      shopType: found.spec.shopType,
      greetingAr: found.spec.greetingAr,
      linesAr: found.spec.linesAr.length > 0 ? found.spec.linesAr : [found.spec.greetingAr],
    };
  }

  public applyEnemyHit(
    enemy: RuntimeEnemy,
    damage: number,
    onDefeated: (enemy: RuntimeEnemy) => void,
  ): { hitApplied: boolean; finalDamage: number } {
    if (enemy.state === 'defeated') return { hitApplied: false, finalDamage: 0 };
    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.hitFlashTimer = 0.18;
    if (enemy.hp <= 0) {
      enemy.state = 'defeated';
      enemy.respawnTimer = 18;
      enemy.root.visible = false;
      this.customEnemyKills += 1;
      onDefeated(enemy);
    }
    return { hitApplied: true, finalDamage: damage };
  }

  public projectHealthBars(
    camera: THREE.Camera,
    w: number,
    h: number,
    playerPos: THREE.Vector3,
  ): NpcHealthBarSnapshot[] {
    const out: NpcHealthBarSnapshot[] = [];
    const v = new THREE.Vector3();
    for (const enemy of this.enemies) {
      if (enemy.state === 'defeated') continue;
      if (playerPos.distanceTo(enemy.pos) > 22) continue;
      v.set(enemy.pos.x, enemy.pos.y + 2.05, enemy.pos.z).project(camera);
      if (v.z >= 1) continue;
      out.push({
        id: `custom-enemy-${enemy.spec.id}`,
        nameAr: enemy.spec.nameAr,
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        screenX: ((v.x + 1) * 0.5) * w,
        screenY: ((-v.y + 1) * 0.5) * h,
        isEnemy: true,
      });
    }
    return out;
  }

  public projectSpeechBubbles(
    camera: THREE.Camera,
    w: number,
    h: number,
    playerPos: THREE.Vector3,
  ): SpeechBubbleSnapshot[] {
    const out: SpeechBubbleSnapshot[] = [];
    const v = new THREE.Vector3();
    for (const npc of this.npcs) {
      if (playerPos.distanceTo(npc.pos) > 8.5) continue;
      v.set(npc.pos.x, npc.pos.y + 2.0, npc.pos.z).project(camera);
      if (v.z >= 1) continue;
      out.push({
        id: `custom-sb-${npc.spec.id}`,
        speakerNameAr: npc.spec.nameAr,
        textAr: npc.spec.greetingAr,
        screenX: ((v.x + 1) * 0.5) * w,
        screenY: ((-v.y + 1) * 0.5) * h,
        isShopkeeper: Boolean(npc.spec.isShopkeeper),
      });
    }
    return out;
  }

  public getCustomMissions(
    completedIds: Set<string>,
    coins: number,
    level: number,
  ): CityMission[] {
    return this.quests.map((q) => {
      const done = completedIds.has(q.id);
      let progressTextAr = '';
      if (q.objectiveType === 'visit_coord') {
        progressTextAr = this.visitedQuestIds.has(q.id)
          ? 'تم الوصول (جاهز للاستلام)'
          : `توجّه إلى (${q.targetX ?? 0}, ${q.targetZ ?? 0})`;
      } else if (q.objectiveType === 'defeat_enemies') {
        progressTextAr = `${Math.min(q.targetValue, this.customEnemyKills)} / ${q.targetValue} أعداء`;
      } else if (q.objectiveType === 'collect_coins') {
        progressTextAr = `${Math.min(q.targetValue, coins)} / ${q.targetValue} د.س`;
      } else {
        progressTextAr = `المستوى ${level} / ${q.targetValue}`;
      }
      return {
        id: q.id,
        titleAr: q.titleAr,
        descriptionAr: q.descriptionAr,
        rewardCoins: q.rewardCoins,
        completed: done,
        progressTextAr,
      };
    });
  }

  public isQuestEligible(
    questId: string,
    coins: number,
    level: number,
  ): CustomQuestSpec | null {
    const q = this.quests.find((item) => item.id === questId);
    if (!q) return null;
    if (q.objectiveType === 'visit_coord' && this.visitedQuestIds.has(q.id)) return q;
    if (q.objectiveType === 'defeat_enemies' && this.customEnemyKills >= q.targetValue) return q;
    if (q.objectiveType === 'collect_coins' && coins >= q.targetValue) return q;
    if (q.objectiveType === 'reach_level' && level >= q.targetValue) return q;
    return null;
  }

  public dispose(): void {
    this.clear();
  }
}
