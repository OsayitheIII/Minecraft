import * as THREE from 'three';

const WORLD_W = 40;
const WORLD_D = 40;
const WORLD_H = 24;

const TILE = 16;
const TILE_COUNT = 8; // 128x16 PNG: slots 0..7 left to right
const ATLAS_PATH = './textures.png';
const UV_PAD = 0.002;

const BLOCKS = {
  1: { name: 'Grass', color: '#5ca935', tiles: { top: 0, side: 1, bottom: 2 } },
  2: { name: 'Dirt', color: '#8b5a2b', tiles: { top: 2, side: 2, bottom: 2 } },
  3: { name: 'Stone', color: '#7d8085', tiles: { top: 3, side: 3, bottom: 3 } },
  4: { name: 'Wood', color: '#6e4726', tiles: { top: 5, side: 4, bottom: 5 } },
  5: { name: 'Leaves', color: '#3b7d23', tiles: { top: 6, side: 6, bottom: 6 } },
  6: { name: 'Sand', color: '#d8c37a', tiles: { top: 7, side: 7, bottom: 7 } }
};

const FACES = [
  { dir: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.86 },
  { dir: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.86 },
  { dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1.0 },
  { dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.65 },
  { dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.92 },
  { dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.92 }
];

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 24, 52);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 100);
camera.rotation.order = 'YXZ';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.9));
const sun = new THREE.DirectionalLight(0xffffff, 0.45);
sun.position.set(20, 35, 15);
scene.add(sun);

const world = new Uint8Array(WORLD_W * WORLD_H * WORLD_D);
const inBounds = (x, y, z) =>
  x >= 0 && x < WORLD_W && y >= 0 && y < WORLD_H && z >= 0 && z < WORLD_D;
const idx = (x, y, z) => x + WORLD_W * (z + WORLD_D * y);
const getBlock = (x, y, z) => (inBounds(x, y, z) ? world[idx(x, y, z)] : 0);
const setBlock = (x, y, z, id) => {
  if (inBounds(x, y, z)) world[idx(x, y, z)] = id;
};

function configurePixelTexture(tex) {
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildFallbackAtlasCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * TILE_COUNT;
  canvas.height = TILE;
  const ctx = canvas.getContext('2d');
  const colours = ['#5ca935', '#6e8c32', '#8b5a2b', '#7d8085', '#6e4726', '#a87d4b', '#3b7d23', '#d8c37a'];
  colours.forEach((hex, slot) => {
    ctx.fillStyle = hex;
    ctx.fillRect(slot * TILE, 0, TILE, TILE);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.strokeRect(slot * TILE + 0.5, 0.5, TILE - 1, TILE - 1);
  });
  return canvas;
}

const worldMaterial = new THREE.MeshLambertMaterial({
  map: configurePixelTexture(new THREE.CanvasTexture(buildFallbackAtlasCanvas())),
  vertexColors: true
});

let usingPngAtlas = false;
new THREE.TextureLoader().load(
  ATLAS_PATH,
  (pngTex) => {
    worldMaterial.map.dispose();
    worldMaterial.map = configurePixelTexture(pngTex);
    worldMaterial.needsUpdate = true;
    usingPngAtlas = true;
    renderHotbar();
  },
  undefined,
  () => {
    console.warn(`Could not load ${ATLAS_PATH}; using built-in placeholder tiles.`);
  }
);

let worldMesh = null;

function generateWorld() {
  for (let x = 0; x < WORLD_W; x++) {
    for (let z = 0; z < WORLD_D; z++) {
      const h = Math.floor(
        6 +
          Math.sin(x * 0.22) * 2.2 +
          Math.cos(z * 0.22) * 2.2 +
          Math.sin((x + z) * 0.12) * 1.6
      );
      for (let y = 0; y <= h; y++) {
        if (y === h) {
          setBlock(x, y, z, h <= 4 ? 6 : 1);
        } else if (y >= h - 2) {
          setBlock(x, y, z, 2);
        } else {
          setBlock(x, y, z, 3);
        }
      }
      if (
        h >= 6 &&
        x > 3 &&
        x < WORLD_W - 4 &&
        z > 3 &&
        z < WORLD_D - 4 &&
        Math.random() < 0.025
      ) {
        for (let ty = 1; ty <= 4; ty++) setBlock(x, h + ty, z, 4);
        for (let lx = -2; lx <= 2; lx++) {
          for (let lz = -2; lz <= 2; lz++) {
            for (let ly = 3; ly <= 5; ly++) {
              if (Math.abs(lx) + Math.abs(lz) <= 3 && getBlock(x + lx, h + ly, z + lz) === 0) {
                setBlock(x + lx, h + ly, z + lz, 5);
              }
            }
          }
        }
      }
    }
  }
}

function rebuildMesh() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  let vertCount = 0;

  for (let y = 0; y < WORLD_H; y++) {
    for (let z = 0; z < WORLD_D; z++) {
      for (let x = 0; x < WORLD_W; x++) {
        const id = getBlock(x, y, z);
        if (!id) continue;
        const tiles = BLOCKS[id].tiles;

        for (const face of FACES) {
          const [dx, dy, dz] = face.dir;
          if (getBlock(x + dx, y + dy, z + dz) !== 0) continue;

          const slot =
            dy === 1 ? tiles.top : dy === -1 ? tiles.bottom : tiles.side;
          const u0 = slot / TILE_COUNT + UV_PAD;
          const u1 = (slot + 1) / TILE_COUNT - UV_PAD;
          const v0 = UV_PAD;
          const v1 = 1 - UV_PAD;

          for (const [cx, cy, cz] of face.corners) {
            positions.push(x + cx, y + cy, z + cz);
            normals.push(dx, dy, dz);
            colors.push(face.shade, face.shade, face.shade);
          }
          uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
          indices.push(
            vertCount, vertCount + 1, vertCount + 2,
            vertCount, vertCount + 2, vertCount + 3
          );
          vertCount += 4;
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();

  if (worldMesh) {
    worldMesh.geometry.dispose();
    worldMesh.geometry = geo;
  } else {
    worldMesh = new THREE.Mesh(geo, worldMaterial);
    scene.add(worldMesh);
  }
}

let selectedBlock = 1;
const hotbar = document.getElementById('hotbar');
function renderHotbar() {
  hotbar.innerHTML = '';
  for (const [idStr, info] of Object.entries(BLOCKS)) {
    const id = Number(idStr);
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = `slot${id === selectedBlock ? ' active' : ''}`;
    slot.style.background = 'transparent';
    const previewTile = info.tiles.side;
    const swatchStyle = usingPngAtlas
      ? `background-image:url('${ATLAS_PATH}');background-size:${TILE_COUNT * 100}% 100%;background-position:${(previewTile / (TILE_COUNT - 1)) * 100}% 0;`
      : `background:${info.color};`;
    slot.innerHTML = `<div class="swatch" style="${swatchStyle}"></div><span>${id} ${info.name}</span>`;
    slot.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      selectedBlock = id;
      renderHotbar();
    });
    hotbar.appendChild(slot);
  }
}

const player = {
  pos: new THREE.Vector3(WORLD_W / 2, 14, WORLD_D / 2),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: -0.2,
  height: 1.7,
  radius: 0.3,
  onGround: false
};

function collides(pos) {
  const minX = Math.floor(pos.x - player.radius);
  const maxX = Math.floor(pos.x + player.radius);
  const minY = Math.floor(pos.y - player.height);
  const maxY = Math.floor(pos.y + 0.1);
  const minZ = Math.floor(pos.z - player.radius);
  const maxZ = Math.floor(pos.z + player.radius);
  for (let y = minY; y <= maxY; y++) {
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        if (getBlock(x, y, z) !== 0) return true;
      }
    }
  }
  return false;
}

const raycaster = new THREE.Raycaster();
raycaster.far = 6;

function actBlock(mode) {
  if (!worldMesh) return;
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObject(worldMesh);
  if (!hits.length) return;

  const hit = hits[0];
  const n = hit.face.normal;
  if (mode === 'break') {
    const bx = Math.floor(hit.point.x - n.x * 0.01);
    const by = Math.floor(hit.point.y - n.y * 0.01);
    const bz = Math.floor(hit.point.z - n.z * 0.01);
    setBlock(bx, by, bz, 0);
    rebuildMesh();
  } else {
    const bx = Math.floor(hit.point.x + n.x * 0.01);
    const by = Math.floor(hit.point.y + n.y * 0.01);
    const bz = Math.floor(hit.point.z + n.z * 0.01);
    if (inBounds(bx, by, bz)) {
      setBlock(bx, by, bz, selectedBlock);
      if (collides(player.pos)) {
        setBlock(bx, by, bz, 0);
      } else {
        rebuildMesh();
      }
    }
  }
}

const keys = new Set();
const overlay = document.getElementById('overlay');

overlay.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  overlay.classList.add('hidden');
});

// Multi-touch drag on the canvas to look around
let lookPointerId = null;
let lastLookX = 0;
let lastLookY = 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!overlay.classList.contains('hidden')) return;
  if (lookPointerId === null) {
    lookPointerId = e.pointerId;
    lastLookX = e.clientX;
    lastLookY = e.clientY;
    renderer.domElement.setPointerCapture(e.pointerId);
  }
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerId !== lookPointerId) return;
  const dx = e.clientX - lastLookX;
  const dy = e.clientY - lastLookY;
  lastLookX = e.clientX;
  lastLookY = e.clientY;
  player.yaw -= dx * 0.0055;
  player.pitch = Math.max(-1.54, Math.min(1.54, player.pitch - dy * 0.0055));
});

const endLook = (e) => {
  if (e.pointerId === lookPointerId) lookPointerId = null;
};
renderer.domElement.addEventListener('pointerup', endLook);
renderer.domElement.addEventListener('pointercancel', endLook);

// On-screen directional pad (works with multi-touch while looking)
document.querySelectorAll('.pad-btn').forEach((btn) => {
  const code = btn.dataset.key;
  const press = (e) => {
    e.preventDefault();
    e.stopPropagation();
    keys.add(code);
    btn.classList.add('pressed');
    btn.setPointerCapture(e.pointerId);
  };
  const release = (e) => {
    e.stopPropagation();
    keys.delete(code);
    btn.classList.remove('pressed');
  };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
});

const bindAction = (id, onDown, onUp) => {
  const btn = document.getElementById(id);
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    btn.classList.add('pressed');
    onDown();
  });
  const release = () => {
    btn.classList.remove('pressed');
    if (onUp) onUp();
  };
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
};

bindAction('btn-break', () => actBlock('break'));
bindAction('btn-place', () => actBlock('place'));
bindAction('btn-jump', () => keys.add('Space'), () => keys.delete('Space'));

// Optional keyboard fallback
document.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code.startsWith('Digit')) {
    const n = Number(e.code.slice(5));
    if (BLOCKS[n]) {
      selectedBlock = n;
      renderHotbar();
    }
  }
});
document.addEventListener('keyup', (e) => keys.delete(e.code));

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

generateWorld();
rebuildMesh();
renderHotbar();

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  const move = new THREE.Vector3();

  if (keys.has('KeyW')) move.add(forward);
  if (keys.has('KeyS')) move.sub(forward);
  if (keys.has('KeyD')) move.add(right);
  if (keys.has('KeyA')) move.sub(right);
  if (move.lengthSq() > 0) move.normalize().multiplyScalar(6.2);

  player.vel.x = move.x;
  player.vel.z = move.z;
  player.vel.y -= 22 * dt;

  if (keys.has('Space') && player.onGround) {
    player.vel.y = 8.4;
    player.onGround = false;
  }

  const nextX = player.pos.clone();
  nextX.x += player.vel.x * dt;
  if (!collides(nextX)) player.pos.x = nextX.x;

  const nextZ = player.pos.clone();
  nextZ.z += player.vel.z * dt;
  if (!collides(nextZ)) player.pos.z = nextZ.z;

  const nextY = player.pos.clone();
  nextY.y += player.vel.y * dt;
  if (!collides(nextY)) {
    player.pos.y = nextY.y;
    player.onGround = false;
  } else {
    if (player.vel.y < 0) player.onGround = true;
    player.vel.y = 0;
  }

  if (player.pos.y < -8) {
    player.pos.set(WORLD_W / 2, 16, WORLD_D / 2);
    player.vel.set(0, 0, 0);
  }

  camera.position.copy(player.pos);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  renderer.render(scene, camera);
}

requestAnimationFrame(loop);
