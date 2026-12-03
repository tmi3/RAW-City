import * as THREE from 'three';
import { TimeOfDay } from '../types/game';
import { MaterialLibrary } from './materials';

interface SkyPreset {
  zenith: THREE.Color;
  horizon: THREE.Color;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  lanternEmissive: number;
  exposure: number;
}

const PRESETS: Record<TimeOfDay, SkyPreset> = {
  dawn: {
    zenith: new THREE.Color(0x3b5878),
    horizon: new THREE.Color(0xe6b58f),
    sunColor: new THREE.Color(0xffbe85),
    sunIntensity: 1.75,
    hemiSky: new THREE.Color(0x88a8c9),
    hemiGround: new THREE.Color(0x6e5440),
    hemiIntensity: 0.72,
    fogColor: new THREE.Color(0xd9b393),
    fogDensity: 0.0042,
    sunElevationDeg: 14,
    sunAzimuthDeg: 62,
    lanternEmissive: 1.4,
    exposure: 1.05,
  },
  noon: {
    zenith: new THREE.Color(0x3a76b2),
    horizon: new THREE.Color(0xcde0ec),
    sunColor: new THREE.Color(0xfff5e4),
    sunIntensity: 2.35,
    hemiSky: new THREE.Color(0xa6cbe8),
    hemiGround: new THREE.Color(0x8a7558),
    hemiIntensity: 0.85,
    fogColor: new THREE.Color(0xcfdce5),
    fogDensity: 0.0032,
    sunElevationDeg: 62,
    sunAzimuthDeg: 135,
    lanternEmissive: 0.1,
    exposure: 1.0,
  },
  golden: {
    zenith: new THREE.Color(0x355b88),
    horizon: new THREE.Color(0xecc28e),
    sunColor: new THREE.Color(0xffcd8a),
    sunIntensity: 2.2,
    hemiSky: new THREE.Color(0x8fb2d4),
    hemiGround: new THREE.Color(0x7c5c3e),
    hemiIntensity: 0.76,
    fogColor: new THREE.Color(0xddc09a),
    fogDensity: 0.0038,
    sunElevationDeg: 22,
    sunAzimuthDeg: 225,
    lanternEmissive: 0.75,
    exposure: 1.08,
  },
  dusk: {
    zenith: new THREE.Color(0x162238),
    horizon: new THREE.Color(0x9a6458),
    sunColor: new THREE.Color(0xff8e5c),
    sunIntensity: 1.1,
    hemiSky: new THREE.Color(0x4b6285),
    hemiGround: new THREE.Color(0x382c24),
    hemiIntensity: 0.65,
    fogColor: new THREE.Color(0x6d5250),
    fogDensity: 0.0048,
    sunElevationDeg: 7,
    sunAzimuthDeg: 262,
    lanternEmissive: 2.6,
    exposure: 1.15,
  },
};

export class AtmosphereSystem {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly fillLight: THREE.DirectionalLight;
  private readonly skyDome: THREE.Mesh;
  private readonly skyUniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
  };
  private readonly dustPoints: THREE.Points;
  private readonly sunDirection = new THREE.Vector3(0.5, 0.5, 0.5).normalize();
  private readonly bgColor = new THREE.Color(0xddc09a);
  private readonly shadowDistance = 58;
  private currentShadowSize: number;

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    this.currentShadowSize = isSoftwareGl ? 1024 : 2048;
    // 1. Procedural Atmospheric Sky Dome
    this.skyUniforms = {
      uZenith: { value: new THREE.Color(0x355b88) },
      uHorizon: { value: new THREE.Color(0xecc28e) },
      uSunDir: { value: this.sunDirection.clone() },
      uSunColor: { value: new THREE.Color(0xffcd8a) },
    };

    const skyGeo = new THREE.SphereGeometry(520, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldDir;
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          float skyCurve = pow(h, 0.52);
          vec3 col = mix(uHorizon, uZenith, skyCurve);

          // Warm horizon atmospheric scatter toward sun
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 10.0) * 0.28;
          // Crisp solar disc
          col += uSunColor * smoothstep(0.9982, 0.9994, sunDot) * 1.4;

          // Ground bounce below horizon
          if (dir.y < 0.0) {
            col = mix(uHorizon, uHorizon * 0.55, clamp(-dir.y * 4.0, 0.0, 1.0));
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.frustumCulled = false;
    scene.add(this.skyDome);

    // 2. Three-Point Outdoor Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x8fb2d4, 0x7c5c3e, 0.76);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffcd8a, 2.2);
    this.sunLight.castShadow = !isSoftwareGl;
    this.sunLight.shadow.mapSize.width = isSoftwareGl ? 1024 : 2048;
    this.sunLight.shadow.mapSize.height = isSoftwareGl ? 1024 : 2048;
    const d = this.shadowDistance;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 220;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Cool opposite bounce fill (no shadow cast)
    this.fillLight = new THREE.DirectionalLight(0x9ab8d9, 0.35);
    this.fillLight.position.set(-40, 25, -40);
    scene.add(this.fillLight);

    // 3. Horizon-matched Exponential Fog
    scene.fog = new THREE.FogExp2(0xddc09a, 0.0038);

    // 4. Floating sunlit atmospheric dust motes
    const moteCount = 320;
    const positions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = 0.6 + Math.random() * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xffe4bc,
      size: 0.09,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(moteGeo, moteMat);
    this.dustPoints.frustumCulled = false;
    scene.add(this.dustPoints);
  }

  public applyTimeOfDay(
    tod: TimeOfDay,
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    materials: MaterialLibrary,
    shadowsEnabled: boolean,
    isSoftwareGl: boolean,
  ): void {
    const p = PRESETS[tod];
    const elev = THREE.MathUtils.degToRad(p.sunElevationDeg);
    const azim = THREE.MathUtils.degToRad(p.sunAzimuthDeg);

    this.sunDirection.set(
      Math.cos(elev) * Math.cos(azim),
      Math.sin(elev),
      Math.cos(elev) * Math.sin(azim),
    ).normalize();

    this.skyUniforms.uZenith.value.copy(p.zenith);
    this.skyUniforms.uHorizon.value.copy(p.horizon);
    this.skyUniforms.uSunDir.value.copy(this.sunDirection);
    this.skyUniforms.uSunColor.value.copy(p.sunColor);

    this.sunLight.color.copy(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.castShadow = shadowsEnabled && !isSoftwareGl;

    this.hemiLight.color.copy(p.hemiSky);
    this.hemiLight.groundColor.copy(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(p.fogColor);
      scene.fog.density = p.fogDensity;
    }
    this.bgColor.copy(p.fogColor);
    scene.background = this.bgColor;

    renderer.toneMappingExposure = p.exposure;
    materials.lanternGlow.emissiveIntensity = p.lanternEmissive;
  }

  public setShadowQuality(quality: 'low' | 'medium' | 'high', isSoftwareGl: boolean): void {
    const target = isSoftwareGl ? 512 : quality === 'low' ? 512 : quality === 'medium' ? 1024 : 2048;
    if (this.currentShadowSize === target) return;
    this.currentShadowSize = target;
    this.sunLight.shadow.mapSize.set(target, target);
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
    this.sunLight.shadow.needsUpdate = true;
  }

  public setUndergroundArenaMode(
    enabled: boolean,
    tod: TimeOfDay,
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    materials: MaterialLibrary,
    shadowsEnabled: boolean,
    isSoftwareGl: boolean,
  ): void {
    if (!enabled) {
      this.skyDome.visible = true;
      this.dustPoints.visible = true;
      this.fillLight.intensity = 0.35;
      this.applyTimeOfDay(tod, scene, renderer, materials, shadowsEnabled, isSoftwareGl);
      return;
    }

    this.skyDome.visible = false;
    this.dustPoints.visible = false;
    this.sunLight.intensity = 0.12;
    this.sunLight.castShadow = false;
    this.hemiLight.color.setHex(0x284163);
    this.hemiLight.groundColor.setHex(0x0c1018);
    this.hemiLight.intensity = 0.55;
    this.fillLight.intensity = 0.28;
    this.bgColor.setHex(0x070b14);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(this.bgColor);
      scene.fog.density = 0.011;
    }
    scene.background = this.bgColor;
    renderer.toneMappingExposure = 1.18;
  }

  public update(playerPos: THREE.Vector3, elapsed: number): void {
    // Keep sky dome centered on camera/player
    this.skyDome.position.set(playerPos.x, 0, playerPos.z);

    // Follow player with directional shadow frustum (snapped to texel grid to avoid shadow shimmer)
    const snap = 1.0;
    const tx = Math.round(playerPos.x / snap) * snap;
    const tz = Math.round(playerPos.z / snap) * snap;
    this.sunLight.target.position.set(tx, 0, tz);
    this.sunLight.position.set(
      tx + this.sunDirection.x * 110,
      this.sunDirection.y * 110,
      tz + this.sunDirection.z * 110,
    );

    // Gently drift atmospheric dust motes around player
    this.dustPoints.position.set(
      playerPos.x + Math.sin(elapsed * 0.12) * 2.5,
      Math.sin(elapsed * 0.25) * 0.4,
      playerPos.z + Math.cos(elapsed * 0.1) * 2.5,
    );
  }

  public dispose(): void {
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
  }
}
