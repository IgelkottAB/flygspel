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
function makeId() { return "world-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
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
  const world = { id: makeId(), name, createdAt: new Date().toISOString(), save: { x: 0, y: 0, z: 12 } };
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
$("start-button").addEventListener("click", () => renderer.domElement.requestPointerLock());
$("close-computer").addEventListener("click", () => $("computer-panel").classList.add("hidden"));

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
  activeWorld.save = { x: p.x, y: 0, z: p.z };
  persistWorlds();
  $("hint").textContent = "Världen sparades på den här datorn.";
  setTimeout(() => { $("hint").textContent = "WASD: gå · Mus: titta · E: använd"; }, 2600);
}
function resetPlayer() {
  camera.position.set(worldState.player.x, playerHeight, worldState.player.z);
  yaw = 0; pitch = 0;
  camera.rotation.set(0, 0, 0);
}
function material(color, roughness = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}
function addBox(name, x, y, z, sx, sy, sz, color, options = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material(color, options.roughness ?? 0.9));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = name;
  scene.add(mesh);
  if (options.collider) colliders.push({ x, z, sx, sz });
  return mesh;
}
function addLabel(text, x, y, z, color = "#ffffff") {
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "rgba(10,25,32,.88)";
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = color;
  ctx.font = "bold 54px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 64);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.position.set(x, y, z);
  sprite.scale.set(8, 2, 1);
  scene.add(sprite);
}
function addRunway() {
  addBox("Runway", 0, -0.08, -105, 34, 0.16, 230, 0x343b40);
  addBox("Runway stripe", 0, 0.015, -105, 0.35, 0.02, 190, 0xe7e6d9);
  for (let z = -205; z < -15; z += 13) addBox("Runway marking", 0, 0.03, z, 0.35, 0.025, 6, 0xffffff);
  addBox("Taxiway", 34, -0.04, -82, 15, 0.12, 130, 0x454b4d);
}
function addCylinder(name, x, y, z, radiusTop, radiusBottom, height, color, segments = 20) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    material(color, 0.72)
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = name;
  scene.add(mesh);
  return mesh;
}
function addSphere(name, x, y, z, radius, color) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 12), material(color, 0.58));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
}
function addGlass(x, y, z, sx, sy, sz = 0.12) {
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    new THREE.MeshPhysicalMaterial({ color: 0x9bcbd7, metalness: 0.12, roughness: 0.12, transmission: 0.12, transparent: true, opacity: 0.78 })
  );
  glass.position.set(x, y, z);
  glass.castShadow = false;
  scene.add(glass);
  return glass;
}
function addLight(x, y, z, color = 0xffe6b5, intensity = 1.8, distance = 13) {
  const light = new THREE.PointLight(color, intensity, distance, 2);
  light.position.set(x, y, z);
  scene.add(light);
  const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.35), new THREE.MeshStandardMaterial({ color: 0xe9e6d9, emissive: color, emissiveIntensity: 0.55, roughness: 0.35 }));
  fixture.position.set(x, y - 0.18, z);
  scene.add(fixture);
}
function addRoomShell(cx, cz, width, depth, height, options = {}) {
  const wall = options.wall ?? 0x9ca9aa;
  const thick = 0.45;
  // Floor, ceiling and four wall sections. The front wall has a real doorway.
  addBox(`${options.name} floor`, cx, 0.02, cz, width, 0.16, depth, options.floor ?? 0x777d7b);
  addBox(`${options.name} ceiling`, cx, height + 0.1, cz, width, 0.28, depth, options.ceiling ?? 0xe0e0d8);
  addBox(`${options.name} back wall`, cx, height / 2, cz - depth / 2, width, height, thick, wall, { collider: true });
  addBox(`${options.name} left wall`, cx - width / 2, height / 2, cz, thick, height, depth, wall, { collider: true });
  addBox(`${options.name} right wall`, cx + width / 2, height / 2, cz, thick, height, depth, wall, { collider: true });
  const doorWidth = options.doorWidth ?? 3.2;
  const sideWidth = (width - doorWidth) / 2;
  addBox(`${options.name} front wall left`, cx - (doorWidth + sideWidth) / 2, height / 2, cz + depth / 2, sideWidth, height, thick, wall, { collider: true });
  addBox(`${options.name} front wall right`, cx + (doorWidth + sideWidth) / 2, height / 2, cz + depth / 2, sideWidth, height, thick, wall, { collider: true });
  addBox(`${options.name} door header`, cx, height - 0.35, cz + depth / 2, doorWidth, 0.7, thick, wall, { collider: true });
  // Visible door frame and open automatic sliding door leaves.
  addBox(`${options.name} door frame left`, cx - doorWidth / 2, 1.45, cz + depth / 2 - 0.08, 0.12, 2.9, 0.18, 0x263b43);
  addBox(`${options.name} door frame right`, cx + doorWidth / 2, 1.45, cz + depth / 2 - 0.08, 0.12, 2.9, 0.18, 0x263b43);
  // Doorway remains physically open so the player can walk inside.
  for (let x = cx - width / 2 + 3; x < cx + width / 2 - 2; x += 5) addLight(x, height - 0.45, cz, 0xffe9c5, 1.1, 10);
}
function addDesk(x, z, color = 0x4c5a5d, width = 2.4) {
  addBox('Desk worktop', x, 1.05, z, width, 0.12, 0.9, color);
  addBox('Desk pedestal', x - width * 0.34, 0.52, z, 0.42, 0.95, 0.72, 0x303b3e);
  addBox('Desk monitor', x, 1.65, z - 0.22, 0.9, 0.55, 0.12, 0x10191d);
  addBox('Monitor screen', x, 1.66, z - 0.145, 0.78, 0.42, 0.025, 0x397d91);
  addBox('Keyboard', x, 1.14, z + 0.2, 0.62, 0.035, 0.22, 0x171e21);
}
function addChair(x, z, color = 0x263c48) {
  addCylinder('Chair pedestal', x, 0.48, z, 0.07, 0.07, 0.85, 0x555d60, 12);
  addBox('Chair seat', x, 0.92, z, 0.72, 0.16, 0.68, color);
  addBox('Chair back', x, 1.38, z - 0.27, 0.72, 0.82, 0.14, color);
}
function addTerminal() {
  const cx = -38, cz = -12, w = 46, d = 28, h = 10;
  addRoomShell(cx, cz, w, d, h, { name: 'Terminal', wall: 0x9ba9ad, floor: 0x777f80, ceiling: 0xd8dcd9, doorWidth: 5 });
  addBox('Terminal roof rim', cx, h + 0.45, cz, w + 1.2, 0.45, d + 1.2, 0x344852);
  // Tall glass curtain wall and mullions along the apron side.
  for (let x = cx - 19; x <= cx + 19; x += 4.7) {
    if (Math.abs(x - cx) < 5.5) continue; // keep the main entrance clear
    addGlass(x, 5.2, cz + d / 2 - 0.25, 4.2, 7.5, 0.08);
    addBox('Curtain wall mullion', x + 2.15, 5.2, cz + d / 2 - 0.12, 0.1, 7.8, 0.16, 0x43575e);
  }
  addLabel('TERMINAL', cx, 12, cz + d / 2 + 1.2);
  // Check-in island with screens, queue rails and baggage scales.
  for (let i = 0; i < 6; i++) {
    const x = cx - 17 + i * 6.7;
    addDesk(x, cz - 6, 0x344b55, 2.7);
    addBox('Check-in scale', x + 0.9, 0.78, cz - 4.9, 0.75, 0.22, 0.65, 0x252d31);
    addChair(x, cz - 7.7);
    addBox('Queue post', x - 1.8, 0.55, cz - 2.8, 0.12, 1.1, 0.12, 0xb5a16b);
  }
  // Passenger seating islands.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7; i++) {
      const x = cx - 18 + i * 5.4;
      const z = cz + row * 3.1;
      addBox('Airport bench seat', x, 0.65, z, 3.8, 0.18, 0.72, 0x263e49);
      addBox('Airport bench back', x, 1.15, z - 0.28, 3.8, 0.85, 0.14, 0x263e49);
      for (let leg = -1; leg <= 1; leg += 2) addBox('Seat support', x + leg * 1.5, 0.32, z, 0.12, 0.65, 0.12, 0x555f63);
    }
  }
  // Gate counters and departure information screens.
  for (let i = 0; i < 3; i++) {
    const x = cx - 14 + i * 14;
    addDesk(x, cz + 9, 0x53656a, 4.2);
    addBox('Gate display housing', x, 3.7, cz + 7.1, 3.5, 1.35, 0.16, 0x111d22);
    addBox('Gate display screen', x, 3.72, cz + 7, 3.25, 1.08, 0.035, 0x173b4a);
  }
  addBox('Terminal apron', cx, -0.02, cz + d / 2 + 15, 72, 0.12, 28, 0x777e80);
}
function addOffice() {
  const cx = 25, cz = 24, w = 22, d = 18, h = 5.2;
  addRoomShell(cx, cz, w, d, h, { name: 'Huvudkontor bottenvåning', wall: 0x9ba9ad, floor: 0x4d5659, ceiling: 0xd9dcd8, doorWidth: 3.4 });
  addBox('Office roof', cx, 5.45, cz, w + 0.8, 0.45, d + 0.8, 0x263b45);
  for (let x = cx - 8; x <= cx + 8; x += 4) addGlass(x, 2.8, cz - d / 2 + 0.22, 2.6, 3.8, 0.08);
  addLabel('HUVUDKONTOR', cx, 7.1, cz - d / 2 - 0.5);
  // Ground-floor manager office.
  addDesk(cx, cz - 3.8, 0x604c3e, 3.4);
  addChair(cx, cz - 5.4, 0x3c4650);
  addBox('Office cabinet', cx - 7.5, 1.35, cz - 4, 1.2, 2.7, 0.8, 0x594a3d);
  addBox('Office meeting table', cx + 5.2, 0.95, cz + 3.5, 5.5, 0.18, 2.2, 0x665342);
  for (let i = 0; i < 4; i++) addChair(cx + 3.4 + (i % 2) * 3.5, cz + 2.2 + Math.floor(i / 2) * 2.5);
  const terminal = addBox('Office computer', cx, 1.55, cz - 3.1, 0.9, 0.8, 0.6, 0x172b34);
  interactables.push({ object: terminal, action: 'computer', label: 'Tryck E för att öppna kontorsdatorn' });
}
function addServiceBuildings() {
  // Vehicle and equipment shop.
  const buildings = [
    { name: 'Flygplatsredskap AB', x: 82, z: 18, w: 24, d: 18, color: 0x8c9a9d, sign: 'FLYGPLATSREDSKAP' },
    { name: 'Fordonsverkstad', x: 118, z: 18, w: 28, d: 20, color: 0x77898e, sign: 'FORDON & SERVICE' },
    { name: 'Brandstation', x: 82, z: -25, w: 26, d: 20, color: 0xb7b5ae, sign: 'BRANDSTATION' },
    { name: 'Ambulansstation', x: 120, z: -25, w: 22, d: 18, color: 0xc3c8c4, sign: 'AMBULANS' },
    { name: 'Driftcentral', x: 158, z: 18, w: 22, d: 18, color: 0x7d8c91, sign: 'DRIFTCENTRAL' }
  ];
  for (const b of buildings) {
    addRoomShell(b.x, b.z, b.w, b.d, 6.5, { name: b.name, wall: b.color, floor: 0x626b6d, ceiling: 0xd7d8d2, doorWidth: 4 });
    addBox(`${b.name} roof`, b.x, 6.9, b.z, b.w + 0.8, 0.35, b.d + 0.8, 0x354951);
    addLabel(b.sign, b.x, 8, b.z + b.d / 2 + 1);
    addBox(`${b.name} interior counter`, b.x - b.w * 0.25, 1.05, b.z - 3, 3.8, 1.1, 1.0, 0x3b4e55);
    addDesk(b.x + b.w * 0.2, b.z - 4.5, 0x4c5a5d, 2.4);
    if (b.name === 'Flygplatsredskap AB') {
      // Product display bays, shelves and a small parts counter.
      for (let i = 0; i < 3; i++) {
        const x = b.x - 7 + i * 7;
        addBox('Shop display shelf', x, 1.35, b.z + 2.5, 4.5, 2.5, 0.65, 0x45565b);
        for (let level = 0; level < 3; level++) addBox('Shelf product case', x, 0.55 + level * 0.72, b.z + 2.05, 2.4, 0.42, 0.32, [0xb4a16d, 0x667f8b, 0x9c6f55][level]);
      }
    } else if (b.name === 'Fordonsverkstad') {
      // Workshop lift, tool benches and spare-part racks.
      addBox('Workshop service pit', b.x, 0.08, b.z + 2, 7, 0.12, 5, 0x20292d);
      for (let side of [-1, 1]) {
        addBox('Workshop lift post', b.x + side * 4.5, 2.1, b.z + 1, 0.35, 4.2, 0.35, 0xd4a23f);
        addBox('Workshop tool bench', b.x + side * 9, 1, b.z - 4, 3.2, 1.8, 0.8, 0x39464b);
      }
      for (let i = 0; i < 4; i++) addBox('Workshop parts shelf', b.x - 10 + i * 6, 2, b.z - 7, 4.8, 3.5, 0.6, 0x48585c);
    } else if (b.name === 'Brandstation') {
      // Two apparatus bays and equipment lockers.
      for (let i = 0; i < 2; i++) {
        addBox('Fire station bay door', b.x - 6 + i * 12, 2.6, b.z + b.d / 2 - 0.22, 8, 5.1, 0.12, 0x4a5659);
        addBox('Fire vehicle placeholder', b.x - 6 + i * 12, 0.95, b.z - 1, 5.8, 1.8, 2.8, 0xb52f27);
        for (let wheel = -1; wheel <= 1; wheel += 2) addCylinder('Fire vehicle wheel', b.x - 6 + i * 12 + wheel * 2.1, 0.45, b.z + 0.2, 0.48, 0.48, 0.28, 0x171a1c, 16).rotation.z = Math.PI / 2;
      }
      for (let i = 0; i < 4; i++) addBox('Fire equipment locker', b.x - 8 + i * 5.2, 1.5, b.z - 7, 1.6, 3, 0.8, 0x9b3029);
    } else if (b.name === 'Ambulansstation') {
      addBox('Ambulance bay door', b.x, 2.6, b.z + b.d / 2 - 0.22, 9, 5.1, 0.12, 0x4a5659);
      addBox('Ambulance vehicle placeholder', b.x, 1.05, b.z - 1, 6.4, 2.1, 3.1, 0xe6e8e4);
      addBox('Ambulance red stripe', b.x, 1.05, b.z + 0.58, 6.1, 0.25, 0.04, 0xb72d2d);
      for (let side of [-1, 1]) addCylinder('Ambulance wheel', b.x + side * 2.2, 0.5, b.z, 0.5, 0.5, 0.3, 0x171a1c, 16).rotation.z = Math.PI / 2;
    } else {
      addBox('Operations wall screen', b.x, 3.1, b.z - 7, 9, 2.8, 0.18, 0x101d24);
      addBox('Operations screen image', b.x, 3.1, b.z - 6.88, 8.6, 2.35, 0.03, 0x24566b);
      for (let i = 0; i < 3; i++) addDesk(b.x - 6 + i * 6, b.z + 1, 0x3d4c51, 2.3);
    }
  }
}
function init3D() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fc3d5);
  scene.fog = new THREE.Fog(0x9fc3d5, 120, 420);
  camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 900);
  camera.position.set(0, playerHeight, 12);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = true;
  renderer.physicallyCorrectLights = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  gameUI.prepend(renderer.domElement);
  clock = new THREE.Clock();

  scene.add(new THREE.HemisphereLight(0xdceeff, 0x526047, 2.0));
  const sun = new THREE.DirectionalLight(0xfff0d7, 2.6);
  sun.position.set(-80, 110, 45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -180; sun.shadow.camera.right = 180;
  sun.shadow.camera.top = 180; sun.shadow.camera.bottom = -180;
  scene.add(sun);

  const groundMat = new THREE.MeshStandardMaterial({ color: 0x58754c, roughness: 1, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700, 1, 1), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.16;
  ground.receiveShadow = true;
  scene.add(ground);

  addRunway();
  addTerminal();
  addOffice();
  addServiceBuildings();

  // Distant low-detail landscape silhouettes.
  for (let i = 0; i < 45; i++) {
    const x = (Math.sin(i * 8.31) * 0.5 + 0.5) * 560 - 280;
    const z = -260 - (i % 8) * 35;
    const h = 12 + (i % 5) * 5;
    addBox("Distant building", x, h / 2, z, 12 + (i % 4) * 5, h, 12 + (i % 3) * 4, 0x7d8d8e);
  }

  window.addEventListener("resize", onResize);
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === renderer.domElement) {
      $("start-screen").classList.add("hidden");
      $("hint").textContent = "WASD: gå · Mus: titta · Shift: spring · E: använd";
    } else if (!$("computer-panel").classList.contains("hidden")) {
      // Keep the computer panel open when pointer lock is released for interaction.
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
  if (document.pointerLockElement !== renderer?.domElement) return;
  yaw -= event.movementX * 0.0022;
  pitch -= event.movementY * 0.0022;
  pitch = Math.max(-Math.PI / 2 + 0.08, Math.min(Math.PI / 2 - 0.08, pitch));
  camera.rotation.order = "YXZ";
  camera.rotation.set(pitch, yaw, 0);
}
function onKeyDown(event) {
  keys.add(event.code);
  if (["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ShiftLeft"].includes(event.code)) event.preventDefault();
  if (event.code === "Space" && canJump && document.pointerLockElement) {
    velocityY = 7.2;
    canJump = false;
  }
  if (event.code === "KeyE" && document.pointerLockElement) interact();
}
function onKeyUp(event) { keys.delete(event.code); }
function interact() {
  const target = interactables.find(item => camera.position.distanceTo(item.object.position) < 3.2);
  if (target?.action === "computer") {
    document.exitPointerLock();
    $("computer-panel").classList.remove("hidden");
  }
}
function updateMovement(dt) {
  if (document.pointerLockElement !== renderer.domElement) return;
  const speed = keys.has("ShiftLeft") ? 10 : 5.2;
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const direction = new THREE.Vector3();
  if (keys.has("KeyW")) direction.add(forward);
  if (keys.has("KeyS")) direction.sub(forward);
  if (keys.has("KeyD")) direction.add(right);
  if (keys.has("KeyA")) direction.sub(right);
  if (direction.lengthSq()) {
    direction.normalize().multiplyScalar(speed * dt);
    const nextX = camera.position.x + direction.x;
    const nextZ = camera.position.z + direction.z;
    if (!colliders.some(c => Math.abs(nextX - c.x) < c.sx / 2 + playerRadius && Math.abs(camera.position.z - c.z) < c.sz / 2 + playerRadius)) camera.position.x = nextX;
    if (!colliders.some(c => Math.abs(camera.position.x - c.x) < c.sx / 2 + playerRadius && Math.abs(nextZ - c.z) < c.sz / 2 + playerRadius)) camera.position.z = nextZ;
  }
  velocityY -= 18 * dt;
  camera.position.y += velocityY * dt;
  if (camera.position.y <= playerHeight) {
    camera.position.y = playerHeight;
    velocityY = 0;
    canJump = true;
  }
  const near = interactables.some(item => camera.position.distanceTo(item.object.position) < 3.2);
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
