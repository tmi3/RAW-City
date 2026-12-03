import * as THREE from 'three';

export interface ArmoredGiantRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jawPivot: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  skinMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
  auraLight: THREE.PointLight | null;
  heightMeters: number;
  dispose: () => void;
}

interface GiantTextureBundle {
  skinColor: THREE.CanvasTexture | null;
  skinBump: THREE.CanvasTexture | null;
  armorColor: THREE.CanvasTexture | null;
  armorBump: THREE.CanvasTexture | null;
  hideColor: THREE.CanvasTexture | null;
  hairColor: THREE.CanvasTexture | null;
  textures: THREE.Texture[];
}

function createGiantTextures(): GiantTextureBundle {
  if (typeof document === 'undefined') {
    return {
      skinColor: null,
      skinBump: null,
      armorColor: null,
      armorBump: null,
      hideColor: null,
      hairColor: null,
      textures: [],
    };
  }

  const textures: THREE.Texture[] = [];
  const makeTex = (
    w: number,
    h: number,
    srgb: boolean,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) draw(ctx);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  };

  // Craggy dark stone-flesh skin matching the 4-view reference
  const skinColor = makeTex(256, 256, true, (ctx) => {
    ctx.fillStyle = '#4e453e';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 3 + Math.random() * 14;
      const shade = 44 + Math.floor(Math.random() * 44);
      ctx.fillStyle = `rgba(${shade}, ${shade - 5}, ${shade - 9}, 0.28)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Craggy scarred fissures across stone skin
    ctx.strokeStyle = 'rgba(22, 18, 16, 0.58)';
    for (let i = 0; i < 64; i++) {
      ctx.lineWidth = 1 + Math.random() * 2;
      let cx = Math.random() * 256;
      let cy = Math.random() * 256;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 4; s++) {
        cx += (Math.random() - 0.5) * 32;
        cy += (Math.random() - 0.2) * 24;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  });

  const skinBump = makeTex(256, 256, false, (ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 360; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 2 + Math.random() * 10;
      const v = 90 + Math.floor(Math.random() * 75);
      ctx.fillStyle = `rgba(${v},${v},${v},0.3)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#2a2a2a';
    for (let i = 0; i < 64; i++) {
      ctx.lineWidth = 1.5 + Math.random() * 1.5;
      let cx = Math.random() * 256;
      let cy = Math.random() * 256;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 3; s++) {
        cx += (Math.random() - 0.5) * 28;
        cy += (Math.random() - 0.5) * 28;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  });

  // Hammered dark obsidian iron for spiked pauldron, bracers, belt, greaves
  const armorColor = makeTex(256, 256, true, (ctx) => {
    ctx.fillStyle = '#2b2b2f';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 280; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 2 + Math.random() * 8;
      const v = 30 + Math.floor(Math.random() * 38);
      ctx.fillStyle = `rgba(${v}, ${v + 1}, ${v + 5}, 0.35)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(130, 128, 125, 0.35)';
    for (let i = 0; i < 36; i++) {
      ctx.lineWidth = 1;
      const sx = Math.random() * 256;
      const sy = Math.random() * 256;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 44, sy + (Math.random() - 0.5) * 18);
      ctx.stroke();
    }
  });

  const armorBump = makeTex(256, 256, false, (ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 320; i++) {
      const v = 65 + Math.floor(Math.random() * 120);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Tattered leather-hide war kilt & chest strap
  const hideColor = makeTex(128, 128, true, (ctx) => {
    ctx.fillStyle = '#3c2b1e';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 3) {
      const v = 42 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgba(${v + 14}, ${v}, ${Math.max(12, v - 14)}, 0.4)`;
      ctx.fillRect(x, 0, 2, 128);
    }
    ctx.strokeStyle = 'rgba(20, 14, 10, 0.5)';
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * 128, Math.random() * 128);
      ctx.lineTo(Math.random() * 128, Math.random() * 128);
      ctx.stroke();
    }
  });

  const hairColor = makeTex(128, 128, true, (ctx) => {
    ctx.fillStyle = '#141212';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 2) {
      const v = 14 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
      ctx.fillRect(x, 0, 1, 128);
    }
  });

  return {
    skinColor,
    skinBump,
    armorColor,
    armorBump,
    hideColor,
    hairColor,
    textures,
  };
}

/**
 * Builds an articulated 3D creature rig belonging to the Dark Stone Armored Giant family
 * modeled on the developer-supplied 4-view reference sheet.
 *
 * Facing +Z convention:
 *   +X = creature's LEFT side (wears layered spiked shoulder pauldron & diagonal strap start)
 *   -X = creature's RIGHT side (bare scarred muscular shoulder)
 */
export function buildArmoredGiantRig(
  variant: 'main' | 'small',
  scaleOverride?: number,
): ArmoredGiantRig {
  const isMain = variant === 'main';
  const scale = scaleOverride ?? (isMain ? 1.0 : 0.56);

  const tex = createGiantTextures();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const regG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const skinMat = regM(
    new THREE.MeshStandardMaterial({
      color: isMain ? 0x5c5249 : 0x544d47,
      map: tex.skinColor,
      bumpMap: tex.skinBump,
      bumpScale: 0.045,
      roughness: 0.78,
      metalness: 0.08,
    }),
  );

  const scarCreviceMat = regM(
    new THREE.MeshStandardMaterial({
      color: 0x2c2622,
      map: tex.skinColor,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );

  const armorMat = regM(
    new THREE.MeshStandardMaterial({
      color: isMain ? 0x35343a : 0x2e2f35,
      map: tex.armorColor,
      bumpMap: tex.armorBump,
      bumpScale: 0.032,
      roughness: 0.44,
      metalness: 0.68,
    }),
  );

  const spikeMat = regM(
    new THREE.MeshStandardMaterial({
      color: isMain ? 0x5a5860 : 0x4b4c54,
      roughness: 0.34,
      metalness: 0.8,
    }),
  );

  const hideMat = regM(
    new THREE.MeshStandardMaterial({
      color: 0x4a3626,
      map: tex.hideColor,
      roughness: 0.86,
      metalness: 0.06,
    }),
  );

  const hairMat = regM(
    new THREE.MeshStandardMaterial({
      color: 0x161414,
      map: tex.hairColor,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const teethMat = regM(
    new THREE.MeshStandardMaterial({
      color: 0xd5cbb8,
      roughness: 0.42,
    }),
  );

  const eyeMat = regM(
    new THREE.MeshStandardMaterial({
      color: isMain ? 0xffae42 : 0xff8a30,
      emissive: isMain ? 0xff7b1c : 0xff6218,
      emissiveIntensity: isMain ? 2.4 : 1.9,
      roughness: 0.2,
    }),
  );

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Hips / Pelvis (base standing height ~2.36m in unscaled units => ~5.3m total rig height)
  const hips = new THREE.Group();
  hips.position.set(0, 2.36, 0);
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.68, 0.58, 0.56, 12)), hideMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  hips.add(pelvisMesh);

  // Heavy Beast-Crest Belt + Draped Chain
  const beltBand = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.75, 0.72, 0.32, 14)), armorMat);
  beltBand.position.y = 0.14;
  beltBand.castShadow = true;
  hips.add(beltBand);

  const buckleGroup = new THREE.Group();
  buckleGroup.position.set(0, 0.14, 0.69);
  hips.add(buckleGroup);
  const lionHead = new THREE.Mesh(regG(new THREE.DodecahedronGeometry(0.21, 0)), spikeMat);
  lionHead.scale.set(1.12, 1.0, 0.68);
  buckleGroup.add(lionHead);
  for (const side of [-1, 1]) {
    const crestSpike = new THREE.Mesh(regG(new THREE.ConeGeometry(0.05, 0.18, 5)), spikeMat);
    crestSpike.position.set(side * 0.18, 0.08, 0.04);
    crestSpike.rotation.z = -side * 0.65;
    buckleGroup.add(crestSpike);
  }

  // Draped Front Belt Chain
  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.56, 0.06, 0.44),
    new THREE.Vector3(-0.24, -0.2, 0.68),
    new THREE.Vector3(0.0, -0.26, 0.72),
    new THREE.Vector3(0.28, -0.18, 0.67),
    new THREE.Vector3(0.56, 0.06, 0.44),
  ]);
  const beltChain = new THREE.Mesh(regG(new THREE.TubeGeometry(chainCurve, 12, 0.04, 6, false)), spikeMat);
  hips.add(beltChain);

  // Tattered Leather War Kilt Flaps (surrounding thighs front/back/sides)
  const flapGeo = regG(new THREE.ConeGeometry(0.23, 1.05, 4));
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const flap = new THREE.Mesh(flapGeo, hideMat);
    flap.position.set(Math.sin(ang) * 0.66, -0.44 - (i % 2) * 0.06, Math.cos(ang) * 0.58);
    flap.rotation.x = Math.PI + Math.cos(ang) * 0.16;
    flap.rotation.z = -Math.sin(ang) * 0.16;
    flap.rotation.y = ang;
    flap.scale.set(1.15, 1.0 + (i % 3) * 0.12, 0.34);
    flap.castShadow = true;
    hips.add(flap);
  }

  // Spine & Sculpted Muscular Torso
  const spine = new THREE.Group();
  spine.position.set(0, 0.25, 0);
  hips.add(spine);

  const abdomen = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.76, 0.64, 0.78, 12)), skinMat);
  abdomen.position.y = 0.38;
  abdomen.scale.set(1.08, 1, 0.78);
  abdomen.castShadow = true;
  spine.add(abdomen);

  // Sculpted 6-Pack Abs Blocks
  const abGeo = regG(new THREE.SphereGeometry(0.16, 8, 8));
  for (let row = 0; row < 3; row++) {
    for (const side of [-1, 1]) {
      const ab = new THREE.Mesh(abGeo, skinMat);
      ab.scale.set(1.15, 0.78, 0.65);
      ab.position.set(side * 0.17, 0.18 + row * 0.2, 0.5);
      spine.add(ab);
    }
  }

  const chest = new THREE.Group();
  chest.position.set(0, 0.76, 0);
  spine.add(chest);

  const ribTorso = new THREE.Mesh(regG(new THREE.CylinderGeometry(1.06, 0.78, 0.96, 14)), skinMat);
  ribTorso.position.y = 0.44;
  ribTorso.scale.set(1.16, 1.0, 0.78);
  ribTorso.castShadow = true;
  chest.add(ribTorso);

  // Broad Pectoral Plates
  const pecGeo = regG(new THREE.SphereGeometry(0.42, 10, 10));
  for (const side of [-1, 1]) {
    const pec = new THREE.Mesh(pecGeo, skinMat);
    pec.scale.set(1.18, 0.74, 0.66);
    pec.position.set(side * 0.44, 0.56, 0.44);
    pec.castShadow = true;
    chest.add(pec);
  }

  // Heavy Back Lats & Spine Ridge (for "خلفي" Back view silhouette)
  for (const side of [-1, 1]) {
    const lat = new THREE.Mesh(pecGeo, skinMat);
    lat.scale.set(1.05, 1.1, 0.62);
    lat.position.set(side * 0.45, 0.48, -0.42);
    chest.add(lat);
  }
  const traps = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.55, 0.92, 0.42, 10)), skinMat);
  traps.scale.set(1.2, 1, 0.72);
  traps.position.set(0, 0.94, -0.06);
  chest.add(traps);

  // Diagonal Studded Leather Chest Strap (from Left Shoulder +X down to Right Hip -X)
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.86, 0.88, 0.22),
    new THREE.Vector3(0.28, 0.48, 0.67),
    new THREE.Vector3(-0.34, 0.04, 0.64),
    new THREE.Vector3(-0.74, -0.42, 0.26),
    new THREE.Vector3(-0.68, -0.44, -0.34),
    new THREE.Vector3(-0.08, 0.16, -0.62),
    new THREE.Vector3(0.76, 0.76, -0.36),
    new THREE.Vector3(0.86, 0.88, 0.22),
  ]);
  const chestStrap = new THREE.Mesh(regG(new THREE.TubeGeometry(strapCurve, 18, 0.085, 6, true)), hideMat);
  chestStrap.castShadow = true;
  chest.add(chestStrap);

  // Brass/Iron strap studs across front chest
  const studGeo = regG(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 8));
  for (let s = 0; s < 5; s++) {
    const t = 0.06 + s * 0.075;
    const pt = strapCurve.getPointAt(t);
    const stud = new THREE.Mesh(studGeo, spikeMat);
    stud.position.copy(pt).add(new THREE.Vector3(0, 0, 0.04));
    stud.rotation.x = Math.PI / 2;
    chest.add(stud);
  }

  // Neck & Head with Heavy Brow, Glowing Amber Eyes, Bushy Beard & Long Black Hair
  const neck = new THREE.Group();
  neck.position.set(0, 1.05, 0.02);
  chest.add(neck);

  const neckCol = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.32, 0.4, 0.34, 10)), skinMat);
  neckCol.position.y = 0.1;
  neck.add(neckCol);

  const head = new THREE.Group();
  head.position.set(0, 0.28, 0.04);
  neck.add(head);

  const skull = new THREE.Mesh(regG(new THREE.SphereGeometry(0.4, 14, 12)), skinMat);
  skull.scale.set(0.92, 1.14, 1.04);
  skull.position.y = 0.28;
  skull.castShadow = true;
  head.add(skull);

  // Heavy Furrowed Brow Ridge
  const brow = new THREE.Mesh(regG(new THREE.BoxGeometry(0.56, 0.12, 0.24)), scarCreviceMat);
  brow.position.set(0, 0.38, 0.32);
  brow.rotation.x = 0.18;
  head.add(brow);

  const nose = new THREE.Mesh(regG(new THREE.BoxGeometry(0.14, 0.18, 0.16)), skinMat);
  nose.position.set(0, 0.24, 0.4);
  head.add(nose);

  // Deep-set Glowing Fierce Amber Eyes
  const eyeGeo = regG(new THREE.SphereGeometry(0.048, 8, 8));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.14, 0.31, 0.37);
    head.add(eye);
  }

  // Articulated Roaring Jaw + Bushy Beard
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.12, 0.04);
  head.add(jawPivot);

  const lowerJaw = new THREE.Mesh(regG(new THREE.BoxGeometry(0.36, 0.22, 0.32)), skinMat);
  lowerJaw.position.set(0, -0.06, 0.18);
  jawPivot.add(lowerJaw);

  const teethRow = new THREE.Mesh(regG(new THREE.BoxGeometry(0.24, 0.07, 0.08)), teethMat);
  teethRow.position.set(0, 0.05, 0.31);
  jawPivot.add(teethRow);

  // Thick Dark Mustache & Full Tangled Beard (matching front/side views)
  const mustache = new THREE.Mesh(regG(new THREE.BoxGeometry(0.38, 0.1, 0.14)), hairMat);
  mustache.position.set(0, 0.15, 0.38);
  head.add(mustache);

  const beardCenter = new THREE.Mesh(regG(new THREE.ConeGeometry(0.26, 0.68, 7)), hairMat);
  beardCenter.position.set(0, -0.26, 0.24);
  beardCenter.rotation.x = Math.PI - 0.14;
  jawPivot.add(beardCenter);

  for (const side of [-1, 1]) {
    const sideBeard = new THREE.Mesh(regG(new THREE.ConeGeometry(0.15, 0.56, 6)), hairMat);
    sideBeard.position.set(side * 0.18, -0.2, 0.18);
    sideBeard.rotation.x = Math.PI - 0.12;
    sideBeard.rotation.z = side * 0.14;
    jawPivot.add(sideBeard);
  }

  // Long Dark Shaggy Mane / Hair flowing down over shoulders & upper back
  const hairCap = new THREE.Mesh(regG(new THREE.SphereGeometry(0.43, 12, 10)), hairMat);
  hairCap.scale.set(0.98, 1.05, 1.08);
  hairCap.position.set(0, 0.36, -0.04);
  head.add(hairCap);

  const hairLockGeo = regG(new THREE.ConeGeometry(0.14, 1.15, 5));
  for (let h = 0; h < 11; h++) {
    const ang = ((h / 10) - 0.5) * Math.PI * 1.45;
    const lock = new THREE.Mesh(hairLockGeo, hairMat);
    lock.position.set(Math.sin(ang) * 0.34, -0.08 - (h % 2) * 0.08, -Math.cos(ang) * 0.28 - 0.08);
    lock.rotation.x = Math.PI - 0.18;
    lock.rotation.z = -Math.sin(ang) * 0.22;
    lock.castShadow = true;
    head.add(lock);
  }

  // Arms: Right (-1, bare muscle + spiked gauntlet) & Left (+1, heavy spiked pauldron + spiked gauntlet)
  const buildGiantArm = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 1.24, 0.72, 0.04);
    chest.add(shoulder);

    // Thick Deltoid Muscle
    const delt = new THREE.Mesh(regG(new THREE.SphereGeometry(0.38, 10, 10)), skinMat);
    delt.scale.set(1.06, 1.08, 1.02);
    delt.castShadow = true;
    shoulder.add(delt);

    // Signature Layered Spiked Pauldron on Creature's LEFT shoulder (side === +1)
    if (side === 1) {
      for (let tier = 0; tier < 3; tier++) {
        const plate = new THREE.Mesh(
          regG(new THREE.CylinderGeometry(0.46 - tier * 0.06, 0.52 - tier * 0.05, 0.22, 10, 1, false, 0, Math.PI * 1.35)),
          armorMat,
        );
        plate.position.set(0.1 + tier * 0.04, 0.16 - tier * 0.16, 0);
        plate.rotation.y = -Math.PI * 0.22;
        plate.rotation.z = -0.32 - tier * 0.14;
        plate.castShadow = true;
        shoulder.add(plate);

        for (let sp = 0; sp < 3; sp++) {
          const spAng = -0.5 + sp * 0.55;
          const spike = new THREE.Mesh(regG(new THREE.ConeGeometry(0.055, 0.28, 5)), spikeMat);
          spike.position.set(
            0.34 + tier * 0.04,
            0.26 - tier * 0.14,
            Math.sin(spAng) * 0.32,
          );
          spike.rotation.z = -0.78 - tier * 0.1;
          spike.rotation.x = Math.sin(spAng) * 0.35;
          shoulder.add(spike);
        }
      }
    }

    const bicep = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.28, 0.24, 0.92, 10)), skinMat);
    bicep.position.y = -0.48;
    bicep.castShadow = true;
    shoulder.add(bicep);

    const elbow = new THREE.Group();
    elbow.position.y = -0.98;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.26, 0.22, 0.92, 10)), skinMat);
    forearm.position.y = -0.46;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Spiked Dark-Iron Gauntlet / Bracer on Forearm
    const bracer = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.31, 0.27, 0.66, 10)), armorMat);
    bracer.position.y = -0.54;
    bracer.castShadow = true;
    elbow.add(bracer);

    for (let ring = 0; ring < 2; ring++) {
      for (let sp = 0; sp < 3; sp++) {
        const spike = new THREE.Mesh(regG(new THREE.ConeGeometry(0.048, 0.22, 5)), spikeMat);
        const zOff = (sp - 1) * 0.16;
        spike.position.set(side * 0.32, -0.38 - ring * 0.26, zOff);
        spike.rotation.z = -side * 1.18;
        elbow.add(spike);
      }
    }

    // Massive Giant Fist + Knuckles
    const hand = new THREE.Mesh(regG(new THREE.BoxGeometry(0.32, 0.34, 0.36)), skinMat);
    hand.position.set(0, -1.02, 0.05);
    hand.castShadow = true;
    elbow.add(hand);

    for (let f = 0; f < 4; f++) {
      const knuckle = new THREE.Mesh(regG(new THREE.BoxGeometry(0.08, 0.2, 0.12)), scarCreviceMat);
      knuckle.position.set((f - 1.5) * 0.07, -1.18, 0.11);
      elbow.add(knuckle);
    }

    return [shoulder, elbow];
  };

  const [rightShoulder, rightElbow] = buildGiantArm(-1);
  const [leftShoulder, leftElbow] = buildGiantArm(1);

  // Legs: Heavy Muscular Thighs + Spiked Iron Shin Greaves + Huge Bare Toed Feet
  const buildGiantLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.48, -0.1, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.36, 0.28, 1.12, 10)), skinMat);
    thigh.position.y = -0.56;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -1.12;
    hip.add(knee);

    const kneeGuard = new THREE.Mesh(regG(new THREE.DodecahedronGeometry(0.24, 0)), armorMat);
    kneeGuard.scale.set(1.05, 1.1, 0.85);
    kneeGuard.position.set(0, -0.02, 0.16);
    knee.add(kneeGuard);

    // Spiked Iron Shin Greave
    const greave = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.31, 0.25, 0.96, 10)), armorMat);
    greave.position.y = -0.5;
    greave.castShadow = true;
    knee.add(greave);

    for (let g = 0; g < 3; g++) {
      const spike = new THREE.Mesh(regG(new THREE.ConeGeometry(0.052, 0.24, 5)), spikeMat);
      spike.position.set(side * 0.3, -0.26 - g * 0.24, 0.08);
      spike.rotation.z = -side * 1.12;
      knee.add(spike);
    }

    // Ankle leather strap + Huge Bare Giant Foot with 4 sculpted toes
    const ankleWrap = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.26, 0.27, 0.18, 10)), hideMat);
    ankleWrap.position.y = -0.98;
    knee.add(ankleWrap);

    const footBase = new THREE.Mesh(regG(new THREE.BoxGeometry(0.46, 0.2, 0.72)), skinMat);
    footBase.position.set(0, -1.14, 0.16);
    footBase.castShadow = true;
    knee.add(footBase);

    const toeGeo = regG(new THREE.BoxGeometry(0.095, 0.12, 0.2));
    for (let t = 0; t < 4; t++) {
      const toe = new THREE.Mesh(toeGeo, scarCreviceMat);
      toe.position.set((t - 1.5) * 0.105, -1.17, 0.56);
      knee.add(toe);
    }

    return [hip, knee];
  };

  const [rightHip, rightKnee] = buildGiantLeg(-1);
  const [leftHip, leftKnee] = buildGiantLeg(1);

  const auraLight = isMain ? new THREE.PointLight(0xff842e, 2.2, 16, 1.5) : null;
  if (auraLight) {
    auraLight.position.set(0, 4.1, 0.6);
    root.add(auraLight);
  }

  return {
    root,
    hips,
    spine,
    chest,
    neck,
    head,
    jawPivot,
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    leftHip,
    leftKnee,
    rightHip,
    rightKnee,
    skinMat,
    armorMat,
    eyeMat,
    auraLight,
    heightMeters: 5.35 * scale,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      tex.textures.forEach((t) => t.dispose());
    },
  };
}
