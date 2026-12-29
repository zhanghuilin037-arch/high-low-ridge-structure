import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

document.documentElement.dataset.appStage = "module-loaded";

const canvas = document.querySelector("#scene-canvas");
const loadingScreen = document.querySelector("#loading-screen");
const loadProgress = document.querySelector("#load-progress");
const loadPercent = document.querySelector("#load-percent");
const errorBanner = document.querySelector("#error-banner");
const errorText = document.querySelector("#error-text");
const labelsRoot = document.querySelector("#labels");

const state = {
  hour: 12,
  highFilm: 100,
  lowFilm: 100,
  vent: 100,
  highFilmOn: true,
  lowFilmOn: true,
  gableOn: true,
  ventOn: true,
  structureOn: true,
  mode: "solid",
  labels: true,
  tour: true,
  cameraIndex: 0,
};

// Camera positions are in the normalized glTF/Three.js coordinate system.
const cameraViews = [
  { name: "主视觉", position: new THREE.Vector3(24.5, 15.2, 27.5), target: new THREE.Vector3(0, 2.55, 0) },
  { name: "屋架", position: new THREE.Vector3(10.2, 8.4, 17.2), target: new THREE.Vector3(0.1, 3.25, 0) },
  { name: "山墙", position: new THREE.Vector3(0, 5.6, 33.0), target: new THREE.Vector3(0, 3.05, 0) },
  { name: "内视", position: new THREE.Vector3(0.0, 2.15, -8.2), target: new THREE.Vector3(0, 2.45, 3.0) },
  { name: "俯视", position: new THREE.Vector3(0.01, 39.0, 0.01), target: new THREE.Vector3(0, 0.8, 0) },
  { name: "细部", position: new THREE.Vector3(7.4, 5.6, 12.0), target: new THREE.Vector3(0.8, 3.65, 0) },
];

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x233a44);
scene.fog = new THREE.FogExp2(0x395862, 0.0042);

// Same sky-dome structure as the double-ridge greenhouse website.
const skyUniforms = {
  uTopColor: { value: new THREE.Color(0x7faec8) },
  uHorizonColor: { value: new THREE.Color(0xc8d8d1) },
  uGroundColor: { value: new THREE.Color(0x66796a) },
  uSunColor: { value: new THREE.Color(0xffe7bd) },
  uSunDirection: { value: new THREE.Vector3(0, 1, 0) },
  uDaylight: { value: 1 },
};
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(180, 40, 24),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDirection;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDirection;
      uniform float uDaylight;
      void main() {
        float h = clamp(vDirection.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 lower = mix(uGroundColor, uHorizonColor, smoothstep(0.18, 0.51, h));
        vec3 sky = mix(lower, uTopColor, smoothstep(0.46, 0.96, h));
        float sunAmount = max(dot(normalize(vDirection), normalize(uSunDirection)), 0.0);
        float halo = pow(sunAmount, 20.0) * 0.16 + pow(sunAmount, 220.0) * 0.8;
        sky += uSunColor * halo * mix(0.16, 1.0, uDaylight);
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  }),
);
skyDome.renderOrder = -1000;
skyDome.frustumCulled = false;
scene.add(skyDome);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.copy(cameraViews[0].position);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.target.copy(cameraViews[0].target);
controls.minDistance = 2;
controls.maxDistance = 95;
controls.minPolarAngle = 0.035;
controls.maxPolarAngle = Math.PI * 0.94;
controls.screenSpacePanning = true;
controls.zoomToCursor = true;

const hemisphere = new THREE.HemisphereLight(0xd7e6df, 0x283a35, 1.65);
scene.add(hemisphere);

const sun = new THREE.DirectionalLight(0xffe4b8, 3.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -27;
sun.shadow.camera.right = 27;
sun.shadow.camera.top = 24;
sun.shadow.camera.bottom = -24;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 100;
sun.shadow.bias = -0.00035;
scene.add(sun);

const rim = new THREE.DirectionalLight(0x8ed5d0, 1.3);
rim.position.set(-24, 16, 24);
scene.add(rim);

const moon = new THREE.DirectionalLight(0xa8c8e6, 0.0);
moon.position.set(-18, 28, 17);
scene.add(moon);

// Ground rings and subtle survey grid retain the greenhouse site's visual language.
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(72, 96),
  new THREE.MeshStandardMaterial({ color: 0x60766d, roughness: 0.96, metalness: 0 }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(92, 46, 0x93aaa1, 0x586f69);
grid.position.y = 0.008;
grid.material.transparent = true;
grid.material.opacity = 0.22;
scene.add(grid);

for (const radius of [21, 29, 38]) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius, radius + 0.035, 128),
    new THREE.MeshBasicMaterial({
      color: radius === 21 ? 0xa6c1b7 : 0x6d8880,
      transparent: true,
      opacity: radius === 21 ? 0.34 : 0.22,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.015;
  scene.add(ring);
}

const starPositions = [];
for (let i = 0; i < 460; i += 1) {
  const theta = Math.random() * Math.PI * 2;
  const radius = 85 + Math.random() * 110;
  const height = 18 + Math.random() * 90;
  starPositions.push(Math.cos(theta) * radius, height, Math.sin(theta) * radius);
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
const stars = new THREE.Points(
  starGeometry,
  new THREE.PointsMaterial({ color: 0xe3edf1, size: 0.24, transparent: true, opacity: 0, depthWrite: false }),
);
scene.add(stars);

// ---------------------------------------------------------------------------
// Imported model layers and materials
// ---------------------------------------------------------------------------

const modelRoot = new THREE.Group();
scene.add(modelRoot);
const highFilms = [];
const lowFilms = [];
const gableFilms = [];
const sideNets = [];
const ventFilms = [];
const cropMeshes = [];
const structureMeshes = [];
const steelMaterials = [];
const coverRollers = [];
const roofRollerInfo = new Map();
let highFilmInfo = null;
let lowFilmInfo = null;
let importedModel;

const netVertexShader = `
  varying vec3 vLocalPosition;
  varying vec3 vViewNormal;
  void main() {
    vLocalPosition = position;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const netFragmentShader = `
  varying vec3 vLocalPosition;
  varying vec3 vViewNormal;
  uniform vec3 uColor;
  uniform float uGridSize;
  uniform float uLineWidth;
  uniform float uOpacity;
  uniform float uHoleOpacity;
  uniform float uCoverage;
  uniform float uMinY;
  uniform float uMaxY;
  float gridAxis(float value, float width) {
    float q = value / uGridSize;
    float d = abs(fract(q + 0.5) - 0.5);
    float aa = max(fwidth(q) * 1.15, 0.005);
    return 1.0 - smoothstep(width, width + aa, d);
  }
  void main() {
    float deployedMinY = mix(uMaxY, uMinY, uCoverage);
    if (vLocalPosition.y < deployedMinY - 0.006) discard;
    vec3 n = abs(normalize(vViewNormal));
    float gx;
    float gy;
    if (n.y > n.x && n.y > n.z) {
      gx = gridAxis(vLocalPosition.x, uLineWidth);
      gy = gridAxis(vLocalPosition.z, uLineWidth);
    } else if (n.x > n.z) {
      gx = gridAxis(vLocalPosition.y, uLineWidth);
      gy = gridAxis(vLocalPosition.z, uLineWidth);
    } else {
      gx = gridAxis(vLocalPosition.x, uLineWidth);
      gy = gridAxis(vLocalPosition.y, uLineWidth);
    }
    float line = max(gx, gy);
    gl_FragColor = vec4(mix(uColor * 0.72, uColor * 1.18, line), mix(uHoleOpacity, uOpacity, line));
  }
`;

function makeNetMaterial({ color, gridSize, lineWidth, lineOpacity, holeOpacity, coverage = 1 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uGridSize: { value: gridSize },
      uLineWidth: { value: lineWidth },
      uOpacity: { value: lineOpacity },
      uHoleOpacity: { value: holeOpacity },
      uCoverage: { value: coverage },
      uMinY: { value: 0 },
      uMaxY: { value: 6.6 },
    },
    vertexShader: netVertexShader,
    fragmentShader: netFragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

const transparentFilmVertexShader = `
  varying vec3 vLocalPosition;
  varying vec3 vViewNormal;
  varying vec3 vViewPosition;
  void main() {
    vLocalPosition = position;
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vViewNormal = normalize(normalMatrix * normal);
    vViewPosition = -viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }
`;
const transparentFilmFragmentShader = `
  varying vec3 vLocalPosition;
  varying vec3 vViewNormal;
  varying vec3 vViewPosition;
  uniform vec3 uColor;
  uniform float uCoverage;
  uniform float uMinY;
  uniform float uMaxY;
  uniform float uOpacity;
  uniform float uSheen;
  void main() {
    float deployedMinY = mix(uMaxY, uMinY, uCoverage);
    if (vLocalPosition.y < deployedMinY - 0.008) discard;
    vec3 normal = normalize(vViewNormal);
    vec3 viewDirection = normalize(vViewPosition);
    float facing = abs(dot(normal, viewDirection));
    float fresnel = pow(1.0 - facing, 2.15);
    float crease = 0.5 + 0.5 * sin(vLocalPosition.x * 3.2 + vLocalPosition.z * 2.1 + vLocalPosition.y * 3.8);
    vec3 clearBody = mix(uColor * 0.82, uColor * 1.04, crease * 0.72 + 0.14);
    vec3 edgeSheen = mix(uColor, vec3(0.93, 0.985, 0.99), 0.62);
    vec3 color = mix(clearBody, edgeSheen, clamp(fresnel * 0.72 + crease * 0.08, 0.0, 1.0));
    // uOpacity is fixed material data. uCoverage only clips deployed geometry
    // and never enters this alpha calculation.
    float alpha = uOpacity + fresnel * uSheen + crease * 0.025;
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.72));
  }
`;

function makeTransparentFilmMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xaed9e1) },
      uCoverage: { value: 1 },
      uMinY: { value: 0 },
      uMaxY: { value: 6.6 },
      uOpacity: { value: 0.22 },
      uSheen: { value: 0.25 },
    },
    vertexShader: transparentFilmVertexShader,
    fragmentShader: transparentFilmFragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

const gableFilmFragmentShader = `
  varying vec3 vLocalPosition;
  varying vec3 vViewNormal;
  varying vec3 vViewPosition;
  uniform vec3 uColor;
  uniform float uCoverage;
  uniform float uMinY;
  uniform float uMaxY;
  uniform float uOpacity;
  uniform float uSheen;
  void main() {
    float deployedMinY = mix(uMaxY, uMinY, uCoverage);
    if (vLocalPosition.y < deployedMinY - 0.007) discard;
    vec3 normal = normalize(vViewNormal);
    vec3 viewDirection = normalize(vViewPosition);
    float facing = abs(dot(normal, viewDirection));
    float fresnel = pow(1.0 - facing, 2.0);
    float fold = 0.5 + 0.5 * sin(vLocalPosition.x * 2.35 + vLocalPosition.y * 1.45);
    float drift = 0.5 + 0.5 * sin(vLocalPosition.x * 0.78 - vLocalPosition.y * 2.2);
    vec3 milkyBody = mix(uColor * 0.78, uColor * 1.03, fold * 0.72 + drift * 0.28);
    vec3 sheen = mix(uColor, vec3(1.0), 0.54);
    vec3 color = mix(milkyBody, sheen, clamp(fresnel * 0.58 + drift * 0.10, 0.0, 1.0));
    float alpha = uOpacity + fresnel * uSheen + fold * 0.045 + drift * 0.025;
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.64));
  }
`;

function makeGableFilmMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xdcece7) },
      uCoverage: { value: 1 },
      uMinY: { value: 0 },
      uMaxY: { value: 6.6 },
      uOpacity: { value: 0.34 },
      uSheen: { value: 0.22 },
    },
    vertexShader: transparentFilmVertexShader,
    fragmentShader: gableFilmFragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

function applyEffectMaterial(child) {
  const name = child.name || "";
  const materialName = child.material?.name || "";
  const isHighFilm = name.includes("高脊薄膜");
  const isLowFilm = name.includes("低脊薄膜");
  const isNet = name.startsWith("防虫网");
  const isGableNet = isNet && name.includes("山墙");
  const isCrop = materialName.includes("效果_作物冠层");
  const isGround = name.includes("效果_农业地面");
  const isVentLegacyShaft = name.includes("通风卷膜轴");
  const isVentFilm = name.includes("通风卷膜") && !isVentLegacyShaft;
  // Redundant horizontal shaft crossing the X-braced sidewall face.
  const isSidewallLegacyShaft = name.includes("侧墙电动卷膜轴");
  const isLongitudinalPurlinMesh = name.includes("纵向系杆与檩条");
  return { isHighFilm, isLowFilm, isNet, isGableNet, isCrop, isGround, isVentFilm, isVentLegacyShaft, isSidewallLegacyShaft, isLongitudinalPurlinMesh };
}

/**
 * On each side of the greenhouse, remove the second longitudinal purlin counted
 * upward from the eave. In Blender coordinates those lines are:
 *   left roof side  : X≈-9.775 m, height≈2.952 m
 *   right roof side : X≈+9.880 m, height≈2.753 m
 * The other 14 purlin lines in the shared mesh stay untouched.
 */
function removeSecondSidewallPurlins(geometry) {
  const position = geometry.attributes.position;
  const targets = [
    { x: -9.775, y: 2.952 },
    { x: 9.88, y: 2.753 },
  ];
  const shouldRemove = (a, b, c) => {
    const cx = (position.getX(a) + position.getX(b) + position.getX(c)) / 3;
    const cy = (position.getY(a) + position.getY(b) + position.getY(c)) / 3;
    return targets.some((target) => Math.abs(cx - target.x) < 0.075 && Math.abs(cy - target.y) < 0.075);
  };
  let removedTriangles = 0;
  if (geometry.index) {
    const source = geometry.index.array;
    const kept = [];
    for (let i = 0; i < source.length; i += 3) {
      const a = source[i];
      const b = source[i + 1];
      const c = source[i + 2];
      if (shouldRemove(a, b, c)) removedTriangles += 1;
      else kept.push(a, b, c);
    }
    const filtered = geometry.clone();
    filtered.setIndex(kept);
    filtered.computeBoundingBox();
    filtered.computeBoundingSphere();
    return { geometry: filtered, removedTriangles };
  }

  const keptIndices = [];
  for (let i = 0; i < position.count; i += 3) {
    if (shouldRemove(i, i + 1, i + 2)) removedTriangles += 1;
    else keptIndices.push(i, i + 1, i + 2);
  }
  const filtered = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const itemSize = attribute.itemSize;
    const values = new Float32Array(keptIndices.length * itemSize);
    let offset = 0;
    for (const sourceIndex of keptIndices) {
      for (let component = 0; component < itemSize; component += 1) {
        values[offset++] = attribute.array[sourceIndex * itemSize + component];
      }
    }
    filtered.setAttribute(name, new THREE.BufferAttribute(values, itemSize, attribute.normalized));
  }
  filtered.computeBoundingBox();
  filtered.computeBoundingSphere();
  return { geometry: filtered, removedTriangles };
}

function makeRollerShaft(radius, color, length, axis) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, 22),
    new THREE.MeshStandardMaterial({ color, metalness: 0.48, roughness: 0.34 }),
  );
  if (axis === "x") mesh.rotation.z = Math.PI / 2;
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.isCoverRoller = true;
  mesh.userData.rollerRadius = radius;
  return mesh;
}

function buildRoofFilmProfile(mesh) {
  const position = mesh.geometry.attributes.position;
  const box = mesh.geometry.boundingBox;
  const endZ = box.max.z;
  const samples = [];
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    if (Math.abs(z - endZ) > 0.0005) continue;
    samples.push([y, x]);
  }
  samples.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const profile = [];
  for (const [y, x] of samples) {
    const previous = profile[profile.length - 1];
    if (!previous || Math.abs(previous[0] - y) > 0.0004 || Math.abs(previous[1] - x) > 0.0004) {
      profile.push([y, x]);
    }
  }
  return profile;
}

function sampleRoofProfileContact(info, boundaryY) {
  const profile = info.profile;
  if (!profile?.length) {
    const ridgeX = info.category === "high" ? info.maxX : info.minX;
    const eaveX = info.category === "high" ? info.minX : info.maxX;
    return {
      x: THREE.MathUtils.lerp(ridgeX, eaveX, (boundaryY - info.maxY) / (info.minY - info.maxY)),
      nx: info.category === "high" ? -1 : 1,
      ny: 0,
    };
  }
  const last = profile[profile.length - 1];
  let low = 0;
  let high = profile.length - 1;
  if (boundaryY <= profile[0][0]) {
    low = 0;
    high = 1;
  } else if (boundaryY >= last[0]) {
    low = profile.length - 2;
    high = profile.length - 1;
  } else {
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (profile[middle][0] <= boundaryY) low = middle;
      else high = middle;
    }
  }
  const a = profile[low];
  const b = profile[high];
  const t = (boundaryY - a[0]) / Math.max(1e-7, b[0] - a[0]);
  const dx = b[1] - a[1];
  const dy = b[0] - a[0];
  const length = Math.max(1e-7, Math.hypot(dx, dy));
  const outward = info.category === "high" ? [-dy / length, dx / length] : [dy / length, -dx / length];
  return { x: THREE.MathUtils.lerp(a[1], b[1], t), nx: outward[0], ny: outward[1] };
}

function attachCoverRoller(mesh, material, category) {
  mesh.geometry.computeBoundingBox();
  const b = mesh.geometry.boundingBox;
  material.uniforms.uMinY.value = b.min.y;
  material.uniforms.uMaxY.value = b.max.y;
  const info = {
    mesh, material, category,
    minY: b.min.y, maxY: b.max.y,
    minX: b.min.x, maxX: b.max.x,
    minZ: b.min.z, maxZ: b.max.z,
    profile: category === "high" || category === "low" ? buildRoofFilmProfile(mesh) : null,
  };
  const isRoof = category === "high" || category === "low";
  const isVent = category === "vent";
  const roller = makeRollerShaft(
    isRoof ? 0.115 : isVent ? 0.030 : 0.085,
    isRoof ? 0x9bb9b8 : isVent ? 0xb9d7da : 0xd2d9d6,
    isRoof || isVent ? Math.abs(b.max.z - b.min.z) * (isVent ? 0.994 : 0.986) : Math.abs(b.max.x - b.min.x) * 0.986,
    isRoof || isVent ? "z" : "x",
  );
  roller.userData.coverCategory = category;
  roller.userData.coverInfo = info;
  importedModel.add(roller);
  coverRollers.push(roller);
  if (category === "high") highFilmInfo = info;
  if (category === "low") lowFilmInfo = info;
  updateRollerPosition(roller, 1);
}

function updateRollerPosition(roller, coverage) {
  const info = roller.userData.coverInfo;
  const category = roller.userData.coverCategory;
  if (!info) return;
  const clamped = THREE.MathUtils.clamp(coverage, 0, 1);
  const boundaryY = THREE.MathUtils.lerp(info.maxY, info.minY, clamped);
  if (category === "high" || category === "low") {
    // Restore the visible take-up shafts that travel with the film edge.
    // They follow the real exterior film profile and are offset by one shaft
    // radius along the outward normal, so the roller stays outside the roof.
    const contact = sampleRoofProfileContact(info, boundaryY);
    const radius = roller.userData.rollerRadius;
    roller.position.set(
      contact.x + contact.nx * radius,
      boundaryY + contact.ny * radius,
      (info.minZ + info.maxZ) * 0.5,
    );
  } else if (category === "gable") {
    // North/south gable transparent films roll from the eave upward.
    const centreZ = (info.minZ + info.maxZ) * 0.5;
    const outwardZ = centreZ < 0 ? -1 : 1;
    roller.position.set((info.minX + info.maxX) * 0.5, boundaryY, centreZ + outwardZ * roller.userData.rollerRadius);
  } else {
    // Dedicated small roller for the high–low ridge ventilation film.
    roller.position.set(
      (info.minX + info.maxX) * 0.5 + roller.userData.rollerRadius,
      boundaryY,
      (info.minZ + info.maxZ) * 0.5,
    );
  }
  roller.visible = true;
}

const gltfLoader = new GLTFLoader();
gltfLoader.load(
  "./assets/model/high_low_ridge_effect.glb?v=effect-white-1",
  (gltf) => {
    importedModel = gltf.scene;
    const removeObjects = [];
    importedModel.traverse((child) => {
      if (!child.isMesh) return;
      if (child.userData.isCoverRoller) return;
      const kind = applyEffectMaterial(child);
      if (kind.isGround) {
        removeObjects.push(child);
        return;
      }
      // The source model contains a long generic shaft mesh. It is replaced by
      // the dedicated compact vent roller created by attachCoverRoller().
      if (kind.isVentLegacyShaft) {
        removeObjects.push(child);
        return;
      }
      // Remove the long horizontal sidewall shaft that overlaps the X-bracing
      // and its upper frame. The X braces, crossing nodes and frames stay.
      if (kind.isSidewallLegacyShaft) {
        removeObjects.push(child);
        return;
      }
      if (kind.isLongitudinalPurlinMesh) {
        const filtered = removeSecondSidewallPurlins(child.geometry);
        child.geometry = filtered.geometry;
        document.documentElement.dataset.secondPurlinTrianglesRemoved = String(filtered.removedTriangles);
      }
      if (kind.isHighFilm) {
        child.material = makeTransparentFilmMaterial();
        child.renderOrder = 4;
        highFilms.push(child);
        attachCoverRoller(child, child.material, "high");
      } else if (kind.isLowFilm) {
        child.material = makeTransparentFilmMaterial();
        child.material.uniforms.uColor.value.setHex(0xa7d2dc);
        child.material.uniforms.uOpacity.value = 0.20;
        child.renderOrder = 3;
        lowFilms.push(child);
        attachCoverRoller(child, child.material, "low");
      } else if (kind.isNet) {
        if (kind.isGableNet) {
          // The former gable insect-net geometry is now a clear, slightly
          // milky transparent film rolled by the horizontal gable shafts.
          child.material = makeTransparentFilmMaterial();
          child.material.uniforms.uColor.value.setHex(0xd8ebe8);
          child.material.uniforms.uOpacity.value = 0.21;
          child.material.uniforms.uSheen.value = 0.27;
          child.renderOrder = 4;
          gableFilms.push(child);
        } else {
          // Remaining longitudinal enclosing panels are also transparent film.
          child.material = makeTransparentFilmMaterial();
          child.material.uniforms.uColor.value.setHex(0xb8d7da);
          child.material.uniforms.uOpacity.value = 0.16;
          child.material.uniforms.uSheen.value = 0.22;
          child.renderOrder = 3;
          sideNets.push(child);
        }
      } else if (kind.isVentFilm) {
        child.material = makeTransparentFilmMaterial();
        if (child.name.includes("高低脊通风卷膜")) {
          child.material.uniforms.uColor.value.setHex(0xd7eff1);
          child.material.uniforms.uOpacity.value = 0.20;
          child.material.uniforms.uSheen.value = 0.28;
          child.renderOrder = 4;
          ventFilms.push(child);
          attachCoverRoller(child, child.material, "vent");
        } else {
          child.material.uniforms.uColor.value.setHex(0xbfe0e4);
          child.material.uniforms.uOpacity.value = 0.17;
          child.material.uniforms.uSheen.value = 0.23;
          child.renderOrder = 3;
          sideNets.push(child);
        }
      } else if (kind.isCrop) {
        child.material = new THREE.MeshStandardMaterial({
          color: 0x4d913f,
          roughness: 0.79,
          metalness: 0,
          side: THREE.DoubleSide,
        });
        child.castShadow = true;
        child.receiveShadow = true;
        cropMeshes.push(child);
      } else {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) {
          if (material.name.includes("卷膜")) {
            material.transparent = true;
            material.opacity = 0.42;
            material.roughness = 0.16;
            material.depthWrite = false;
            materialsOpacity.push([material, 0.42]);
          } else {
            material.envMapIntensity = 1.1;
          }
          if (material.metalness === undefined || !material.name.includes("卷膜")) steelMaterials.push(material);
        }
        child.castShadow = true;
        child.receiveShadow = true;
        structureMeshes.push(child);
      }
    });
    removeObjects.forEach((child) => child.parent?.remove(child));
    importedModel.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(importedModel);
    const center = box.getCenter(new THREE.Vector3());
    importedModel.position.x -= center.x;
    importedModel.position.z -= center.z;
    importedModel.position.y -= box.min.y;
    modelRoot.add(importedModel);

    updateSunVisual();
    updateCoverVisuals();
    buildLabels();
    updateLabelsVisibility();
    setCameraView(0, true);
    document.documentElement.dataset.modelLoaded = "true";
    document.documentElement.dataset.meshes = String(
      structureMeshes.length + cropMeshes.length + highFilms.length + lowFilms.length + gableFilms.length + ventFilms.length + sideNets.length,
    );
    loadingScreen.classList.add("hidden");
    window.setTimeout(() => {
      loadingScreen.remove();
    }, 700);
  },
  (event) => {
    if (!event.total) return;
    const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
    loadProgress.style.width = `${percent}%`;
    loadPercent.textContent = `${percent}%`;
  },
  (error) => {
    console.error(error);
    loadingScreen.classList.add("hidden");
    errorBanner.hidden = false;
    errorText.textContent = "请确认 assets/model/high_low_ridge_effect.glb 存在，并通过本地服务器打开页面。";
  },
);

const materialsOpacity = [];

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

const labelData = [
  { text: "日光主视觉 · 高低双脊", className: "", position: new THREE.Vector3(0, 6.85, 0), layer: "structure" },
  { text: "C120×2.5 主拱", className: "mint", position: new THREE.Vector3(4.8, 5.55, 3.8), layer: "structure" },
  { text: "JT120×55 几字形副拱", className: "mint", position: new THREE.Vector3(-4.7, 4.55, 4.4), layer: "structure" },
  { text: "高脊透明薄膜", className: "film", position: new THREE.Vector3(-5.8, 5.45, -1.4), layer: "film" },
  { text: "山墙透明薄膜 · 固定覆盖", className: "film", position: new THREE.Vector3(8.6, 2.05, 8.8), layer: "gable" },
  { text: "通风口透明薄膜 · 专用小卷轴", className: "film", position: new THREE.Vector3(1.0, 6.08, 1.2), layer: "vent" },
];
const labels = [];

function buildLabels() {
  for (const item of labelData) {
    const element = document.createElement("div");
    element.className = `scene-label ${item.className}`.trim();
    element.textContent = item.text;
    labelsRoot.append(element);
    labels.push({ ...item, element });
  }
}

function layerIsVisible(layer) {
  if (state.mode !== "solid") return layer === "structure" && state.structureOn;
  if (layer === "film") return state.highFilmOn && state.highFilm > 0.01;
  if (layer === "roof") return state.lowFilmOn && state.lowFilm > 0.01;
  if (layer === "gable") return state.gableOn;
  if (layer === "vent") return state.ventOn && state.vent > 0.01;
  return state.structureOn;
}

function updateLabelsVisibility() {
  for (const label of labels) {
    label.element.dataset.roleVisible =
      state.labels && layerIsVisible(label.layer === "roof" ? "film" : label.layer) ? "1" : "0";
  }
}

function updateLabels() {
  if (!labels.length) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  for (const label of labels) {
    const visible =
      label.element.dataset.roleVisible !== "0" &&
      state.labels &&
      !(window.innerWidth < 760 && (document.querySelector("#left-panel").classList.contains("open") || document.querySelector("#right-panel").classList.contains("open")));
    if (!visible) {
      label.element.style.opacity = "0";
      continue;
    }
    const projected = label.position.clone().project(camera);
    if (projected.z < -1 || projected.z > 1) {
      label.element.style.opacity = "0";
      continue;
    }
    const x = (projected.x * 0.5 + 0.5) * width;
    const y = (-projected.y * 0.5 + 0.5) * height;
    if (x < 12 || x > width - 12 || y < 12 || y > height - 12) {
      label.element.style.opacity = "0";
      continue;
    }
    label.element.style.opacity = "1";
    label.element.style.transform = `translate3d(${x + 16}px, ${y - 8}px, 0)`;
  }
}

// ---------------------------------------------------------------------------
// Effect-layer controls and daylight
// ---------------------------------------------------------------------------

const sunHourInput = document.querySelector("#sun-hour");
const sunValue = document.querySelector("#sun-value");
const filmInput = document.querySelector("#film-level");
const lowFilmInput = document.querySelector("#shade-level");
const ventInput = document.querySelector("#vent-level");
const filmValue = document.querySelector("#film-value");
const lowFilmValue = document.querySelector("#shade-value");
const ventValue = document.querySelector("#vent-value");

function setRangeFill(input) {
  const min = Number(input.min || 0);
  const max = Number(input.max || 100);
  const percent = ((Number(input.value) - min) / (max - min)) * 100;
  input.style.setProperty("--fill", `${percent}%`);
}

function formatHour(hour) {
  const normalized = ((hour % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function updateCoverVisuals() {
  const solid = state.mode === "solid";
  const highCoverage = state.highFilm / 100;
  const lowCoverage = state.lowFilm / 100;
  const ventCoverage = state.vent / 100;
  for (const mesh of highFilms) {
    mesh.visible = solid && state.highFilmOn && state.highFilm > 0.01;
    mesh.material.uniforms.uCoverage.value = highCoverage;
  }
  for (const mesh of lowFilms) {
    mesh.visible = solid && state.lowFilmOn && state.lowFilm > 0.01;
    mesh.material.uniforms.uCoverage.value = lowCoverage;
  }
  for (const mesh of gableFilms) {
    mesh.visible = solid && state.gableOn;
    mesh.material.uniforms.uCoverage.value = 1;
  }
  for (const mesh of ventFilms) {
    mesh.visible = solid && state.ventOn && state.vent > 0.01;
    mesh.material.uniforms.uCoverage.value = ventCoverage;
  }
  for (const mesh of sideNets) mesh.visible = solid;
  // Crops are fixed set dressing: no slider, no scaling, no visibility control.
  for (const mesh of cropMeshes) mesh.visible = true;
  for (const mesh of structureMeshes) mesh.visible = state.structureOn;
  const wire = state.mode === "exploded";
  for (const material of steelMaterials) {
    if ("wireframe" in material) material.wireframe = wire;
  }
  for (const roller of coverRollers) {
    const category = roller.userData.coverCategory;
    if (category === "high") {
      updateRollerPosition(roller, highCoverage);
      roller.visible = solid && state.highFilmOn;
    } else if (category === "low") {
      updateRollerPosition(roller, lowCoverage);
      roller.visible = solid && state.lowFilmOn;
    } else {
      updateRollerPosition(roller, ventCoverage);
      roller.visible = solid && state.ventOn;
    }
  }
  updateLabelsVisibility();
  updateStatusText();
}

function updateStatusText() {
  const describe = (on, value) => (!on ? "已隐藏" : value <= 0.01 ? "已收起" : `展开 · ${Math.round(value)}%`);
  const byId = (id) => document.getElementById(id);
  byId("film-status").textContent = describe(state.highFilmOn, state.highFilm);
  byId("roof-status").textContent = describe(state.lowFilmOn, state.lowFilm);
  byId("gable-status").textContent = state.gableOn ? "固定覆盖" : "已隐藏";
  byId("vent-status").textContent = describe(state.ventOn, state.vent);
  document.querySelectorAll(".layer-row").forEach((button) => {
    const layer = button.dataset.layer;
    const visible = layerIsVisible(layer);
    button.classList.toggle("active", visible);
    button.querySelector("em").textContent = visible ? "显示" : "隐藏";
  });
}

function updateSunVisual() {
  const hour = state.hour;
  const angle = ((hour - 6) / 12) * Math.PI;
  const elevation = Math.sin(angle);
  const daylight = THREE.MathUtils.smoothstep(elevation, -0.06, 0.26);
  const twilight = Math.max(0, 1 - Math.abs(elevation) * 4.3);
  const azimuth = ((hour - 12) / 12) * Math.PI;
  sun.position.set(Math.sin(azimuth) * 30, Math.max(1.8, Math.abs(elevation) * 37 + 2), -Math.cos(azimuth) * 27);
  sun.intensity = 0.08 + 3.45 * daylight;
  sun.color.setHex(0xffe4b8).lerp(new THREE.Color(0xffa45e), twilight * 0.6);
  hemisphere.intensity = 0.42 + 1.35 * daylight;
  rim.intensity = 0.34 + 1.12 * daylight;
  moon.intensity = (1 - daylight) * 0.58;
  renderer.toneMappingExposure = 0.74 + 0.42 * daylight;

  const dayTop = new THREE.Color(0x7faec8);
  const nightTop = new THREE.Color(0x071629);
  const dayHorizon = new THREE.Color(0xc8d8d1);
  const nightHorizon = new THREE.Color(0x173047);
  const dayGround = new THREE.Color(0x66796a);
  const nightGround = new THREE.Color(0x101c22);
  skyUniforms.uTopColor.value.copy(nightTop).lerp(dayTop, daylight);
  skyUniforms.uHorizonColor.value.copy(nightHorizon).lerp(dayHorizon, daylight);
  skyUniforms.uGroundColor.value.copy(nightGround).lerp(dayGround, daylight);
  skyUniforms.uSunDirection.value.copy(sun.position).normalize();
  skyUniforms.uDaylight.value = daylight;
  ground.material.color.copy(new THREE.Color(0x162a2c)).lerp(new THREE.Color(0x60766d), daylight);
  scene.color = scene.color || new THREE.Color();
  scene.background.copy(new THREE.Color(0x07131d)).lerp(new THREE.Color(0x395862), daylight);
  scene.fog.color.copy(scene.background);
  stars.material.opacity = (1 - daylight) * 0.68;
  stars.visible = daylight < 0.98;

  sunValue.textContent = formatHour(hour);
  const symbol = daylight > 0.55 ? "DAY" : twilight > 0.15 ? "DUSK" : "NIGHT";
  document.querySelector("#weather-symbol").textContent = symbol;
  updateDaylightChart();
}

function updateDaylightChart() {
  const outside = [];
  const inside = [];
  const xAt = (hour) => 18 + (hour / 24) * 244;
  const yAt = (value) => 96 - THREE.MathUtils.clamp(value, 0, 1) * 78;
  for (let hour = 0; hour <= 24; hour += 0.75) {
    const elevation = Math.sin(((hour - 6) / 12) * Math.PI);
    const daylight = THREE.MathUtils.smoothstep(elevation, -0.08, 0.3);
    outside.push([xAt(hour), yAt(0.04 + daylight * 0.92)]);
    inside.push([xAt(hour), yAt(0.03 + Math.pow(daylight, 0.82) * 0.72)]);
  }
  const path = (points) => points.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const outsidePath = path(outside);
  const insidePath = path(inside);
  document.querySelector("#chart-outside").setAttribute("d", outsidePath);
  document.querySelector("#chart-inside").setAttribute("d", insidePath);
  document.querySelector("#chart-area").setAttribute("d", `${outsidePath} L${xAt(24)} 96 L${xAt(0)} 96 Z`);
  const nowX = xAt(((state.hour % 24) + 24) % 24);
  const nowLine = document.querySelector("#chart-now");
  nowLine.setAttribute("x1", nowX);
  nowLine.setAttribute("x2", nowX);
}

sunHourInput.addEventListener("input", () => {
  state.hour = Number(sunHourInput.value);
  state.tour = false;
  syncTourButton();
  setRangeFill(sunHourInput);
  updateSunVisual();
});

filmInput.addEventListener("input", () => {
  state.highFilm = Number(filmInput.value);
  state.highFilmOn = true;
  filmValue.textContent = `${state.highFilm}%`;
  setRangeFill(filmInput);
  updateCoverVisuals();
});
lowFilmInput.addEventListener("input", () => {
  state.lowFilm = Number(lowFilmInput.value);
  state.lowFilmOn = true;
  lowFilmValue.textContent = `${state.lowFilm}%`;
  setRangeFill(lowFilmInput);
  updateCoverVisuals();
});
ventInput.addEventListener("input", () => {
  state.vent = Number(ventInput.value);
  state.ventOn = true;
  ventValue.textContent = `${state.vent}%`;
  setRangeFill(ventInput);
  updateCoverVisuals();
});
document.querySelectorAll(".layer-row").forEach((button) => {
  button.addEventListener("click", () => {
    const layer = button.dataset.layer;
    if (layer === "film") state.highFilmOn = !state.highFilmOn;
    if (layer === "roof") state.lowFilmOn = !state.lowFilmOn;
    if (layer === "gable") state.gableOn = !state.gableOn;
    if (layer === "vent") state.ventOn = !state.ventOn;
    if (layer === "structure") state.structureOn = !state.structureOn;
    updateCoverVisuals();
  });
});

// ---------------------------------------------------------------------------
// Modes, camera tween and tour
// ---------------------------------------------------------------------------

function applyMode(mode) {
  state.mode = mode;
  document.querySelectorAll(".mode-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });
  updateCoverVisuals();
}
document.querySelectorAll(".mode-button").forEach((button) => {
  button.addEventListener("click", () => applyMode(button.dataset.mode));
});

const cameraTween = {
  active: false,
  startedAt: 0,
  duration: 950,
  fromPosition: new THREE.Vector3(),
  toPosition: new THREE.Vector3(),
  fromTarget: new THREE.Vector3(),
  toTarget: new THREE.Vector3(),
};

function setCameraView(index, immediate = false) {
  state.cameraIndex = ((index % cameraViews.length) + cameraViews.length) % cameraViews.length;
  const view = cameraViews[state.cameraIndex];
  document.querySelectorAll(".camera-button").forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.view) === state.cameraIndex);
  });
  if (immediate) {
    camera.position.copy(view.position);
    controls.target.copy(view.target);
    controls.update();
    cameraTween.active = false;
    return;
  }
  cameraTween.active = true;
  cameraTween.startedAt = performance.now();
  cameraTween.fromPosition.copy(camera.position);
  cameraTween.toPosition.copy(view.position);
  cameraTween.fromTarget.copy(controls.target);
  cameraTween.toTarget.copy(view.target);
}

function updateCameraTween(now) {
  if (!cameraTween.active) return;
  const t = Math.min(1, (now - cameraTween.startedAt) / cameraTween.duration);
  const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  camera.position.lerpVectors(cameraTween.fromPosition, cameraTween.toPosition, eased);
  controls.target.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, eased);
  if (t >= 1) cameraTween.active = false;
}

document.querySelectorAll(".camera-button").forEach((button) => {
  button.addEventListener("click", () => {
    state.tour = false;
    syncTourButton();
    setCameraView(Number(button.dataset.view));
  });
});

const tourButton = document.querySelector("#btn-tour");
function syncTourButton() {
  tourButton.classList.toggle("active", state.tour);
  tourButton.setAttribute("aria-pressed", String(state.tour));
}
tourButton.addEventListener("click", () => {
  state.tour = !state.tour;
  syncTourButton();
});

const labelsButton = document.querySelector("#btn-labels");
labelsButton.addEventListener("click", () => {
  state.labels = !state.labels;
  labelsButton.classList.toggle("active", state.labels);
  labelsButton.textContent = `标注 ${state.labels ? "ON" : "OFF"}`;
  updateLabelsVisibility();
});

document.querySelector("#btn-reset").addEventListener("click", () => {
  state.hour = 12;
  state.highFilm = 100;
  state.lowFilm = 100;
  state.vent = 100;
  state.highFilmOn = true;
  state.lowFilmOn = true;
  state.gableOn = true;
  state.ventOn = true;
  state.structureOn = true;
  state.labels = true;
  state.tour = true;
  sunHourInput.value = "12";
  filmInput.value = "100";
  lowFilmInput.value = "100";
  ventInput.value = "100";
  [sunHourInput, filmInput, lowFilmInput, ventInput].forEach(setRangeFill);
  sunValue.textContent = "12:00";
  filmValue.textContent = "100%";
  lowFilmValue.textContent = "100%";
  ventValue.textContent = "100%";
  labelsButton.classList.add("active");
  labelsButton.textContent = "标注 ON";
  syncTourButton();
  applyMode("solid");
  setCameraView(0);
  updateSunVisual();
});

// Help dialog and mobile panels.
const helpDialog = document.querySelector("#help-dialog");
document.querySelector("#btn-help").addEventListener("click", () => helpDialog.showModal());
document.querySelector("#btn-close-help").addEventListener("click", () => helpDialog.close());
helpDialog.addEventListener("click", (event) => {
  if (event.target === helpDialog) helpDialog.close();
});
const leftPanel = document.querySelector("#left-panel");
const rightPanel = document.querySelector("#right-panel");
document.querySelector("#btn-mobile-left").addEventListener("click", () => {
  leftPanel.classList.toggle("open");
  rightPanel.classList.remove("open");
});
document.querySelector("#btn-mobile-right").addEventListener("click", () => {
  rightPanel.classList.toggle("open");
  leftPanel.classList.remove("open");
});

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
  if (/^[1-6]$/.test(event.key)) {
    state.tour = false;
    syncTourButton();
    setCameraView(Number(event.key) - 1);
  }
  const key = event.key.toLowerCase();
  if (key === "s") applyMode("solid");
  if (key === "c") applyMode("cutaway");
  if (key === "w" || key === "e") applyMode("exploded");
  if (key === "l") labelsButton.click();
  if (event.code === "Space") {
    event.preventDefault();
    state.tour = !state.tour;
    syncTourButton();
  }
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let autoTourElapsed = 0;
const clock = new THREE.Clock();
function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();
  const elapsed = clock.elapsedTime;
  if (state.tour) {
    state.hour = (state.hour + delta * 0.11) % 24;
    sunHourInput.value = state.hour.toFixed(1);
    setRangeFill(sunHourInput);
    updateSunVisual();
    autoTourElapsed += delta;
    if (autoTourElapsed > 8.5) {
      autoTourElapsed = 0;
      setCameraView((state.cameraIndex + 1) % cameraViews.length);
    }
  }
  updateCameraTween(now);
  controls.update();
  if (importedModel) {
    skyDome.position.copy(camera.position);
    updateLabels();
  }
  renderer.render(scene, camera);
  canvas.dataset.cameraPosition = camera.position.toArray().map((value) => value.toFixed(3)).join(",");
  requestAnimationFrame(animate);
}

[sunHourInput, filmInput, lowFilmInput, ventInput].forEach(setRangeFill);
syncTourButton();
updateSunVisual();
document.documentElement.dataset.appStage = "controls-ready";
window.__ridgeEffectDemo = { scene, camera, renderer, controls, state, cameraViews, get model() { return importedModel; } };
animate();
