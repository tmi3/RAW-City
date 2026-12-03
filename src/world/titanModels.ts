import * as THREE from 'three';

export interface AttackingTitanRig {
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
  eyeMat: THREE.MeshStandardMaterial;
  muscleMat: THREE.MeshStandardMaterial;
  tendonMat: THREE.MeshStandardMaterial;
  auraLight: THREE.PointLight;
}

export interface FoundingTitanRig {
  root: THREE.Group;
  hips: THREE.Group;
  lowerSpine: THREE.Group;
  upperSpine: THREE.Group;
  ribCage: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jawPivot: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftHand: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightHand: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  eyeMat: THREE.MeshStandardMaterial;
  boneMat: THREE.MeshStandardMaterial;
  sinewMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
  auraLight: THREE.PointLight;
}

export interface FoundingTitanShadowRig {
  root: THREE.Group;
  hips: THREE.Group;
  lowerSpine: THREE.Group;
  upperSpine: THREE.Group;
  ribCage: THREE.Group;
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
  eyeMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
  shadowMaterials: THREE.MeshStandardMaterial[];
  auraLight: THREE.PointLight;
  dispose: () => void;
}

export interface TitanModelsBundle {
  attacking: AttackingTitanRig;
  founding: FoundingTitanRig;
  dispose: () => void;
}

function createMuscleAndBoneTextures(): {
  muscleColor: THREE.CanvasTexture | null;
  muscleBump: THREE.CanvasTexture | null;
  boneColor: THREE.CanvasTexture | null;
  boneBump: THREE.CanvasTexture | null;
  darkSinewColor: THREE.CanvasTexture | null;
  hairColor: THREE.CanvasTexture | null;
  textures: THREE.Texture[];
} {
  if (typeof document === 'undefined') {
    return {
      muscleColor: null,
      muscleBump: null,
      boneColor: null,
      boneBump: null,
      darkSinewColor: null,
      hairColor: null,
      textures: [],
    };
  }

  const textures: THREE.Texture[] = [];

  const makeTex = (
    w: number,
    h: number,
    isSrgb: boolean,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (isSrgb) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  };

  // 1. Striated Exposed Muscular Tissue Albedo & Fiber Bump (Phase 1 Attacking Titan)
  const muscleColor = makeTex(256, 256, true, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#8d3632');
    grad.addColorStop(0.5, '#a84740');
    grad.addColorStop(1, '#8d3632');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Striated longitudinal muscle bundles + pale fascia veins
    for (let x = 0; x < 256; x += 4) {
      const wave = Math.sin(x * 0.16) * 0.5 + 0.5;
      ctx.fillStyle =
        x % 16 === 0
          ? 'rgba(222, 186, 166, 0.24)'
          : wave > 0.5
            ? 'rgba(196, 94, 82, 0.28)'
            : 'rgba(84, 24, 22, 0.32)';
      ctx.fillRect(x, 0, 2, 256);
    }
    // Cross-grain micro-striations
    for (let y = 0; y < 256; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(65, 16, 16, 0.16)' : 'rgba(235, 175, 158, 0.08)';
      ctx.fillRect(0, y, 256, 2);
    }
  });

  const muscleBump = makeTex(256, 256, false, (ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 4) {
      const v = x % 16 === 0 ? 48 : 110 + Math.round(Math.sin(x * 0.35) * 45);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, 0, 2, 256);
    }
  });

  // 2. Weathered Giant Bone Texture & Bump (Phase 2 Founding Titan)
  const boneColor = makeTex(256, 256, true, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#cfc2ae');
    grad.addColorStop(0.5, '#dfd3c0');
    grad.addColorStop(1, '#bdb09a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 95; i++) {
      const x = (i * 37) % 256;
      const y = (i * 73) % 256;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 74, 58, 0.2)' : 'rgba(248, 240, 228, 0.22)';
      ctx.fillRect(x, y, 3, 18 + (i % 24));
    }
  });

  const boneBump = makeTex(256, 256, false, (ctx) => {
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 110; i++) {
      const x = (i * 29) % 256;
      const y = (i * 53) % 256;
      ctx.fillStyle = i % 2 === 0 ? '#5c5c5c' : '#b8b8b8';
      ctx.fillRect(x, y, 2, 16);
    }
  });

  // 3. Dark Stripped Sinew Muscle (Founding Titan gaunt limbs)
  const darkSinewColor = makeTex(256, 256, true, (ctx) => {
    ctx.fillStyle = '#5f2321';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 5) {
      ctx.fillStyle =
        x % 15 === 0 ? 'rgba(205, 178, 155, 0.22)' : 'rgba(130, 46, 40, 0.35)';
      ctx.fillRect(x, 0, 2, 256);
    }
  });

  // 4. Coarse Dark Hair Texture
  const hairColor = makeTex(128, 128, true, (ctx) => {
    ctx.fillStyle = '#151314';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? 'rgba(42, 38, 40, 0.45)' : 'rgba(8, 8, 9, 0.6)';
      ctx.fillRect(x, 0, 1, 128);
    }
  });

  return {
    muscleColor,
    muscleBump,
    boneColor,
    boneBump,
    darkSinewColor,
    hairColor,
    textures,
  };
}

function buildLathe(
  radii: Array<[number, number]>,
  radialSegs = 20,
  scaleX = 1,
  scaleZ = 1,
): THREE.BufferGeometry {
  const pts = radii.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  if (scaleX !== 1 || scaleZ !== 1) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, pos.getX(i) * scaleX, pos.getY(i), pos.getZ(i) * scaleZ);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

export function buildTitanModels(): TitanModelsBundle {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const texSet = createMuscleAndBoneTextures();

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // =========================================================================
  // PHASE 1 MODEL: THE ATTACKING TITAN (~4.7m upright athletic muscular)
  // =========================================================================
  const atkMuscleMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xb4544a,
      map: texSet.muscleColor,
      bumpMap: texSet.muscleBump,
      bumpScale: 0.045,
      roughness: 0.5,
      metalness: 0.05,
    }),
  );
  const atkDeepMuscleMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x89342f,
      map: texSet.muscleColor,
      bumpMap: texSet.muscleBump,
      bumpScale: 0.05,
      roughness: 0.56,
      metalness: 0.04,
    }),
  );
  const atkTendonMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6bfa9,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );
  const atkHairMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x161416,
      map: texSet.hairColor,
      roughness: 0.78,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
  );
  const atkTeethMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xe9e0cf,
      roughness: 0.35,
      metalness: 0.08,
    }),
  );
  const atkMouthDarkMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x26090a,
      roughness: 0.85,
    }),
  );
  const atkEyeMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x39ff74,
      emissive: 0x26f565,
      emissiveIntensity: 2.2,
      roughness: 0.12,
    }),
  );

  const atkRoot = new THREE.Group();
  const atkHips = new THREE.Group();
  atkHips.position.y = 2.15;
  atkRoot.add(atkHips);

  // Sculpted muscular pelvis & glutes
  const pelvisMesh = new THREE.Mesh(
    regGeo(
      buildLathe(
        [
          [0.34, -0.26],
          [0.54, -0.08],
          [0.57, 0.18],
          [0.44, 0.32],
        ],
        20,
        1.14,
        0.78,
      ),
    ),
    atkMuscleMat,
  );
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  atkHips.add(pelvisMesh);

  // Tendon band across iliac crest / lumbar fascia
  const lumbarTendon = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.42, 0.36, 0.34, 14)),
    atkTendonMat,
  );
  lumbarTendon.scale.set(1.06, 1, 0.68);
  lumbarTendon.position.set(0, 0.16, -0.06);
  atkHips.add(lumbarTendon);

  // Spine & sculpted six-pack abdomen
  const atkSpine = new THREE.Group();
  atkSpine.position.y = 0.24;
  atkHips.add(atkSpine);

  const abdomenMesh = new THREE.Mesh(
    regGeo(
      buildLathe(
        [
          [0.43, 0.0],
          [0.46, 0.28],
          [0.54, 0.62],
          [0.58, 0.86],
        ],
        20,
        1.12,
        0.74,
      ),
    ),
    atkMuscleMat,
  );
  abdomenMesh.castShadow = true;
  abdomenMesh.receiveShadow = true;
  atkSpine.add(abdomenMesh);

  // Carved 6-pack abdominal blocks + serratus ribs on side
  const abGeo = regGeo(new THREE.SphereGeometry(0.145, 12, 10));
  for (let row = 0; row < 3; row++) {
    for (const side of [-1, 1]) {
      const ab = new THREE.Mesh(abGeo, atkMuscleMat);
      ab.scale.set(1.12, 0.85, 0.62);
      ab.position.set(side * 0.15, 0.2 + row * 0.21, 0.33 + row * 0.025);
      atkSpine.add(ab);
    }
  }
  // Vertical tendon linea alba
  const lineaAlba = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.055, 0.72, 0.08)),
    atkTendonMat,
  );
  lineaAlba.position.set(0, 0.44, 0.38);
  atkSpine.add(lineaAlba);

  // Broad athletic V-taper Chest & Lats
  const atkChest = new THREE.Group();
  atkChest.position.y = 0.76;
  atkSpine.add(atkChest);

  const upperTorso = new THREE.Mesh(
    regGeo(
      buildLathe(
        [
          [0.48, -0.08],
          [0.64, 0.22],
          [0.74, 0.56],
          [0.64, 0.82],
          [0.34, 0.94],
        ],
        22,
        1.26,
        0.72,
      ),
    ),
    atkMuscleMat,
  );
  upperTorso.castShadow = true;
  upperTorso.receiveShadow = true;
  atkChest.add(upperTorso);

  // Heavy Pectoral Plates & Tendon Sternum
  const pecGeo = regGeo(new THREE.SphereGeometry(0.32, 16, 12));
  for (const side of [-1, 1]) {
    const pec = new THREE.Mesh(pecGeo, atkMuscleMat);
    pec.scale.set(1.22, 0.78, 0.68);
    pec.position.set(side * 0.34, 0.5, 0.34);
    pec.rotation.y = side * 0.16;
    pec.castShadow = true;
    atkChest.add(pec);

    // Sculpted back latissimus & trapezius ridge
    const trap = new THREE.Mesh(pecGeo, atkDeepMuscleMat);
    trap.scale.set(1.1, 0.95, 0.66);
    trap.position.set(side * 0.3, 0.6, -0.26);
    trap.rotation.x = 0.28;
    atkChest.add(trap);
  }
  const sternumTendon = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.09, 0.52, 0.14)),
    atkTendonMat,
  );
  sternumTendon.position.set(0, 0.48, 0.44);
  atkChest.add(sternumTendon);

  // Back spinal tendon furrow
  const backFascia = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.16, 0.92, 0.1)),
    atkTendonMat,
  );
  backFascia.position.set(0, 0.35, -0.39);
  atkChest.add(backFascia);

  // Thick Muscular Neck & Head
  const atkNeck = new THREE.Group();
  atkNeck.position.y = 0.9;
  atkChest.add(atkNeck);

  const neckCol = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.22, 0.3, 0.34, 14)),
    atkMuscleMat,
  );
  neckCol.position.y = 0.14;
  atkNeck.add(neckCol);

  // Sternocleidomastoid V-cords on neck
  for (const side of [-1, 1]) {
    const cord = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.045, 0.06, 0.34, 8)),
      atkDeepMuscleMat,
    );
    cord.position.set(side * 0.1, 0.14, 0.16);
    cord.rotation.z = side * 0.32;
    cord.rotation.x = 0.2;
    atkNeck.add(cord);
  }

  const atkHead = new THREE.Group();
  atkHead.position.y = 0.34;
  atkNeck.add(atkHead);

  // Upper cranium & brow
  const cranium = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(0.32, 18, 16)),
    atkMuscleMat,
  );
  cranium.scale.set(0.92, 1.06, 1.04);
  cranium.position.set(0, 0.28, 0.0);
  cranium.castShadow = true;
  atkHead.add(cranium);

  // Heavy furrowed brow ridge
  const brow = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.42, 0.1, 0.18)),
    atkDeepMuscleMat,
  );
  brow.position.set(0, 0.34, 0.27);
  brow.rotation.x = 0.2;
  atkHead.add(brow);

  // Sculpted nose bridge
  const nose = new THREE.Mesh(
    regGeo(new THREE.ConeGeometry(0.055, 0.16, 6)),
    atkMuscleMat,
  );
  nose.position.set(0, 0.25, 0.35);
  nose.rotation.x = 0.35;
  atkHead.add(nose);

  // Glowing emerald-green eyes + dark sunken sockets
  const socketGeo = regGeo(new THREE.SphereGeometry(0.068, 10, 8));
  const eyeGeo = regGeo(new THREE.SphereGeometry(0.038, 10, 8));
  for (const side of [-1, 1]) {
    const sock = new THREE.Mesh(socketGeo, atkMouthDarkMat);
    sock.scale.set(1.2, 0.72, 0.55);
    sock.position.set(side * 0.115, 0.3, 0.295);
    sock.rotation.z = side * -0.18;
    atkHead.add(sock);

    const eye = new THREE.Mesh(eyeGeo, atkEyeMat);
    eye.scale.set(1.1, 0.75, 0.65);
    eye.position.set(side * 0.115, 0.3, 0.32);
    atkHead.add(eye);
  }

  // Pointed Titan Ears jutting out horizontally
  const earGeo = regGeo(new THREE.ConeGeometry(0.075, 0.32, 6));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, atkMuscleMat);
    ear.position.set(side * 0.36, 0.28, -0.02);
    ear.rotation.z = -side * 1.32;
    ear.rotation.y = side * 0.22;
    atkHead.add(ear);
  }

  // Cheek muscle striations + upper teeth row
  const mouthCavity = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.28, 0.16, 0.22)),
    atkMouthDarkMat,
  );
  mouthCavity.position.set(0, 0.14, 0.21);
  atkHead.add(mouthCavity);

  const toothGeo = regGeo(new THREE.ConeGeometry(0.022, 0.055, 5));
  for (let t = -3; t <= 3; t++) {
    const tooth = new THREE.Mesh(toothGeo, atkTeethMat);
    const angle = t * 0.22;
    tooth.position.set(Math.sin(angle) * 0.13, 0.17, 0.21 + Math.cos(angle) * 0.13);
    tooth.rotation.x = Math.PI;
    atkHead.add(tooth);
  }

  // Articulated gaping lower jaw + chin + lower teeth
  const atkJaw = new THREE.Group();
  atkJaw.position.set(0, 0.14, 0.07);
  atkHead.add(atkJaw);

  const jawBone = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.31, 0.12, 0.28)),
    atkMuscleMat,
  );
  jawBone.position.set(0, -0.07, 0.12);
  atkJaw.add(jawBone);

  for (let t = -3; t <= 3; t++) {
    const tooth = new THREE.Mesh(toothGeo, atkTeethMat);
    const angle = t * 0.22;
    tooth.position.set(Math.sin(angle) * 0.12, -0.01, 0.13 + Math.cos(angle) * 0.12);
    atkJaw.add(tooth);
  }

  // Wild Dark Shaggy Hair (layered curved locks draped back & around cheeks/neck)
  const hairCrown = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(0.345, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    atkHairMat,
  );
  hairCrown.position.set(0, 0.31, -0.03);
  hairCrown.rotation.x = -0.18;
  atkHead.add(hairCrown);

  const lockGeo = regGeo(new THREE.ConeGeometry(0.085, 0.62, 6));
  for (let i = 0; i < 14; i++) {
    const ang = -Math.PI * 0.78 + (i / 13) * Math.PI * 1.56;
    // Leave eye-center slightly open, drape messy locks down both sides & back
    const lock = new THREE.Mesh(lockGeo, atkHairMat);
    const sideOffset = Math.sin(ang);
    const backOffset = -Math.cos(ang);
    const isFrontBang = Math.abs(sideOffset) < 0.48 && backOffset > 0;
    lock.scale.set(
      isFrontBang ? 0.55 : 0.95 + (i % 3) * 0.18,
      isFrontBang ? 0.65 : 1.05 + (i % 4) * 0.18,
      0.55,
    );
    lock.position.set(
      sideOffset * 0.31,
      isFrontBang ? 0.42 : 0.26,
      (isFrontBang ? 0.26 : -backOffset * 0.28),
    );
    lock.rotation.x = Math.PI + (isFrontBang ? 0.22 : -0.16);
    lock.rotation.z = sideOffset * -0.22;
    atkHead.add(lock);
  }

  // Muscular Shoulders, Arms, Forearms & Clenched Fists
  const buildAtkArm = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.88, 0.72, 0.02);
    atkChest.add(shoulder);

    // Massive striated deltoid cap
    const deltoid = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.31, 14, 12)),
      atkMuscleMat,
    );
    deltoid.scale.set(1.06, 1.18, 1.02);
    deltoid.position.set(side * 0.04, -0.05, 0);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    // Sculpted bicep/tricep upper arm
    const upperArm = new THREE.Mesh(
      regGeo(
        buildLathe(
          [
            [0.18, -0.78],
            [0.24, -0.42],
            [0.25, -0.18],
            [0.21, 0.0],
          ],
          16,
          1.0,
          1.08,
        ),
      ),
      atkMuscleMat,
    );
    upperArm.position.set(side * 0.05, -0.06, 0);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.05, -0.82, 0);
    shoulder.add(elbow);

    const elbowTendon = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.175, 10, 10)),
      atkTendonMat,
    );
    elbow.add(elbowTendon);

    const forearm = new THREE.Mesh(
      regGeo(
        buildLathe(
          [
            [0.13, -0.76],
            [0.17, -0.52],
            [0.23, -0.2],
            [0.18, 0.0],
          ],
          16,
          0.95,
          1.08,
        ),
      ),
      atkMuscleMat,
    );
    forearm.castShadow = true;
    elbow.add(forearm);

    const wristBand = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.14, 0.13, 0.1, 12)),
      atkTendonMat,
    );
    wristBand.position.y = -0.72;
    elbow.add(wristBand);

    // Massive clenched Titan fist
    const fist = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.24, 0.26, 0.25)),
      atkDeepMuscleMat,
    );
    fist.position.set(0, -0.86, 0.04);
    fist.castShadow = true;
    elbow.add(fist);

    return [shoulder, elbow];
  };

  const [atkLeftShoulder, atkLeftElbow] = buildAtkArm(-1);
  const [atkRightShoulder, atkRightElbow] = buildAtkArm(1);

  // Muscular Thighs, Tendon Knees, Bulging Calves & Feet
  const buildAtkLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.34, -0.1, 0);
    atkHips.add(hip);

    const thigh = new THREE.Mesh(
      regGeo(
        buildLathe(
          [
            [0.21, -0.96],
            [0.29, -0.52],
            [0.34, -0.18],
            [0.29, 0.06],
          ],
          18,
          0.98,
          1.08,
        ),
      ),
      atkMuscleMat,
    );
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.98, 0.02);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.205, 12, 10)),
      atkTendonMat,
    );
    kneeCap.scale.set(1, 0.92, 1.05);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(
      regGeo(
        buildLathe(
          [
            [0.13, -0.98],
            [0.17, -0.68],
            [0.25, -0.34],
            [0.2, 0.0],
          ],
          16,
          0.95,
          1.06,
        ),
      ),
      atkMuscleMat,
    );
    shin.castShadow = true;
    knee.add(shin);

    const achilles = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.44, 8)),
      atkTendonMat,
    );
    achilles.position.set(0, -0.76, -0.12);
    knee.add(achilles);

    const foot = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.26, 0.16, 0.52)),
      atkTendonMat,
    );
    foot.position.set(0, -1.04, 0.12);
    foot.castShadow = true;
    knee.add(foot);

    return [hip, knee];
  };

  const [atkLeftHip, atkLeftKnee] = buildAtkLeg(-1);
  const [atkRightHip, atkRightKnee] = buildAtkLeg(1);

  const atkAuraLight = new THREE.PointLight(0xff4a2b, 2.2, 20, 1.4);
  atkAuraLight.position.set(0, 3.3, 1.2);
  atkRoot.add(atkAuraLight);

  const attacking: AttackingTitanRig = {
    root: atkRoot,
    hips: atkHips,
    spine: atkSpine,
    chest: atkChest,
    neck: atkNeck,
    head: atkHead,
    jawPivot: atkJaw,
    leftShoulder: atkLeftShoulder,
    leftElbow: atkLeftElbow,
    rightShoulder: atkRightShoulder,
    rightElbow: atkRightElbow,
    leftHip: atkLeftHip,
    leftKnee: atkLeftKnee,
    rightHip: atkRightHip,
    rightKnee: atkRightKnee,
    eyeMat: atkEyeMat,
    muscleMat: atkMuscleMat,
    tendonMat: atkTendonMat,
    auraLight: atkAuraLight,
  };

  // =========================================================================
  // PHASE 2 MODEL: THE FOUNDING TITAN (~7.8m towering gaunt skeletal ribcage)
  // =========================================================================
  const fndBoneMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9cdb8,
      map: texSet.boneColor,
      bumpMap: texSet.boneBump,
      bumpScale: 0.055,
      roughness: 0.72,
      metalness: 0.06,
    }),
  );
  const fndSinewMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b2523,
      map: texSet.darkSinewColor,
      bumpMap: texSet.muscleBump,
      bumpScale: 0.045,
      roughness: 0.48,
      metalness: 0.05,
    }),
  );
  const fndCoreMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b120e,
      emissive: 0xd94826,
      emissiveIntensity: 0.85,
      roughness: 0.45,
    }),
  );
  const fndHairMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x101012,
      map: texSet.hairColor,
      roughness: 0.82,
      side: THREE.DoubleSide,
    }),
  );
  const fndEyeMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe49c,
      emissive: 0xffb347,
      emissiveIntensity: 2.8,
      roughness: 0.1,
    }),
  );

  const fndRoot = new THREE.Group();
  const fndHips = new THREE.Group();
  fndHips.position.y = 3.55; // Long towering skeletal legs (~3.55m hip height, ~7.8m total height)
  fndRoot.add(fndHips);

  // Exposed skeletal Pelvis (Iliac wings + sacrum + hollowed groin)
  const pelvisCenter = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.28, 0.22, 0.34, 10)),
    fndBoneMat,
  );
  fndHips.add(pelvisCenter);

  for (const side of [-1, 1]) {
    const iliac = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.46, 0.38, 0.26)),
      fndBoneMat,
    );
    iliac.position.set(side * 0.32, 0.1, 0.02);
    iliac.rotation.z = side * -0.35;
    iliac.rotation.y = side * 0.22;
    iliac.castShadow = true;
    fndHips.add(iliac);

    // Gaunt glute/hip sinew strip
    const glute = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.22, 10, 8)),
      fndSinewMat,
    );
    glute.scale.set(0.95, 1.15, 0.85);
    glute.position.set(side * 0.24, -0.06, -0.16);
    fndHips.add(glute);
  }

  // Elongated Lower Spine (exposed segmented lumbar vertebrae)
  const fndLowerSpine = new THREE.Group();
  fndLowerSpine.position.y = 0.24;
  fndHips.add(fndLowerSpine);

  const vertBodyGeo = regGeo(new THREE.CylinderGeometry(0.15, 0.17, 0.16, 10));
  const vertProcessGeo = regGeo(new THREE.BoxGeometry(0.08, 0.12, 0.28));
  const sinewCoreLumbar = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.22, 0.19, 1.05, 10)),
    fndSinewMat,
  );
  sinewCoreLumbar.position.set(0, 0.52, 0.06);
  fndLowerSpine.add(sinewCoreLumbar);

  for (let v = 0; v < 6; v++) {
    const vy = 0.08 + v * 0.18;
    const disc = new THREE.Mesh(vertBodyGeo, fndBoneMat);
    disc.position.set(0, vy, -0.06);
    fndLowerSpine.add(disc);

    const dorsalSpike = new THREE.Mesh(vertProcessGeo, fndBoneMat);
    dorsalSpike.position.set(0, vy, -0.24);
    dorsalSpike.rotation.x = -0.35;
    fndLowerSpine.add(dorsalSpike);
  }

  // Enormous Hollow Rib Cage & Extended Dorsal Spine (Upper Spine)
  const fndUpperSpine = new THREE.Group();
  fndUpperSpine.position.y = 1.06;
  fndLowerSpine.add(fndUpperSpine);

  const fndRibCage = new THREE.Group();
  fndUpperSpine.add(fndRibCage);

  // Subtle glowing dark ribcage core (visible behind gaps between pale ribs!)
  const spineInnerCore = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.26, 0.18, 1.9, 10)),
    fndCoreMat,
  );
  spineInnerCore.position.set(0, 1.05, -0.14);
  fndRibCage.add(spineInnerCore);

  // Extended thoracic spine + flaring dorsal bone spikes down back
  for (let v = 0; v < 12; v++) {
    const vy = 0.12 + v * 0.185;
    const t = v / 11;
    const zBack = -0.36 - Math.sin(t * Math.PI) * 0.22;

    const thoracicVert = new THREE.Mesh(vertBodyGeo, fndBoneMat);
    thoracicVert.scale.set(1.1, 1.05, 1.15);
    thoracicVert.position.set(0, vy, zBack + 0.14);
    fndRibCage.add(thoracicVert);

    const dorsalSpike = new THREE.Mesh(
      regGeo(new THREE.ConeGeometry(0.07, 0.36 + (v > 6 ? 0.12 : 0), 5)),
      fndBoneMat,
    );
    dorsalSpike.position.set(0, vy, zBack - 0.12);
    dorsalSpike.rotation.x = -Math.PI * 0.62;
    fndRibCage.add(dorsalSpike);
  }

  // Central Sternum Shield Bone at the front of the ribcage
  const sternumBone = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.2, 1.48, 0.13)),
    fndBoneMat,
  );
  sternumBone.position.set(0, 1.38, 0.62);
  sternumBone.rotation.x = -0.12;
  fndRibCage.add(sternumBone);

  // 11 pairs of sculpted curved TubeGeometry ribs forming a massive open hollow cage!
  for (let r = 0; r < 11; r++) {
    const t = r / 10; // 0 bottom -> 1 top collarbone
    const yBase = 0.26 + t * 1.82;
    const widthCurve = 0.56 + Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92) * 0.68;
    const depthFront = 0.38 + Math.sin(t * Math.PI * 0.9) * 0.32;
    const zSpine = -0.34 - Math.sin(t * Math.PI) * 0.16;

    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.1, yBase + 0.08, zSpine + 0.08),
        new THREE.Vector3(side * (widthCurve * 0.68), yBase + 0.04, zSpine * 0.25),
        new THREE.Vector3(side * widthCurve, yBase - 0.08, 0.16),
        new THREE.Vector3(
          side * (r < 3 ? widthCurve * 0.42 : 0.12),
          yBase - 0.18,
          r < 3 ? depthFront * 0.65 : depthFront,
        ),
      ]);
      const ribGeo = regGeo(new THREE.TubeGeometry(curve, 12, 0.048 - (1 - t) * 0.008, 7, false));
      const ribMesh = new THREE.Mesh(ribGeo, fndBoneMat);
      ribMesh.castShadow = true;
      fndRibCage.add(ribMesh);
    }
  }

  // Broad Clavicle Collarbone + Winged Scapulae Shoulder Blades
  for (const side of [-1, 1]) {
    const clavicle = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.065, 0.075, 1.15, 8)),
      fndBoneMat,
    );
    clavicle.position.set(side * 0.56, 2.24, 0.34);
    clavicle.rotation.z = side * 1.44;
    clavicle.rotation.y = side * -0.35;
    fndRibCage.add(clavicle);

    const scapula = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.54, 0.68, 0.12)),
      fndBoneMat,
    );
    scapula.position.set(side * 0.58, 1.92, -0.42);
    scapula.rotation.z = side * -0.24;
    scapula.rotation.y = side * 0.26;
    fndRibCage.add(scapula);
  }

  // Gaunt Exposed Muscular Neck & Haunting Skull Head + Long Dark Hair
  const fndNeck = new THREE.Group();
  fndNeck.position.y = 2.28;
  fndUpperSpine.add(fndNeck);

  const fndNeckVerts = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.14, 0.19, 0.52, 10)),
    fndBoneMat,
  );
  fndNeckVerts.position.set(0, 0.24, -0.05);
  fndNeck.add(fndNeckVerts);

  for (const side of [-1, 1]) {
    const neckSinew = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.04, 0.07, 0.52, 8)),
      fndSinewMat,
    );
    neckSinew.position.set(side * 0.12, 0.24, 0.08);
    neckSinew.rotation.z = side * 0.2;
    fndNeck.add(neckSinew);
  }

  const fndHead = new THREE.Group();
  fndHead.position.y = 0.52;
  fndNeck.add(fndHead);

  // Elongated narrow skull-like face
  const fndSkull = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(0.31, 16, 14)),
    fndSinewMat,
  );
  fndSkull.scale.set(0.76, 1.24, 0.96);
  fndSkull.position.set(0, 0.32, 0.02);
  fndSkull.castShadow = true;
  fndHead.add(fndSkull);

  const cheekboneBone = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.36, 0.12, 0.24)),
    fndBoneMat,
  );
  cheekboneBone.position.set(0, 0.24, 0.18);
  fndHead.add(cheekboneBone);

  const fndSocketGeo = regGeo(new THREE.SphereGeometry(0.065, 8, 8));
  const fndEyeGeo = regGeo(new THREE.SphereGeometry(0.032, 8, 8));
  const darkVoidMat = regMat(new THREE.MeshStandardMaterial({ color: 0x0b090a, roughness: 0.9 }));
  for (const side of [-1, 1]) {
    const sock = new THREE.Mesh(fndSocketGeo, darkVoidMat);
    sock.scale.set(1.05, 0.72, 0.55);
    sock.position.set(side * 0.1, 0.34, 0.25);
    fndHead.add(sock);

    const eye = new THREE.Mesh(fndEyeGeo, fndEyeMat);
    eye.position.set(side * 0.1, 0.34, 0.27);
    fndHead.add(eye);
  }

  // Gaunt Hinged Skeletal Jaw
  const fndJaw = new THREE.Group();
  fndJaw.position.set(0, 0.12, 0.04);
  fndHead.add(fndJaw);

  const fndJawMesh = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.22, 0.18, 0.26)),
    fndBoneMat,
  );
  fndJawMesh.position.set(0, -0.08, 0.11);
  fndJaw.add(fndJawMesh);

  // Long black stringy curtain hair framing the hollowed skull face and trailing down back
  const fndHairCrown = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(0.33, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    fndHairMat,
  );
  fndHairCrown.scale.set(0.84, 1.05, 0.98);
  fndHairCrown.position.set(0, 0.36, -0.02);
  fndHead.add(fndHairCrown);

  const longHairGeo = regGeo(new THREE.ConeGeometry(0.075, 1.32, 6));
  for (let h = 0; h < 12; h++) {
    const ang = (h / 11) * Math.PI * 1.7 - Math.PI * 0.85;
    const strand = new THREE.Mesh(longHairGeo, fndHairMat);
    const sx = Math.sin(ang);
    const sz = -Math.cos(ang);
    strand.scale.set(0.75, 0.92 + (h % 3) * 0.18, 0.45);
    strand.position.set(sx * 0.26, 0.02, sz * 0.26);
    strand.rotation.x = Math.PI - 0.08;
    strand.rotation.z = sx * -0.1;
    fndHead.add(strand);
  }

  // Long Slender Skeletal & Stripped-Sinew Arms + Huge Bony Clawed Hands
  const buildFoundingArm = (side: -1 | 1): [THREE.Group, THREE.Group, THREE.Group] => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 1.18, 2.08, 0.04);
    fndUpperSpine.add(shoulder);

    // Skeletal shoulder joint + thin deltoid sinew
    const joint = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.24, 12, 10)),
      fndBoneMat,
    );
    shoulder.add(joint);

    const upperSinew = new THREE.Mesh(
      regGeo(
        buildLathe(
          [
            [0.09, -1.42],
            [0.145, -0.75],
            [0.185, -0.22],
            [0.15, 0.0],
          ],
          14,
          0.9,
          0.95,
        ),
      ),
      fndSinewMat,
    );
    upperSinew.castShadow = true;
    shoulder.add(upperSinew);

    // Exposed humerus bone ridge along outer side
    const humerus = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.055, 0.065, 1.35, 8)),
      fndBoneMat,
    );
    humerus.position.set(side * 0.08, -0.72, 0);
    shoulder.add(humerus);

    const elbow = new THREE.Group();
    elbow.position.set(0, -1.44, 0);
    shoulder.add(elbow);

    const elbowBone = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.14, 10, 8)),
      fndBoneMat,
    );
    elbow.add(elbowBone);

    const forearmSinew = new THREE.Mesh(
      regGeo(
        buildLathe(
          [
            [0.075, -1.46],
            [0.105, -0.82],
            [0.145, -0.25],
            [0.11, 0.0],
          ],
          14,
          0.88,
          0.96,
        ),
      ),
      fndSinewMat,
    );
    forearmSinew.castShadow = true;
    elbow.add(forearmSinew);

    const ulnaBone = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.045, 0.055, 1.4, 8)),
      fndBoneMat,
    );
    ulnaBone.position.set(side * 0.06, -0.74, -0.02);
    elbow.add(ulnaBone);

    const hand = new THREE.Group();
    hand.position.set(0, -1.48, 0);
    elbow.add(hand);

    const palmBone = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.19, 0.28, 0.14)),
      fndBoneMat,
    );
    palmBone.position.y = -0.14;
    hand.add(palmBone);

    // 4 Elongated skeletal claw fingers
    const fingerGeo = regGeo(new THREE.ConeGeometry(0.026, 0.36, 5));
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(fingerGeo, fndBoneMat);
      finger.position.set((f - 1.5) * 0.045, -0.42, 0.04);
      finger.rotation.x = Math.PI + 0.25;
      hand.add(finger);
    }

    return [shoulder, elbow, hand];
  };

  const [fndLeftShoulder, fndLeftElbow, fndLeftHand] = buildFoundingArm(-1);
  const [fndRightShoulder, fndRightElbow, fndRightHand] = buildFoundingArm(1);

  // Towering Gaunt Legs with Exposed Femur, Patella, Tibia & Bony Feet
  const buildFoundingLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.42, -0.14, 0);
    fndHips.add(hip);

    const thigh = new THREE.Mesh(
      regGeo(
        buildLathe(
          [
            [0.13, -1.68],
            [0.21, -0.92],
            [0.26, -0.3],
            [0.21, 0.06],
          ],
          14,
          0.88,
          0.96,
        ),
      ),
      fndSinewMat,
    );
    thigh.castShadow = true;
    hip.add(thigh);

    const femurRidge = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.065, 0.07, 1.58, 8)),
      fndBoneMat,
    );
    femurRidge.position.set(side * 0.09, -0.84, 0.06);
    hip.add(femurRidge);

    const knee = new THREE.Group();
    knee.position.set(0, -1.7, 0.03);
    hip.add(knee);

    const patella = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.16, 10, 8)),
      fndBoneMat,
    );
    knee.add(patella);

    const calf = new THREE.Mesh(
      regGeo(
        buildLathe(
          [
            [0.085, -1.68],
            [0.125, -1.1],
            [0.19, -0.52],
            [0.14, 0.0],
          ],
          14,
          0.88,
          0.98,
        ),
      ),
      fndSinewMat,
    );
    calf.castShadow = true;
    knee.add(calf);

    const tibiaRidge = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.055, 0.06, 1.62, 8)),
      fndBoneMat,
    );
    tibiaRidge.position.set(0, -0.84, 0.08);
    knee.add(tibiaRidge);

    const foot = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.28, 0.16, 0.72)),
      fndBoneMat,
    );
    foot.position.set(0, -1.74, 0.18);
    foot.castShadow = true;
    knee.add(foot);

    return [hip, knee];
  };

  const [fndLeftHip, fndLeftKnee] = buildFoundingLeg(-1);
  const [fndRightHip, fndRightKnee] = buildFoundingLeg(1);

  const fndAuraLight = new THREE.PointLight(0xffb44c, 3.0, 28, 1.25);
  fndAuraLight.position.set(0, 5.2, 0.4);
  fndRoot.add(fndAuraLight);

  const founding: FoundingTitanRig = {
    root: fndRoot,
    hips: fndHips,
    lowerSpine: fndLowerSpine,
    upperSpine: fndUpperSpine,
    ribCage: fndRibCage,
    neck: fndNeck,
    head: fndHead,
    jawPivot: fndJaw,
    leftShoulder: fndLeftShoulder,
    leftElbow: fndLeftElbow,
    leftHand: fndLeftHand,
    rightShoulder: fndRightShoulder,
    rightElbow: fndRightElbow,
    rightHand: fndRightHand,
    leftHip: fndLeftHip,
    leftKnee: fndLeftKnee,
    rightHip: fndRightHip,
    rightKnee: fndRightKnee,
    eyeMat: fndEyeMat,
    boneMat: fndBoneMat,
    sinewMat: fndSinewMat,
    coreMat: fndCoreMat,
    auraLight: fndAuraLight,
  };

  return {
    attacking,
    founding,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      texSet.textures.forEach((t) => t.dispose());
    },
  };
}

/**
 * Builds a dedicated Founding Titan Shadow companion rig (VARKON — SHADOW OF RAW):
 * Dark obsidian ribcage + extended dorsal spine + spectral claw arms + glowing violet-blue shadow core.
 * Completely distinct from generic knight shadows and the living Attacking Titan.
 */
export function buildFoundingTitanShadowRig(accentHex = 0x7c3aed): FoundingTitanShadowRig {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.MeshStandardMaterial[] = [];
  const regG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regM = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
    mats.push(m);
    return m;
  };

  const boneObsidianMat = regM(
    new THREE.MeshStandardMaterial({
      color: 0x161426,
      emissive: 0x2a145c,
      emissiveIntensity: 0.55,
      roughness: 0.42,
      metalness: 0.28,
      transparent: true,
      opacity: 0.96,
    }),
  );

  const sinewVoidMat = regM(
    new THREE.MeshStandardMaterial({
      color: 0x090814,
      emissive: accentHex,
      emissiveIntensity: 0.32,
      roughness: 0.62,
      metalness: 0.2,
      transparent: true,
      opacity: 0.94,
    }),
  );

  const coreMat = regM(
    new THREE.MeshStandardMaterial({
      color: 0x9333ea,
      emissive: 0x60a5fa,
      emissiveIntensity: 1.9,
      roughness: 0.2,
      metalness: 0.15,
      transparent: true,
      opacity: 0.92,
    }),
  );

  const eyeMat = regM(
    new THREE.MeshStandardMaterial({
      color: 0xa8e8ff,
      emissive: 0x7dd3fc,
      emissiveIntensity: 2.8,
      roughness: 0.15,
      transparent: true,
      opacity: 1,
    }),
  );

  const root = new THREE.Group();
  root.scale.setScalar(0.36);

  const hips = new THREE.Group();
  hips.position.y = 3.55;
  root.add(hips);

  const pelvis = new THREE.Mesh(regG(new THREE.BoxGeometry(1.15, 0.44, 0.72)), boneObsidianMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const lowerSpine = new THREE.Group();
  lowerSpine.position.y = 0.22;
  hips.add(lowerSpine);

  const lumbarCore = new THREE.Mesh(
    regG(new THREE.CylinderGeometry(0.18, 0.16, 1.0, 8)),
    sinewVoidMat,
  );
  lumbarCore.position.set(0, 0.5, 0.04);
  lowerSpine.add(lumbarCore);

  const vertGeo = regG(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 8));
  const dorsalGeo = regG(new THREE.ConeGeometry(0.068, 0.34, 5));
  for (let v = 0; v < 5; v++) {
    const disc = new THREE.Mesh(vertGeo, boneObsidianMat);
    disc.position.set(0, 0.1 + v * 0.2, -0.08);
    lowerSpine.add(disc);
    const spike = new THREE.Mesh(dorsalGeo, boneObsidianMat);
    spike.position.set(0, 0.1 + v * 0.2, -0.24);
    spike.rotation.x = -Math.PI * 0.65;
    lowerSpine.add(spike);
  }

  const upperSpine = new THREE.Group();
  upperSpine.position.y = 1.0;
  lowerSpine.add(upperSpine);

  const ribCage = new THREE.Group();
  upperSpine.add(ribCage);

  const shadowCore = new THREE.Mesh(
    regG(new THREE.CylinderGeometry(0.24, 0.17, 1.85, 10)),
    coreMat,
  );
  shadowCore.position.set(0, 1.05, -0.1);
  ribCage.add(shadowCore);

  // Extended dorsal spine with jagged spikes
  for (let v = 0; v < 10; v++) {
    const t = v / 9;
    const vy = 0.15 + v * 0.21;
    const zBack = -0.34 - Math.sin(t * Math.PI) * 0.2;
    const tv = new THREE.Mesh(vertGeo, boneObsidianMat);
    tv.position.set(0, vy, zBack + 0.12);
    ribCage.add(tv);

    const sp = new THREE.Mesh(dorsalGeo, boneObsidianMat);
    sp.scale.setScalar(1.15);
    sp.position.set(0, vy, zBack - 0.14);
    sp.rotation.x = -Math.PI * 0.64;
    ribCage.add(sp);
  }

  // Sternum Crest
  const sternum = new THREE.Mesh(regG(new THREE.BoxGeometry(0.18, 1.4, 0.14)), boneObsidianMat);
  sternum.position.set(0, 1.35, 0.58);
  sternum.rotation.x = -0.12;
  ribCage.add(sternum);

  // 8 Pairs of Curved Shadow Skeleton Ribs
  for (let r = 0; r < 8; r++) {
    const t = r / 7;
    const yBase = 0.28 + t * 1.78;
    const widthCurve = 0.54 + Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92) * 0.62;
    const depthFront = 0.36 + Math.sin(t * Math.PI * 0.9) * 0.28;
    const zSpine = -0.32 - Math.sin(t * Math.PI) * 0.15;

    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.1, yBase + 0.06, zSpine + 0.08),
        new THREE.Vector3(side * (widthCurve * 0.68), yBase + 0.03, zSpine * 0.25),
        new THREE.Vector3(side * widthCurve, yBase - 0.07, 0.15),
        new THREE.Vector3(side * (r < 2 ? widthCurve * 0.42 : 0.11), yBase - 0.16, depthFront),
      ]);
      const ribMesh = new THREE.Mesh(
        regG(new THREE.TubeGeometry(curve, 10, 0.048, 6, false)),
        boneObsidianMat,
      );
      ribMesh.castShadow = true;
      ribCage.add(ribMesh);
    }
  }

  // Head + Shadow Mane + Glowing Spectral Eyes
  const head = new THREE.Group();
  head.position.set(0, 2.58, 0.04);
  upperSpine.add(head);

  const skull = new THREE.Mesh(regG(new THREE.SphereGeometry(0.3, 12, 10)), sinewVoidMat);
  skull.scale.set(0.78, 1.22, 0.96);
  skull.position.set(0, 0.34, 0.02);
  skull.castShadow = true;
  head.add(skull);

  const crownSpire = new THREE.Mesh(regG(new THREE.ConeGeometry(0.11, 0.46, 5)), boneObsidianMat);
  crownSpire.position.set(0, 0.76, -0.05);
  crownSpire.rotation.x = -0.25;
  head.add(crownSpire);

  const eyeGeo = regG(new THREE.SphereGeometry(0.042, 8, 8));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.1, 0.36, 0.27);
    head.add(eye);
  }

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.14, 0.04);
  head.add(jawPivot);
  const jawMesh = new THREE.Mesh(regG(new THREE.BoxGeometry(0.22, 0.17, 0.24)), boneObsidianMat);
  jawMesh.position.set(0, -0.08, 0.1);
  jawPivot.add(jawMesh);

  // Spectral Shadow Mane Strands trailing back
  const hairGeo = regG(new THREE.ConeGeometry(0.072, 1.25, 5));
  for (let h = 0; h < 9; h++) {
    const ang = (h / 8) * Math.PI * 1.6 - Math.PI * 0.8;
    const strand = new THREE.Mesh(hairGeo, sinewVoidMat);
    strand.position.set(Math.sin(ang) * 0.25, 0.06, -Math.cos(ang) * 0.25);
    strand.rotation.x = Math.PI - 0.1;
    head.add(strand);
  }

  // Long Clawed Skeletal Arms
  const buildShadowArm = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 1.12, 2.02, 0.04);
    upperSpine.add(shoulder);

    const joint = new THREE.Mesh(regG(new THREE.SphereGeometry(0.22, 10, 8)), boneObsidianMat);
    shoulder.add(joint);

    const upper = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.11, 0.14, 1.38, 8)), sinewVoidMat);
    upper.position.y = -0.7;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -1.42;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.08, 0.12, 1.4, 8)), boneObsidianMat);
    fore.position.y = -0.72;
    fore.castShadow = true;
    elbow.add(fore);

    const clawGeo = regG(new THREE.ConeGeometry(0.032, 0.42, 5));
    for (let c = 0; c < 3; c++) {
      const claw = new THREE.Mesh(clawGeo, coreMat);
      claw.position.set((c - 1) * 0.06, -1.56, 0.05);
      claw.rotation.x = Math.PI + 0.24;
      elbow.add(claw);
    }

    return [shoulder, elbow];
  };

  const [leftShoulder, leftElbow] = buildShadowArm(-1);
  const [rightShoulder, rightElbow] = buildShadowArm(1);

  // Towering Gaunt Legs
  const buildShadowLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.4, -0.14, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.14, 0.19, 1.68, 8)), sinewVoidMat);
    thigh.position.y = -0.84;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -1.7;
    hip.add(knee);

    const shin = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.09, 0.13, 1.65, 8)), boneObsidianMat);
    shin.position.y = -0.84;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Mesh(regG(new THREE.BoxGeometry(0.28, 0.15, 0.68)), boneObsidianMat);
    foot.position.set(0, -1.72, 0.18);
    knee.add(foot);

    return [hip, knee];
  };

  const [leftHip, leftKnee] = buildShadowLeg(-1);
  const [rightHip, rightKnee] = buildShadowLeg(1);

  const auraLight = new THREE.PointLight(0x7c3aed, 1.8, 12, 1.5);
  auraLight.position.set(0, 3.8, 0.4);
  root.add(auraLight);

  return {
    root,
    hips,
    lowerSpine,
    upperSpine,
    ribCage,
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
    eyeMat,
    coreMat,
    shadowMaterials: mats,
    auraLight,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

