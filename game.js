
import * as THREE from "three";

const $ = (id) => document.getElementById(id);
const menu = $("world-menu");
const gameUI = $("game-ui");
const worldList = $("world-list");
const worldsKey = "flygplatssimulatorn_worlds_v1";
let worlds = loadWorlds();
let activeWorld = null;
let scene, camera, renderer, clock;
let yaw = 0, pitch = 0;
let moveForward = false, moveBack = false, moveLeft = false, moveRight = false;
let sprint = false, velocityY = 0, canJump = false;
let computerNearby = false;
const keys = new Set();
const colliders = [];
const interactables = [];
const playerHeight = 1.75;
const playerRadius = 0.38;
const worldState = { player: { x: 0, y: 0, z: 12 } };

function loadWorlds() {
  try {
    const data = JSON.parse(localStorage.getItem(worldsKey) || "[]");
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

function persistWorlds() {
  localStorage.setItem(worldsKey, JSON.stringify(worlds));
}

function makeId() {
  return "world-" + Date.now().toString(36) +
    Math.random().toString(36).slice(2, 7);
}

function renderWorldList() {
  worldList.innerHTML = "";

  if (!worlds.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "Du har inte skapat någon värld ännu.";
    worldList.append(empty);
    return;
  }

  for (const world of worlds) {
    const row = document.createElement("div");
    row.className = "world-item";

    const name = document.createElement("span");
    name.textContent = world.name;

    const play = document.createElement("button");
    play.textContent = "Spela";
    play.addEventListener("click", () => startWorld(world.id));

    row.append(name, play);
    worldList.append(row);
  }
}

$("create-world-form").addEventListener("submit", (event) => {
  event.preventDefault();

  const input = $("world-name");
  const name = input.value.trim();

  if (!name) return;

  const world = {
    id: makeId(),
    name,
    createdAt: new Date().toISOString(),
    save: { x: 0, y: 0, z: 12 }
  };

  worlds.push(world);
  persistWorlds();
  input.value = "";
  renderWorldList();
});

$("worlds-button").addEventListener("click", () => {
  document.exitPointerLock?.();
  gameUI.classList.add("hidden");
  menu.classList.remove("hidden");
  renderWorldList();
});

$("save-button").addEventListener("click", saveWorld);

$("start-button").addEventListener("click", () => {
  renderer.domElement.requestPointerLock();
});

$("close-computer").addEventListener("click", () => {
  $("computer-panel").classList.add("hidden");
});

function startWorld(id) {
  activeWorld = worlds.find(w => w.id === id);
  if (!activeWorld) return;

  worldState.player = { ...activeWorld.save };

  menu.classList.add("hidden");
  gameUI.classList.remove("hidden");

  $("current-world").textContent = activeWorld.name;
  $("start-world-name").textContent = activeWorld.name;
  $("computer-world-name").textContent = activeWorld.name;
  $("start-screen").classList.remove("hidden");

  if (!renderer) init3D();

  resetPlayer();
}

function saveWorld() {
  if (!activeWorld) return;

  const p = camera.position;

  activeWorld.save = {
    x: p.x,
    y: 0,
    z: p.z
  };

  persistWorlds();

  $("hint").textContent = "Världen sparades på den här datorn.";

  setTimeout(() => {
    $("hint").textContent = "WASD: gå · Mus: titta · E: använd";
  }, 2600);
}

function resetPlayer() {
  camera.position.set(
    worldState.player.x,
    playerHeight,
    worldState.player.z
  );

  yaw = 0;
  pitch = 0;
  camera.rotation.set(0, 0, 0);
}

function material(color, roughness = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function addBox(name, x, y, z, sx, sy, sz, color, options = {}) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    material(color, options.roughness ?? 0.9)
  );

  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = name;

  scene.add(mesh);

  if (options.collider) {
    colliders.push({ x, z, sx, sz });
  }

  return mesh;
}

function addLabel(text, x, y, z, color = "#ffffff") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;

  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "rgba(10,25,32,.88)";
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = color;
  ctx.font = "bold 54px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 64);

  const texture = new THREE.CanvasTexture(canvas);

  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true
    })
  );

  sprite.position.set(x, y, z);
  sprite.scale.set(8, 2, 1);

  scene.add(sprite);
}

function addRunway() {
  addBox(
    "Runway", 0, -0.08, -105,
    34, 0.16, 230, 0x343b40
  );

  addBox(
    "Runway stripe", 0, 0.015, -105,
    0.35, 0.02, 190, 0xe7e6d9
  );

  for (let z = -205; z < -15; z += 13) {
    addBox(
      "Runway marking", 0, 0.03, z,
      0.35, 0.025, 6, 0xffffff
    );
  }

  addBox(
    "Taxiway", 34, -0.04, -82,
    15, 0.12, 130, 0x454b4d
  );
}

function addTerminal() {
  addBox(
    "Terminal building", -38, 5, -12,
    46, 10, 28, 0x9aa9ad,
    { collider: true }
  );

  addBox(
    "Terminal roof", -38, 10.2, -12,
    48, 0.6, 30, 0x344852
  );

  for (let x = -57; x <= -19; x += 6) {
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 5.5, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0x6da6b6,
        metalness: 0.2,
        roughness: 0.18
      })
    );

    glass.position.set(x, 5.4, 2.12);
    scene.add(glass);
  }

  addLabel("TERMINAL", -38, 12, 3.5);

  addBox(
    "Gate apron", -38, -0.015, 17,
    58, 0.08, 26, 0x777e80
  );
}

function addOffice() {
  // En första yttre kontorsbyggnad.
  // Detaljerade rum och våningar byggs senare.

  addBox(
    "Office lower floor", 25, 2.5, 24,
    22, 5, 18, 0x9babb0,
    { collider: true }
  );

  addBox(
    "Office middle floor", 25, 7.7, 24,
    22, 5, 18, 0x83979f,
    { collider: true }
  );

  addBox(
    "Office upper floor", 25, 12.9, 24,
    22, 5, 18, 0x9babb0,
    { collider: true }
  );

  addBox(
    "Office roof", 25, 15.55, 24,
    23, 0.5, 19, 0x263b45
  );

  for (let floor = 0; floor < 3; floor++) {
    for (let x = 17; x <= 33; x += 4) {
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 2.5, 0.12),
        new THREE.MeshStandardMaterial({
          color: 0x75aebf,
          metalness: 0.1,
          roughness: 0.15
        })
      );

      win.position.set(x, 2.5 + floor * 5.2, 14.92);
      scene.add(win);
    }
  }

  addLabel("HUVUDKONTOR", 25, 17.4, 14);

  // Dörr och datorns interaktionspunkt.
  const terminal = addBox(
    "Office computer marker", 25, 0.65, 13.2,
    1.2, 1.3, 0.8, 0x172b34
  );

  terminal.material = material(0x172b34);

  interactables.push({
    object: terminal,
    action: "computer",
    label: "Tryck E för att öppna kontorsdatorn"
  });

  addBox(
    "Office entrance", 25, 1.4, 14.65,
    3.2, 2.8, 0.2, 0x253d49
  );
}

function init3D() {
  scene = new THREE.Scene();

  scene.background = new THREE.Color(0x9fc3d5);
  scene.fog = new THREE.Fog(0x9fc3d5, 120, 420);

  camera = new THREE.PerspectiveCamera(
    75, innerWidth / innerHeight, 0.1, 900
  );

  camera.position.set(0, playerHeight, 12);

  renderer = new THREE.WebGLRenderer({
    antialias: true
  });

  renderer.setPixelRatio(
    Math.min(devicePixelRatio, 1.75)
  );

  renderer.setSize(innerWidth, innerHeight);

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  gameUI.prepend(renderer.domElement);

  clock = new THREE.Clock();

  scene.add(
    new THREE.HemisphereLight(
      0xdceeff, 0x526047, 2.0
    )
  );

  const sun = new THREE.DirectionalLight(
    0xfff0d7, 2.6
  );

  sun.position.set(-80, 110, 45);
  sun.castShadow = true;

  sun.shadow.mapSize.set(2048, 2048);

  sun.shadow.camera.left = -180;
  sun.shadow.camera.right = 180;
  sun.shadow.camera.top = 180;
  sun.shadow.camera.bottom = -180;

  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 700),
    material(0x58754c)
  );

  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.16;
  ground.receiveShadow = true;

  scene.add(ground);

  addRunway();
  addTerminal();
  addOffice();

  // Avlägsna förenklade byggnader i landskapet.
  for (let i = 0; i < 45; i++) {
    const x =
      (Math.sin(i * 8.31) * 0.5 + 0.5) * 560 - 280;

    const z = -260 - (i % 8) * 35;
    const h = 12 + (i % 5) * 5;

    addBox(
      "Distant building",
      x, h / 2, z,
      12 + (i % 4) * 5,
      h,
      12 + (i % 3) * 4,
      0x7d8d8e
    );
  }

  window.addEventListener("resize", onResize);

  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === renderer.domElement) {
      $("start-screen").classList.add("hidden");

      $("hint").textContent =
        "WASD: gå · Mus: titta · Shift: spring · E: använd";

    } else if (
      !$("computer-panel").classList.contains("hidden")
    ) {
      // Behåll datorpanelen öppen.

    } else if (!menu.classList.contains("hidden")) {
      return;

    } else {
      $("start-screen").classList.remove("hidden");
    }
  });

  document.addEventListener("mousemove", onMouseMove);
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("keyup", onKeyUp);

  animate();
}

function onResize() {
  if (!camera || !renderer) return;

  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
}

function onMouseMove(event) {
  if (document.pointerLockElement !== renderer?.domElement) {
    return;
  }

  yaw -= event.movementX * 0.0022;
  pitch -= event.movementY * 0.0022;

  pitch = Math.max(
    -Math.PI / 2 + 0.08,
    Math.min(Math.PI / 2 - 0.08, pitch)
  );

  camera.rotation.order = "YXZ";
  camera.rotation.set(pitch, yaw, 0);
}

function onKeyDown(event) {
  keys.add(event.code);

  if (
    ["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ShiftLeft"]
      .includes(event.code)
  ) {
    event.preventDefault();
  }

  if (
    event.code === "Space" &&
    canJump &&
    document.pointerLockElement
  ) {
    velocityY = 7.2;
    canJump = false;
  }

  if (
    event.code === "KeyE" &&
    document.pointerLockElement
  ) {
    interact();
  }
}

function onKeyUp(event) {
  keys.delete(event.code);
}

function interact() {
  const target = interactables.find(
    item =>
      camera.position.distanceTo(item.object.position) < 3.2
  );

  if (target?.action === "computer") {
    document.exitPointerLock();
    $("computer-panel").classList.remove("hidden");
  }
}

function updateMovement(dt) {
  if (document.pointerLockElement !== renderer.domElement) {
    return;
  }

  const speed = keys.has("ShiftLeft") ? 10 : 5.2;

  const forward = new THREE.Vector3(
    -Math.sin(yaw), 0, -Math.cos(yaw)
  );

  const right = new THREE.Vector3(
    Math.cos(yaw), 0, -Math.sin(yaw)
  );

  const direction = new THREE.Vector3();

  if (keys.has("KeyW")) direction.add(forward);
  if (keys.has("KeyS")) direction.sub(forward);
  if (keys.has("KeyD")) direction.add(right);
  if (keys.has("KeyA")) direction.sub(right);

  if (direction.lengthSq()) {
    direction.normalize().multiplyScalar(speed * dt);

    const nextX = camera.position.x + direction.x;
    const nextZ = camera.position.z + direction.z;

    if (
      !colliders.some(
        c =>
          Math.abs(nextX - c.x) < c.sx / 2 + playerRadius &&
          Math.abs(camera.position.z - c.z) < c.sz / 2 + playerRadius
      )
    ) {
      camera.position.x = nextX;
    }

    if (
      !colliders.some(
        c =>
          Math.abs(camera.position.x - c.x) < c.sx / 2 + playerRadius &&
          Math.abs(nextZ - c.z) < c.sz / 2 + playerRadius
      )
    ) {
      camera.position.z = nextZ;
    }
  }

  velocityY -= 18 * dt;
  camera.position.y += velocityY * dt;

  if (camera.position.y <= playerHeight) {
    camera.position.y = playerHeight;
    velocityY = 0;
    canJump = true;
  }

  const near = interactables.some(
    item =>
      camera.position.distanceTo(item.object.position) < 3.2
  );

  $("interaction").classList.toggle("hidden", !near);
}

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.04);

  updateMovement(dt);
  renderer.render(scene, camera);
}

$("loading").classList.add("hidden");
renderWorldList();
