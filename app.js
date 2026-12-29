import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const header = document.querySelector("#site-header");
const updateHeader = () => header.classList.toggle("scrolled", window.scrollY > 26);
updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });

// ---------------------------------------------------------------------------
// Scroll reveals and metric count-up
// ---------------------------------------------------------------------------

const revealObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("in-view");
      revealObserver.unobserve(entry.target);
    }
  },
  { threshold: 0.12, rootMargin: "0px 0px -7% 0px" },
);
document.querySelectorAll(".reveal").forEach((element) => revealObserver.observe(element));

function animateCounter(element) {
  const target = Number(element.dataset.count);
  const decimals = Number(element.dataset.decimals || 0);
  const started = performance.now();
  const duration = 1250;
  function frame(now) {
    const progress = Math.min(1, (now - started) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = target * eased;
    element.textContent =
      decimals > 0
        ? value.toFixed(decimals)
        : Math.round(value).toLocaleString("en-US");
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

const counterObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      animateCounter(entry.target);
      counterObserver.unobserve(entry.target);
    }
  },
  { threshold: 0.65 },
);
document.querySelectorAll("[data-count]").forEach((element) => counterObserver.observe(element));

// ---------------------------------------------------------------------------
// Render gallery lightbox
// ---------------------------------------------------------------------------

const galleryMeta = [
  ["结构体系透视", "OVERALL PERSPECTIVE · BLENDER EEVEE"],
  ["主副拱与柱网", "ARCHES & COLUMN GRID · BLENDER EEVEE"],
  ["端面正交", "END ELEVATION · BLENDER EEVEE"],
  ["高低脊同型主副拱", "HIGH–LOW RIDGE CLOSE-UP · BLENDER EEVEE"],
  ["柱网俯视", "PLAN / TOP VIEW · BLENDER EEVEE"],
];
const lightbox = document.querySelector("#lightbox");
const lightboxImage = document.querySelector("#lightbox-image");
const lightboxTitle = document.querySelector("#lightbox-title");
const lightboxSubtitle = document.querySelector("#lightbox-subtitle");
const lightboxIndex = document.querySelector("#lightbox-index");
let activeImage = 0;

function showLightbox(index) {
  activeImage = (index + galleryMeta.length) % galleryMeta.length;
  const source = document.querySelector(`[data-lightbox="${activeImage}"] img`);
  lightboxImage.src = source.src;
  lightboxImage.alt = source.alt;
  lightboxTitle.textContent = galleryMeta[activeImage][0];
  lightboxSubtitle.textContent = galleryMeta[activeImage][1];
  lightboxIndex.textContent = `${String(activeImage + 1).padStart(2, "0")} / ${String(galleryMeta.length).padStart(2, "0")}`;
  if (lightbox.hidden) {
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    document.querySelector("#lightbox-close").focus();
  }
}

function closeLightbox() {
  lightbox.hidden = true;
  document.body.style.overflow = "";
}

document.querySelectorAll("[data-lightbox]").forEach((button) => {
  button.addEventListener("click", () => showLightbox(Number(button.dataset.lightbox)));
});
document.querySelector("#lightbox-close").addEventListener("click", closeLightbox);
document.querySelector("#lightbox-prev").addEventListener("click", () => showLightbox(activeImage - 1));
document.querySelector("#lightbox-next").addEventListener("click", () => showLightbox(activeImage + 1));
lightbox.addEventListener("click", (event) => {
  if (event.target === lightbox) closeLightbox();
});
window.addEventListener("keydown", (event) => {
  if (lightbox.hidden) return;
  if (event.key === "Escape") closeLightbox();
  if (event.key === "ArrowLeft") showLightbox(activeImage - 1);
  if (event.key === "ArrowRight") showLightbox(activeImage + 1);
});

// ---------------------------------------------------------------------------
// Three.js real-time structural model
// ---------------------------------------------------------------------------

const canvas = document.querySelector("#structure-canvas");
const stage = document.querySelector("#viewer-stage");
const loadingElement = document.querySelector("#viewer-loading");
const loaderPercent = document.querySelector("#loader-percent");
const modelError = document.querySelector("#model-error");
const rotateButton = document.querySelector("#toggle-rotate");
const wireButton = document.querySelector("#toggle-wire");
const resetButton = document.querySelector("#reset-view");
const cameraButtons = [...document.querySelectorAll("[data-view]")];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const viewerState = {
  visible: true,
  loaded: false,
  rotate: !reducedMotion,
  wireframe: false,
  view: "iso",
};
let renderer;
let scene;
let camera;
let controls;
let structureModel;
let tween = null;

const VIEW_PRESETS = {
  iso: { position: new THREE.Vector3(22.5, 15.2, 24.5), target: new THREE.Vector3(0, 2.45, 0) },
  end: { position: new THREE.Vector3(0, 4.25, 34.0), target: new THREE.Vector3(0, 3.15, 0) },
  top: { position: new THREE.Vector3(0.02, 39.0, 0.02), target: new THREE.Vector3(0, 0.9, 0) },
};

function createStudioEnvironment(rendererInstance) {
  const pmrem = new THREE.PMREMGenerator(rendererInstance);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x08141d);
  const geometry = new THREE.BoxGeometry(1, 1, 1);

  function addSoftbox(hex, intensity, position, scale, target = [0, 2, 0]) {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.lookAt(...target);
    envScene.add(mesh);
  }

  addSoftbox(0xfff0dc, 7.5, [0, 12, 2], [15, 0.35, 11]);
  addSoftbox(0x6ed4ff, 4.2, [12, 6, 1], [0.4, 10, 12]);
  addSoftbox(0x4b90ae, 2.7, [-12, 5, 3], [0.4, 9, 11]);
  addSoftbox(0xdde8ff, 3.8, [0, 7, -13], [14, 5, 0.4]);
  addSoftbox(0x244956, 1.8, [0, -4, 0], [12, 0.3, 12], [0, 0, 0]);

  const texture = pmrem.fromScene(envScene, 0.035).texture;
  geometry.dispose();
  pmrem.dispose();
  return texture;
}

function initViewer() {
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch (error) {
    modelError.hidden = false;
    modelError.textContent = "当前浏览器无法创建 WebGL 上下文，请使用支持硬件加速的现代浏览器。";
    loadingElement.classList.add("loaded");
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.23;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x07131c, 0.0105);
  scene.environment = createStudioEnvironment(renderer);

  camera = new THREE.PerspectiveCamera(34, 1, 0.1, 160);
  camera.position.copy(VIEW_PRESETS.iso.position);

  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.062;
  controls.target.copy(VIEW_PRESETS.iso.target);
  controls.minDistance = 9;
  controls.maxDistance = 58;
  controls.minPolarAngle = 0.04;
  controls.maxPolarAngle = Math.PI * 0.54;
  controls.autoRotate = viewerState.rotate;
  controls.autoRotateSpeed = 0.62;
  controls.zoomSpeed = 0.78;
  controls.rotateSpeed = 0.62;
  controls.addEventListener("start", () => {
    tween = null;
  });

  const hemisphere = new THREE.HemisphereLight(0xb9dcff, 0x0b171c, 1.25);
  scene.add(hemisphere);

  const keyLight = new THREE.DirectionalLight(0xffe2bd, 4.2);
  keyLight.position.set(10, 18, 13);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -18;
  keyLight.shadow.camera.right = 18;
  keyLight.shadow.camera.top = 18;
  keyLight.shadow.camera.bottom = -18;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 55;
  keyLight.shadow.bias = -0.00035;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x72cfff, 2.5);
  fillLight.position.set(-15, 9, 7);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xc1e6ff, 3.1);
  rimLight.position.set(1, 10, -17);
  scene.add(rimLight);

  const gltfLoader = new GLTFLoader();
  const modelUrl = "./assets/model/high_low_ridge_structure.glb?v=1";
  gltfLoader.load(
    modelUrl,
    (gltf) => {
      structureModel = gltf.scene;
      structureModel.updateMatrixWorld(true);
      structureModel.traverse((child) => {
        if (!child.isMesh) return;
        child.castShadow = child.name !== "技术展示地台";
        child.receiveShadow = true;
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) {
          material.envMapIntensity = material.name.includes("卷膜") ? 0.9 : 1.45;
          material.needsUpdate = true;
        }
      });
      const bounds = new THREE.Box3().setFromObject(structureModel);
      const center = bounds.getCenter(new THREE.Vector3());
      structureModel.position.x -= center.x;
      structureModel.position.z -= center.z;
      structureModel.position.y -= bounds.min.y;
      scene.add(structureModel);

      viewerState.loaded = true;
      document.documentElement.dataset.modelLoaded = "true";
      loadingElement.classList.add("loaded");
      resizeViewer();
    },
    (event) => {
      if (!event.total) return;
      loaderPercent.textContent = String(Math.round((event.loaded / event.total) * 100));
    },
    (error) => {
      console.error(error);
      loadingElement.classList.add("loaded");
      modelError.hidden = false;
      modelError.textContent = "三维模型载入失败，请刷新页面或下载 Blender 原始工程查看。";
      document.documentElement.dataset.modelLoaded = "error";
    },
  );

  const resizeObserver = new ResizeObserver(resizeViewer);
  resizeObserver.observe(stage);
  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      viewerState.visible = entries[0].isIntersecting;
    },
    { threshold: 0.02 },
  );
  visibilityObserver.observe(stage);
  resizeViewer();
  animateViewer();
}

function resizeViewer() {
  if (!renderer || !camera) return;
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function setView(name, keepRotation = false) {
  if (!controls || !camera) return;
  const preset = VIEW_PRESETS[name];
  if (!preset) return;
  viewerState.view = name;
  cameraButtons.forEach((button) => button.classList.toggle("active", button.dataset.view === name));
  if (!keepRotation) {
    viewerState.rotate = false;
    controls.autoRotate = false;
    syncRotationButton();
  }
  tween = {
    started: performance.now(),
    duration: reducedMotion ? 1 : 880,
    fromPosition: camera.position.clone(),
    toPosition: preset.position.clone(),
    fromTarget: controls.target.clone(),
    toTarget: preset.target.clone(),
  };
}

function syncRotationButton() {
  rotateButton.classList.toggle("active", viewerState.rotate);
  rotateButton.setAttribute("aria-pressed", String(viewerState.rotate));
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function updateTween(now) {
  if (!tween) return;
  const t = Math.min(1, (now - tween.started) / tween.duration);
  const eased = easeInOutCubic(t);
  camera.position.lerpVectors(tween.fromPosition, tween.toPosition, eased);
  controls.target.lerpVectors(tween.fromTarget, tween.toTarget, eased);
  controls.update();
  if (t >= 1) tween = null;
}

function animateViewer(now = performance.now()) {
  requestAnimationFrame(animateViewer);
  if (!renderer || !viewerState.visible) return;
  updateTween(now);
  if (!tween) controls.update();
  renderer.render(scene, camera);
}

cameraButtons.forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

rotateButton.addEventListener("click", () => {
  viewerState.rotate = !viewerState.rotate;
  if (viewerState.rotate && viewerState.view !== "iso") {
    viewerState.rotate = true;
    setView("iso", true);
  } else if (viewerState.rotate) {
    // Resume orbiting from the current position.
    tween = null;
  }
  controls.autoRotate = viewerState.rotate;
  syncRotationButton();
});

wireButton.addEventListener("click", () => {
  if (!structureModel) return;
  viewerState.wireframe = !viewerState.wireframe;
  structureModel.traverse((child) => {
    if (!child.isMesh) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      material.wireframe = viewerState.wireframe;
      material.needsUpdate = true;
    }
  });
  wireButton.classList.toggle("active", viewerState.wireframe);
  wireButton.setAttribute("aria-pressed", String(viewerState.wireframe));
});

resetButton.addEventListener("click", () => {
  wireButton.classList.remove("active");
  wireButton.setAttribute("aria-pressed", "false");
  viewerState.wireframe = false;
  if (structureModel) {
    structureModel.traverse((child) => {
      if (!child.isMesh) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) material.wireframe = false;
    });
  }
  viewerState.rotate = !reducedMotion;
  controls.autoRotate = viewerState.rotate;
  syncRotationButton();
  setView("iso", true);
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && renderer && viewerState.visible) {
    renderer.render(scene, camera);
  }
});

rotateButton.setAttribute("aria-pressed", String(viewerState.rotate));
initViewer();

window.__structureAtlas = {
  get viewer() {
    return { renderer, scene, camera, controls, model: structureModel, state: viewerState };
  },
};
