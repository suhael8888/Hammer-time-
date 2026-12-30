const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;
const GROUND_Y = 468;
canvas.width = GAME_WIDTH;
canvas.height = GAME_HEIGHT;

// UI Elements
const mainMenu = document.getElementById("mainMenu");
const levelsModal = document.getElementById("levelsModal");
const howToPlayModal = document.getElementById("howToPlayModal");
const gameHud = document.getElementById("gameHud");
const playBtn = document.getElementById("playBtn");
const levelsBtn = document.getElementById("levelsBtn");
const howToPlayBtn = document.getElementById("howToPlayBtn");
const soundBtn = document.getElementById("soundBtn");
const soundIcon = document.getElementById("soundIcon");
const soundLabel = document.getElementById("soundLabel");
const selectedLevelLabel = document.getElementById("selectedLevelLabel");
const hudLevelName = document.getElementById("hudLevelName");
const backToMenuBtn = document.getElementById("backToMenuBtn");
const levelCards = document.querySelectorAll(".level-card");
const closeModalBtns = document.querySelectorAll(".close-modal-btn");

// 10 Realm Themes
const LEVEL_THEMES = {
  1: { name: "Ironwood Keep", sky: ["#131326", "#262040", "#3b2638", "#12101a"], moon: "#fff1c9", floor: ["#2f2a38", "#1d1a24", "#0d0c12"] },
  2: { name: "Forge of Destruction", sky: ["#1c0e13", "#3b171b", "#521e14", "#14090d"], moon: "#ffbf75", floor: ["#3a2323", "#241315", "#12090a"] },
  3: { name: "Crystal Cavern", sky: ["#091326", "#13294b", "#1e3a5f", "#080f1d"], moon: "#a5f3fc", floor: ["#1e2f47", "#121e30", "#080e18"] },
  4: { name: "Collapsing Fortress", sky: ["#14151c", "#262833", "#383440", "#0e0f14"], moon: "#cbd5e1", floor: ["#33303b", "#1f1d26", "#0f0e14"] },
  5: { name: "Volcanic Battlefield", sky: ["#240b0b", "#4f1612", "#7a2414", "#1a0908"], moon: "#fed7aa", floor: ["#3d1c16", "#26100d", "#120706"] },
  6: { name: "Frozen Kingdom", sky: ["#0c1e33", "#1e3a5f", "#3b6e9c", "#0f2336"], moon: "#e0f2fe", floor: ["#7dd3fc", "#38bdf8", "#0c4a6e"] },
  7: { name: "Shadow Arena", sky: ["#090612", "#170e2b", "#2a1440", "#06040a"], moon: "#c4b5fd", floor: ["#1f182e", "#120d1c", "#08060c"] },
  8: { name: "Mechanical Dungeon", sky: ["#141312", "#262320", "#3a3228", "#0f0e0d"], moon: "#fcd34d", floor: ["#3b3630", "#24201c", "#12100e"] },
  9: { name: "Dragon's Stronghold", sky: ["#1f0709", "#4a1014", "#731e18", "#140507"], moon: "#fca5a5", floor: ["#3b171b", "#240d10", "#120608"] },
  10: { name: "Final Hammer Champion", sky: ["#1a0e0a", "#472214", "#6e3a16", "#120a07"], moon: "#fef08a", floor: ["#3b2c20", "#241b13", "#120d09"] },
};

// Game State
let gameState = "menu"; // "menu" | "playing"
let soundEnabled = true;
let selectedLevel = { id: 1, name: "Ironwood Keep" };
let lastTime = 0;
let elapsedTime = 0;
let slamTimer = 0;
let screenShake = 0;
let fadeAlpha = 0;
let musicTimer = 0;
const stars = Array.from({ length: 42 }, () => ({
  x: Math.random() * GAME_WIDTH,
  y: Math.random() * 240,
  size: 1 + Math.random() * 1.8,
  phase: Math.random() * Math.PI * 2,
}));

// Input State
const keys = {
  left: false,
  right: false,
  jump: false,
};

// Player Entity
const player = {
  x: GAME_WIDTH / 2,
  y: GROUND_Y,
  vx: 0,
  vy: 0,
  halfWidth: 28,
  facing: 1,
  onGround: true,
  speed: 310,
  accel: 2200,
  friction: 1900,
  jumpForce: -620,
  gravity: 1650,
  state: "idle", // "idle" | "run" | "jump" | "fall" | "attack"
  animTime: 0,
  attackTimer: 0,
  attackDuration: 0.38,
  squashX: 1,
  squashY: 1,
  coyoteTimer: 0,
  hp: 100,
  maxHp: 100,
  invulnTimer: 0,
};

// Giant Hammer Physics (angular velocity, acceleration, inertia, momentum)
const hammer = {
  angle: -0.35,
  angularVelocity: 0,
  angularAcceleration: 0,
  inertia: 1.85,
  damping: 3.4,
  restAngle: -0.35,
  springStiffness: 14,
  swingTorque: 0,
  swingTimer: 0,
  swingDuration: 0.34,
  hasHitGround: false,
  prevPlayerVx: 0,
  trail: [],
  sparks: [],
  headX: GAME_WIDTH / 2,
  headY: GROUND_Y - 120,
  headRadius: 34,
  attackType: "normal", // "normal" | "heavy"
  normalCooldown: 0,
  heavyCooldown: 0,
  hitIds: new Set(),
  energy: 100,
  maxEnergy: 100,
  energyRegen: 22,
};

// Combat entities (enemies, obstacles, platforms, switches, lava, exit gate)
let enemies = [];
let obstacles = [];
let platforms = [];
let switches = [];
let lavaZones = [];
let fallingRocks = [];
let rockSpawnTimer = 1.6;
let damageNumbers = [];
let nextEntityId = 1;
let score = 0;
let levelTimer = 100;
let levelBonusAwarded = false;
let levelCleared = false;
let gameOver = false;
let unlockedLevel = Math.max(1, Number(localStorage.getItem("hammerTime_unlockedLevel")) || 1);
let highScore = Number(localStorage.getItem("hammerTime_highScore")) || 0;

function saveProgress() {
  localStorage.setItem("hammerTime_unlockedLevel", String(unlockedLevel));
  localStorage.setItem("hammerTime_highScore", String(highScore));
}

function updateLevelLockUI() {
  levelCards.forEach((card) => {
    const lvl = Number(card.dataset.level);
    const locked = lvl > unlockedLevel;
    card.disabled = locked;
    card.style.opacity = locked ? "0.42" : "1";
    card.style.cursor = locked ? "not-allowed" : "pointer";
  });
}
updateLevelLockUI();
let currentWave = 1;
let maxWaves = 1;
let exitGate = { x: 740, y: GROUND_Y, width: 58, height: 98, open: false };

const objectives = {
  movedLeft: false,
  movedRight: false,
  jumped: false,
  smashedTarget: false,
  defeatedAll: false,
};

function resetObjectives() {
  objectives.movedLeft = false;
  objectives.movedRight = false;
  objectives.jumped = false;
  objectives.smashedTarget = false;
  objectives.defeatedAll = false;
  levelCleared = false;
  gameOver = false;
}

function spawnLevelEntities(levelId) {
  enemies = [];
  obstacles = [];
  platforms = [];
  switches = [];
  lavaZones = [];
  fallingRocks = [];
  rockSpawnTimer = 1.6;
  damageNumbers = [];
  currentWave = 1;
  maxWaves = 1;
  resetObjectives();

  exitGate = { x: 742, y: GROUND_Y, width: 58, height: 98, open: false };

  if (levelId === 1) {
    // Level 1: Hammer Training Ground — curated arena with platforms, crates, stone barriers & basic foes
    platforms = [
      { x: 185, y: 382, width: 140, height: 18 },
      { x: 425, y: 342, width: 150, height: 18 },
    ];

    obstacles = [
      { id: nextEntityId++, x: 255, y: 382, width: 42, height: 42, hp: 30, maxHp: 30, type: "crate", hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 355, y: GROUND_Y, width: 44, height: 44, hp: 30, maxHp: 30, type: "crate", hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 545, y: GROUND_Y, width: 46, height: 66, hp: 55, maxHp: 55, type: "pillar", hitFlash: 0, alive: true },
    ];

    enemies = [
      { id: nextEntityId++, x: 490, y: GROUND_Y, vx: 0, vy: 0, width: 44, height: 64, hp: 50, maxHp: 50, speed: 42, dir: -1, hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 640, y: GROUND_Y, vx: 0, vy: 0, width: 44, height: 64, hp: 50, maxHp: 50, speed: 48, dir: -1, hitFlash: 0, alive: true },
    ];
    return;
  }

  if (levelId === 2) {
    // Level 2: Forge of Destruction — lava pit, moving platform, metal barriers, forge switch & enemy warriors
    lavaZones = [
      { x: 255, width: 190 },
    ];

    platforms = [
      { x: 265, y: 392, width: 110, height: 16, vx: 72, minX: 255, maxX: 355, deltaX: 0 },
      { x: 470, y: 330, width: 120, height: 16, vx: 0, minX: 470, maxX: 470, deltaX: 0 },
    ];

    switches = [
      { id: nextEntityId++, x: 530, y: 330, width: 32, height: 28, active: false },
    ];

    obstacles = [
      { id: nextEntityId++, x: 185, y: GROUND_Y, width: 42, height: 74, hp: 85, maxHp: 85, type: "metal", hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 585, y: GROUND_Y, width: 42, height: 74, hp: 85, maxHp: 85, type: "metal", hitFlash: 0, alive: true },
    ];

    enemies = [
      { id: nextEntityId++, x: 515, y: GROUND_Y, vx: 0, vy: 0, width: 46, height: 68, hp: 78, maxHp: 78, speed: 58, dir: -1, hitFlash: 0, alive: true, variant: "warrior" },
      { id: nextEntityId++, x: 650, y: GROUND_Y, vx: 0, vy: 0, width: 46, height: 68, hp: 78, maxHp: 78, speed: 62, dir: -1, hitFlash: 0, alive: true, variant: "warrior" },
    ];
    return;
  }

  if (levelId === 3) {
    // Level 3: Crystal Cavern — glowing crystals, dangerous pit, energy switch, underground foes & guardian
    lavaZones = [
      { x: 270, width: 145, kind: "pit" },
    ];

    platforms = [
      { x: 255, y: 388, width: 120, height: 16, vx: 0, minX: 255, maxX: 255, deltaX: 0 },
      { x: 465, y: 332, width: 130, height: 16, vx: 0, minX: 465, maxX: 465, deltaX: 0 },
    ];

    switches = [
      { id: nextEntityId++, x: 530, y: 332, width: 32, height: 28, active: false },
    ];

    obstacles = [
      { id: nextEntityId++, x: 185, y: GROUND_Y, width: 38, height: 72, hp: 55, maxHp: 55, type: "crystal", hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 315, y: 388, width: 34, height: 56, hp: 40, maxHp: 40, type: "crystal", hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 565, y: GROUND_Y, width: 38, height: 72, hp: 55, maxHp: 55, type: "crystal", hitFlash: 0, alive: true },
    ];

    enemies = [
      { id: nextEntityId++, x: 475, y: GROUND_Y, vx: 0, vy: 0, width: 42, height: 60, hp: 65, maxHp: 65, speed: 58, dir: -1, hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 645, y: GROUND_Y, vx: 0, vy: 0, width: 58, height: 92, hp: 145, maxHp: 145, speed: 44, dir: -1, hitFlash: 0, alive: true, variant: "guardian" },
    ];
    return;
  }

  if (levelId === 4) {
    // Level 4: Collapsing Fortress — armored guards, falling rocks, collapsing platforms, destructible walls
    platforms = [
      { x: 170, y: 392, width: 120, height: 16, vx: 0, deltaX: 0, collapsible: true, triggered: false, collapseTimer: 0, respawnTimer: 0, fallen: false },
      { x: 350, y: 342, width: 130, height: 16, vx: 0, deltaX: 0, collapsible: true, triggered: false, collapseTimer: 0, respawnTimer: 0, fallen: false },
      { x: 540, y: 382, width: 115, height: 16, vx: 0, deltaX: 0, collapsible: true, triggered: false, collapseTimer: 0, respawnTimer: 0, fallen: false },
    ];

    obstacles = [
      { id: nextEntityId++, x: 295, y: GROUND_Y, width: 42, height: 108, hp: 70, maxHp: 70, type: "wall", hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 590, y: GROUND_Y, width: 42, height: 108, hp: 70, maxHp: 70, type: "wall", hitFlash: 0, alive: true },
    ];

    enemies = [
      { id: nextEntityId++, x: 430, y: GROUND_Y, vx: 0, vy: 0, width: 48, height: 72, hp: 105, maxHp: 105, speed: 50, dir: -1, hitFlash: 0, alive: true, variant: "armored" },
      { id: nextEntityId++, x: 650, y: GROUND_Y, vx: 0, vy: 0, width: 48, height: 72, hp: 105, maxHp: 105, speed: 54, dir: -1, hitFlash: 0, alive: true, variant: "armored" },
    ];
    return;
  }

  if (levelId === 5) {
    // Level 5: Volcanic Battlefield — lava rivers, fire creatures, rock barriers, cooling switch & limited energy
    lavaZones = [
      { x: 200, width: 120 },
      { x: 470, width: 120 },
    ];

    platforms = [
      { x: 205, y: 392, width: 105, height: 16, vx: 45, minX: 195, maxX: 250, deltaX: 0 },
      { x: 475, y: 356, width: 105, height: 16, vx: 0, deltaX: 0, collapsible: true, triggered: false, collapseTimer: 0, respawnTimer: 0, fallen: false },
    ];

    switches = [
      { id: nextEntityId++, x: 395, y: GROUND_Y, width: 32, height: 28, active: false, kind: "cool" },
    ];

    obstacles = [
      { id: nextEntityId++, x: 155, y: GROUND_Y, width: 42, height: 68, hp: 70, maxHp: 70, type: "pillar", hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 625, y: GROUND_Y, width: 42, height: 68, hp: 70, maxHp: 70, type: "pillar", hitFlash: 0, alive: true },
    ];

    enemies = [
      { id: nextEntityId++, x: 380, y: GROUND_Y, vx: 0, vy: 0, width: 44, height: 64, hp: 90, maxHp: 90, speed: 62, dir: -1, hitFlash: 0, alive: true, variant: "fire" },
      { id: nextEntityId++, x: 665, y: GROUND_Y, vx: 0, vy: 0, width: 46, height: 68, hp: 100, maxHp: 100, speed: 66, dir: -1, hitFlash: 0, alive: true, variant: "fire" },
    ];
    return;
  }

  if (levelId === 6) {
    // Level 6: Frozen Kingdom — slippery ice physics, frozen enemies, ice barriers, frozen switch & falling ice blocks
    platforms = [
      { x: 185, y: 388, width: 145, height: 16, vx: 0, deltaX: 0 },
      { x: 440, y: 342, width: 150, height: 16, vx: 0, deltaX: 0 },
    ];

    switches = [
      { id: nextEntityId++, x: 515, y: 342, width: 32, height: 28, active: false },
    ];

    obstacles = [
      { id: nextEntityId++, x: 255, y: 388, width: 38, height: 58, hp: 50, maxHp: 50, type: "crystal", hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 375, y: GROUND_Y, width: 42, height: 70, hp: 60, maxHp: 60, type: "crystal", hitFlash: 0, alive: true },
    ];

    enemies = [
      { id: nextEntityId++, x: 490, y: GROUND_Y, vx: 0, vy: 0, width: 44, height: 66, hp: 95, maxHp: 95, speed: 56, dir: -1, hitFlash: 0, alive: true, variant: "ice" },
      { id: nextEntityId++, x: 645, y: GROUND_Y, vx: 0, vy: 0, width: 46, height: 70, hp: 110, maxHp: 110, speed: 60, dir: -1, hitFlash: 0, alive: true, variant: "ice" },
    ];
    return;
  }

  if (levelId === 7) {
    // Level 7: Shadow Arena — enemy waves, hidden switch, moving platform & shadow creatures
    maxWaves = 2;
    platforms = [
      { x: 220, y: 376, width: 130, height: 16, vx: 85, minX: 160, maxX: 340, deltaX: 0 },
      { x: 470, y: 332, width: 125, height: 16, vx: 0, deltaX: 0 },
    ];

    switches = [
      { id: nextEntityId++, x: 532, y: 332, width: 32, height: 28, active: false, hidden: true },
    ];

    obstacles = [
      { id: nextEntityId++, x: 390, y: GROUND_Y, width: 42, height: 64, hp: 60, maxHp: 60, type: "pillar", hitFlash: 0, alive: true },
    ];

    enemies = [
      { id: nextEntityId++, x: 460, y: GROUND_Y, vx: 0, vy: 0, width: 44, height: 66, hp: 90, maxHp: 90, speed: 68, dir: -1, hitFlash: 0, alive: true, variant: "shadow" },
      { id: nextEntityId++, x: 640, y: GROUND_Y, vx: 0, vy: 0, width: 44, height: 66, hp: 90, maxHp: 90, speed: 72, dir: -1, hitFlash: 0, alive: true, variant: "shadow" },
    ];
    return;
  }

  if (levelId === 8) {
    // Level 8: Mechanical Dungeon — switch combination, moving machinery, reinforced metal barriers & mech guards
    platforms = [
      { x: 185, y: 382, width: 130, height: 16, vx: 65, minX: 150, maxX: 280, deltaX: 0 },
      { x: 470, y: 336, width: 130, height: 16, vx: -65, minX: 430, maxX: 560, deltaX: 0 },
    ];

    switches = [
      { id: nextEntityId++, x: 250, y: 382, width: 32, height: 28, active: false },
      { id: nextEntityId++, x: 535, y: 336, width: 32, height: 28, active: false },
    ];

    obstacles = [
      { id: nextEntityId++, x: 350, y: GROUND_Y, width: 44, height: 82, hp: 110, maxHp: 110, type: "metal", hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 585, y: GROUND_Y, width: 44, height: 82, hp: 110, maxHp: 110, type: "metal", hitFlash: 0, alive: true },
    ];

    enemies = [
      { id: nextEntityId++, x: 445, y: GROUND_Y, vx: 0, vy: 0, width: 48, height: 72, hp: 120, maxHp: 120, speed: 58, dir: -1, hitFlash: 0, alive: true, variant: "mech" },
      { id: nextEntityId++, x: 655, y: GROUND_Y, vx: 0, vy: 0, width: 48, height: 72, hp: 120, maxHp: 120, speed: 62, dir: -1, hitFlash: 0, alive: true, variant: "mech" },
    ];
    return;
  }

  if (levelId === 9) {
    // Level 9: Dragon's Stronghold — lava traps, collapsing bridges, 3 switches & powerful armored/fire guards
    lavaZones = [
      { x: 185, width: 140 },
      { x: 430, width: 140 },
    ];

    platforms = [
      { x: 195, y: 386, width: 120, height: 16, vx: 0, deltaX: 0, collapsible: true, triggered: false, collapseTimer: 0, respawnTimer: 0, fallen: false },
      { x: 350, y: 326, width: 110, height: 16, vx: 0, deltaX: 0, collapsible: true, triggered: false, collapseTimer: 0, respawnTimer: 0, fallen: false },
      { x: 445, y: 386, width: 120, height: 16, vx: 0, deltaX: 0, collapsible: true, triggered: false, collapseTimer: 0, respawnTimer: 0, fallen: false },
    ];

    switches = [
      { id: nextEntityId++, x: 255, y: 386, width: 32, height: 28, active: false },
      { id: nextEntityId++, x: 405, y: 326, width: 32, height: 28, active: false },
      { id: nextEntityId++, x: 505, y: 386, width: 32, height: 28, active: false },
    ];

    obstacles = [
      { id: nextEntityId++, x: 375, y: GROUND_Y, width: 42, height: 84, hp: 95, maxHp: 95, type: "wall", hitFlash: 0, alive: true },
    ];

    enemies = [
      { id: nextEntityId++, x: 385, y: GROUND_Y, vx: 0, vy: 0, width: 48, height: 74, hp: 140, maxHp: 140, speed: 62, dir: -1, hitFlash: 0, alive: true, variant: "armored" },
      { id: nextEntityId++, x: 640, y: GROUND_Y, vx: 0, vy: 0, width: 52, height: 78, hp: 160, maxHp: 160, speed: 66, dir: -1, hitFlash: 0, alive: true, variant: "fire" },
    ];
    return;
  }

  if (levelId === 10) {
    // Level 10: Final Hammer Champion — boss arena, protective barriers, falling rocks & powerful Hammer Champion
    platforms = [
      { x: 130, y: 376, width: 130, height: 16, vx: 0, deltaX: 0 },
      { x: 540, y: 376, width: 130, height: 16, vx: 0, deltaX: 0 },
    ];

    obstacles = [
      { id: nextEntityId++, x: 250, y: GROUND_Y, width: 42, height: 78, hp: 90, maxHp: 90, type: "metal", hitFlash: 0, alive: true },
      { id: nextEntityId++, x: 550, y: GROUND_Y, width: 42, height: 78, hp: 90, maxHp: 90, type: "metal", hitFlash: 0, alive: true },
    ];

    enemies = [
      {
        id: nextEntityId++,
        x: 610,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        width: 72,
        height: 112,
        hp: 420,
        maxHp: 420,
        speed: 78,
        dir: -1,
        hitFlash: 0,
        alive: true,
        variant: "boss",
        patternTimer: 2.6,
        vulnerableTimer: 0,
      },
    ];
    return;
  }

  // Fallback for any other level
  platforms = [
    { x: 150, y: 378, width: 130, height: 18 },
    { x: 510, y: 365, width: 130, height: 18 },
  ];

  const enemyCount = Math.min(2 + Math.floor(levelId * 0.7), 7);
  const baseHp = 45 + levelId * 18;

  for (let i = 0; i < enemyCount; i++) {
    const x = 140 + ((i + 0.5) / enemyCount) * (GAME_WIDTH - 220);
    const adjustedX = Math.abs(x - GAME_WIDTH / 2) < 95 ? x + (x < GAME_WIDTH / 2 ? -110 : 110) : x;
    enemies.push({
      id: nextEntityId++,
      x: Math.max(60, Math.min(GAME_WIDTH - 60, adjustedX)),
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      width: 44,
      height: 64 + (levelId % 3) * 8,
      hp: baseHp,
      maxHp: baseHp,
      speed: 45 + levelId * 5 + Math.random() * 18,
      dir: Math.random() < 0.5 ? -1 : 1,
      hitFlash: 0,
      alive: true,
    });
  }

  const obstacleCount = 2 + (levelId % 2);
  for (let i = 0; i < obstacleCount; i++) {
    const isPillar = (levelId + i) % 2 === 0;
    const ox = i === 0 ? 185 : i === 1 ? 615 : 310 + (levelId % 3) * 60;
    obstacles.push({
      id: nextEntityId++,
      x: ox,
      y: GROUND_Y,
      width: isPillar ? 42 : 46,
      height: isPillar ? 68 : 44,
      hp: isPillar ? 60 + levelId * 10 : 35 + levelId * 6,
      maxHp: isPillar ? 60 + levelId * 10 : 35 + levelId * 6,
      type: isPillar ? "pillar" : "crate",
      hitFlash: 0,
      alive: true,
    });
  }
}

function resetPlayer() {
  fadeAlpha = 0.85;
  player.x = 90;
  player.y = GROUND_Y;
  player.vx = 0;
  player.vy = 0;
  player.facing = 1;
  player.onGround = true;
  player.state = "idle";
  player.attackTimer = 0;
  player.squashX = 1;
  player.squashY = 1;
  player.coyoteTimer = 0;
  player.hp = player.maxHp;
  player.invulnTimer = 0;

  hammer.angle = hammer.restAngle;
  hammer.angularVelocity = 0;
  hammer.angularAcceleration = 0;
  hammer.swingTorque = 0;
  hammer.swingTimer = 0;
  hammer.hasHitGround = false;
  hammer.prevPlayerVx = 0;
  hammer.trail = [];
  hammer.sparks = [];
  hammer.normalCooldown = 0;
  hammer.heavyCooldown = 0;
  hammer.energy = hammer.maxEnergy;
  hammer.hitIds.clear();
  score = 0;
  levelTimer = 80 + selectedLevel.id * 10;
  levelBonusAwarded = false;
  spawnLevelEntities(selectedLevel.id);
}

// Audio Context (lazy initialized on user interaction)
let audioCtx = null;

function ensureAudio() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

function playTone(freq, duration, type = "triangle", volume = 0.08) {
  if (!soundEnabled) return;
  ensureAudio();
  if (!audioCtx) return;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(volume, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playJumpSound() {
  if (!soundEnabled) return;
  ensureAudio();
  if (!audioCtx) return;

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(180, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);

  gain.gain.setValueAtTime(0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}

function playHammerSlam() {
  if (!soundEnabled) return;
  ensureAudio();
  if (!audioCtx) return;

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(36, now + 0.32);

  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.36);
}

// Particles (Embers & Dust)
const embers = Array.from({ length: 34 }, () => ({
  x: Math.random() * GAME_WIDTH,
  y: Math.random() * GAME_HEIGHT,
  size: 1.4 + Math.random() * 2.8,
  speedY: 18 + Math.random() * 34,
  drift: (Math.random() - 0.5) * 18,
  alpha: 0.3 + Math.random() * 0.65,
  phase: Math.random() * Math.PI * 2,
}));

const dustParticles = [];

function spawnDust(x, y, count = 6) {
  for (let i = 0; i < count; i++) {
    dustParticles.push({
      x: x + (Math.random() - 0.5) * 28,
      y: y - Math.random() * 6,
      vx: (Math.random() - 0.5) * 120,
      vy: -20 - Math.random() * 70,
      size: 3 + Math.random() * 5,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
    });
  }
}

function spawnSparks(x, y, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * Math.random();
    const speed = 120 + Math.random() * 240;
    hammer.sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      size: 2 + Math.random() * 3,
      life: 0.25 + Math.random() * 0.28,
      maxLife: 0.53,
    });
  }
}

function triggerAttack(type = "normal") {
  if (gameState !== "playing") return;
  const isHeavy = type === "heavy";
  const energyCost = isHeavy ? 28 : 10;
  if (isHeavy && hammer.heavyCooldown > 0) return;
  if (!isHeavy && hammer.normalCooldown > 0) return;
  if (hammer.swingTimer > 0) return;
  if (hammer.energy < energyCost) {
    spawnDamageNumber(player.x, player.y - 125, "LOW ENERGY", false, false);
    playTone(140, 0.08, "sine", 0.06);
    return;
  }

  hammer.energy = Math.max(0, hammer.energy - energyCost);
  hammer.attackType = type;
  hammer.hitIds.clear();
  hammer.hasHitGround = false;

  if (isHeavy) {
    hammer.swingDuration = 0.52;
    hammer.swingTimer = hammer.swingDuration;
    player.attackDuration = hammer.swingDuration;
    player.attackTimer = hammer.swingDuration;
    hammer.angularVelocity = -7.8;
    hammer.swingTorque = 92;
    hammer.heavyCooldown = 1.15;
    screenShake = 8;
  } else {
    hammer.swingDuration = 0.34;
    hammer.swingTimer = hammer.swingDuration;
    player.attackDuration = hammer.swingDuration;
    player.attackTimer = hammer.swingDuration;
    hammer.angularVelocity = -5.5;
    hammer.swingTorque = 58;
    hammer.normalCooldown = 0.42;
    screenShake = 5;
  }

  slamTimer = player.attackDuration;
  playHammerSlam();
}

function triggerJump() {
  if (gameState !== "playing") return;
  if (player.onGround || player.coyoteTimer > 0) {
    player.vy = player.jumpForce;
    player.onGround = false;
    player.coyoteTimer = 0;
    player.squashX = 0.84;
    player.squashY = 1.18;
    objectives.jumped = true;
    spawnDust(player.x, player.y, 7);
    playJumpSound();
  }
}

// Keyboard Controls
window.addEventListener("keydown", (e) => {
  const code = e.code;
  if (gameState === "playing" && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(code)) {
    e.preventDefault();
  }

  if (code === "ArrowLeft" || code === "KeyA") keys.left = true;
  if (code === "ArrowRight" || code === "KeyD") keys.right = true;
  if ((code === "Space" || code === "ArrowUp" || code === "KeyW") && !e.repeat) {
    keys.jump = true;
    triggerJump();
  }
  if (code === "KeyR" && gameState === "playing" && (gameOver || levelCleared)) {
    resetPlayer();
  }
  if ((code === "KeyJ" || code === "Enter") && !e.repeat) {
    if (levelCleared && code === "Enter") {
      advanceToNextLevel();
      return;
    }
    triggerAttack("normal");
  }
  if ((code === "KeyK" || code === "ShiftLeft" || code === "ShiftRight") && !e.repeat) {
    triggerAttack("heavy");
  }
});

window.addEventListener("keyup", (e) => {
  const code = e.code;
  if (code === "ArrowLeft" || code === "KeyA") keys.left = false;
  if (code === "ArrowRight" || code === "KeyD") keys.right = false;
  if (code === "Space" || code === "ArrowUp" || code === "KeyW") keys.jump = false;
});

canvas.addEventListener("mousedown", (e) => {
  if (gameState === "playing") {
    triggerAttack(e.button === 2 ? "heavy" : "normal");
  }
});

canvas.addEventListener("contextmenu", (e) => {
  if (gameState === "playing") e.preventDefault();
});

// UI Event Listeners
playBtn.addEventListener("click", () => {
  playHammerSlam();
  resetPlayer();
  slamTimer = 0.55;
  screenShake = 8;
  gameState = "playing";
  mainMenu.classList.add("hidden");
  gameHud.classList.remove("hidden");
  hudLevelName.textContent = `Level ${selectedLevel.id}: ${selectedLevel.name}`;
});

levelsBtn.addEventListener("click", () => {
  playTone(520, 0.12, "triangle", 0.08);
  levelsModal.classList.remove("hidden");
});

howToPlayBtn.addEventListener("click", () => {
  playTone(460, 0.12, "triangle", 0.08);
  howToPlayModal.classList.remove("hidden");
});

soundBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundBtn.setAttribute("aria-pressed", String(soundEnabled));
  soundBtn.classList.toggle("muted", !soundEnabled);
  soundIcon.innerHTML = soundEnabled ? "&#128266;" : "&#128263;";
  soundLabel.textContent = soundEnabled ? "Sound: ON" : "Sound: OFF";
  if (soundEnabled) {
    playTone(660, 0.14, "sine", 0.08);
  }
});

backToMenuBtn.addEventListener("click", () => {
  playTone(390, 0.12, "triangle", 0.08);
  gameState = "menu";
  gameHud.classList.add("hidden");
  mainMenu.classList.remove("hidden");
  keys.left = false;
  keys.right = false;
  keys.jump = false;
});

levelCards.forEach((card) => {
  card.addEventListener("click", () => {
    levelCards.forEach((c) => c.classList.remove("active"));
    card.classList.add("active");
    selectedLevel = {
      id: Number(card.dataset.level),
      name: card.dataset.name,
    };
    selectedLevelLabel.textContent = `${selectedLevel.id}. ${selectedLevel.name}`;
    playTone(580, 0.15, "triangle", 0.09);
  });
});

closeModalBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    playTone(360, 0.1, "triangle", 0.07);
    const target = document.getElementById(btn.dataset.close);
    if (target) target.classList.add("hidden");
  });
});

// Update Player Physics & Animation State
function updatePlayer(dt) {
  player.animTime += dt;

  // Horizontal input
  const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (moveDir !== 0) {
    player.vx += moveDir * player.accel * dt;
    if (Math.abs(player.vx) > player.speed) {
      player.vx = moveDir * player.speed;
    }
    player.facing = moveDir;
  } else {
    // Apply smooth friction (slippery low friction in Level 6: Frozen Kingdom)
    const activeFriction = selectedLevel.id === 6 ? 260 : player.friction;
    if (Math.abs(player.vx) <= activeFriction * dt) {
      player.vx = 0;
    } else {
      player.vx -= Math.sign(player.vx) * activeFriction * dt;
    }
  }

  // Coyote timer
  if (player.onGround) {
    player.coyoteTimer = 0.1;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  // Apply gravity
  player.vy += player.gravity * dt;

  // Integrate position
  const prevY = player.y;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  if (moveDir < 0) objectives.movedLeft = true;
  if (moveDir > 0) objectives.movedRight = true;

  // Horizontal arena bounds
  if (player.x < player.halfWidth) {
    player.x = player.halfWidth;
    player.vx = 0;
  } else if (player.x > GAME_WIDTH - player.halfWidth) {
    player.x = GAME_WIDTH - player.halfWidth;
    player.vx = 0;
  }

  // One-way platform collision (carries player with moving platforms)
  let landed = false;
  if (player.vy >= 0) {
    for (const plat of platforms) {
      if (plat.fallen) continue;
      const withinX = player.x + player.halfWidth * 0.6 > plat.x && player.x - player.halfWidth * 0.6 < plat.x + plat.width;
      const crossedTop = prevY <= plat.y + 10 && player.y >= plat.y;
      if (withinX && crossedTop) {
        if (!player.onGround && player.vy > 180) {
          player.squashX = 1.16;
          player.squashY = 0.86;
          spawnDust(player.x, plat.y, 6);
        }
        player.y = plat.y;
        player.x += plat.deltaX || 0;
        player.vy = 0;
        player.onGround = true;
        if (plat.collapsible && !plat.triggered) {
          plat.triggered = true;
          plat.collapseTimer = 0.85;
        }
        landed = true;
        break;
      }
    }
  }

  // Ground collision (with lava hazard check)
  if (!landed) {
    if (player.y >= GROUND_Y) {
      const inLava = lavaZones.some((l) => player.x > l.x + 12 && player.x < l.x + l.width - 12);
      if (inLava) {
        spawnSparks(player.x, GROUND_Y, 16);
        screenShake = 10;
        playTone(110, 0.25, "sawtooth", 0.12);
        player.x = 90;
        player.y = GROUND_Y;
        player.vx = 0;
        player.vy = 0;
        player.onGround = true;
      } else {
        if (!player.onGround && player.vy > 180) {
          player.squashX = 1.18;
          player.squashY = 0.84;
          spawnDust(player.x, GROUND_Y, 8);
        }
        player.y = GROUND_Y;
        player.vy = 0;
        player.onGround = true;
      }
    } else {
      player.onGround = false;
    }
  }

  // Occasional run dust
  if (player.onGround && Math.abs(player.vx) > 120 && Math.random() < dt * 10) {
    spawnDust(player.x - player.facing * 14, GROUND_Y, 1);
  }

  // Attack timer
  if (player.attackTimer > 0) {
    player.attackTimer = Math.max(0, player.attackTimer - dt);
  }

  // Smooth squash & stretch recovery
  player.squashX += (1 - player.squashX) * Math.min(1, dt * 14);
  player.squashY += (1 - player.squashY) * Math.min(1, dt * 14);

  // Determine animation state
  if (player.attackTimer > 0) {
    player.state = "attack";
  } else if (!player.onGround) {
    player.state = player.vy < 0 ? "jump" : "fall";
  } else if (Math.abs(player.vx) > 18) {
    player.state = "run";
  } else {
    player.state = "idle";
  }

  // Update giant hammer rotational physics
  updateHammer(dt);
  updateCombatEntities(dt);
}

function circleIntersectsRect(cx, cy, r, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

function spawnDamageNumber(x, y, amount, isCrit = false, isHeavy = false) {
  damageNumbers.push({
    x,
    y,
    text: isCrit ? `${amount}!` : `${amount}`,
    vy: -85,
    life: 0.75,
    maxLife: 0.75,
    color: isCrit ? "#fde047" : isHeavy ? "#fb923c" : "#f8fafc",
    size: isCrit ? 24 : isHeavy ? 20 : 17,
  });
}

function calculateDamage() {
  const isHeavy = hammer.attackType === "heavy";
  const baseDamage = isHeavy ? 42 : 22;
  const momentumBonus = Math.abs(hammer.angularVelocity) * (isHeavy ? 3.2 : 1.8);
  const levelScale = 1 + (selectedLevel.id - 1) * 0.08;
  const isCrit = Math.abs(hammer.angularVelocity) > (isHeavy ? 8.5 : 7.0) && Math.random() < 0.35;
  const total = Math.round((baseDamage + momentumBonus) * levelScale * (isCrit ? 1.5 : 1));
  return { total, isCrit, isHeavy };
}

function checkHammerCollisions() {
  if (hammer.swingTimer <= 0 || Math.abs(hammer.angularVelocity) < 2.2) return;

  const isHeavy = hammer.attackType === "heavy";
  const hitRadius = isHeavy ? 44 : 34;

  for (const enemy of enemies) {
    if (!enemy.alive || hammer.hitIds.has(enemy.id)) continue;
    const rx = enemy.x - enemy.width / 2;
    const ry = enemy.y - enemy.height;
    if (circleIntersectsRect(hammer.headX, hammer.headY, hitRadius, rx, ry, enemy.width, enemy.height)) {
      hammer.hitIds.add(enemy.id);
      const { total, isCrit } = calculateDamage();
      const dmg = enemy.vulnerableTimer > 0 ? total * 2 : total;
      enemy.hp -= dmg;
      enemy.hitFlash = 0.16;

      // Apply impact force / knockback
      const impactForce = isHeavy ? 380 : 220;
      enemy.vx = player.facing * (enemy.variant === "boss" ? impactForce * 0.45 : impactForce);
      enemy.vy = enemy.variant === "boss" ? -100 : isHeavy ? -240 : -130;

      spawnSparks(enemy.x, enemy.y - enemy.height * 0.5, isHeavy ? 18 : 10);
      spawnDamageNumber(enemy.x, enemy.y - enemy.height - 10, dmg, isCrit || enemy.vulnerableTimer > 0, isHeavy);
      screenShake = Math.max(screenShake, isHeavy ? 11 : 6);
      playTone(isHeavy ? 120 : 200, 0.12, "square", 0.1);

      if (enemy.hp <= 0 && !enemy.dying) {
        enemy.dying = true;
        enemy.dyingTimer = 0.42;
        score += (enemy.variant === "boss" ? 1500 : 100 * selectedLevel.id);
        spawnDust(enemy.x, enemy.y - 10, 14);
        spawnSparks(enemy.x, enemy.y - enemy.height * 0.5, 16);
      }
    }
  }

  for (const obs of obstacles) {
    if (!obs.alive || hammer.hitIds.has(obs.id)) continue;
    const rx = obs.x - obs.width / 2;
    const ry = obs.y - obs.height;
    if (circleIntersectsRect(hammer.headX, hammer.headY, hitRadius, rx, ry, obs.width, obs.height)) {
      hammer.hitIds.add(obs.id);
      const { total, isCrit } = calculateDamage();
      obs.hp -= total;
      obs.hitFlash = 0.14;

      spawnSparks(obs.x, obs.y - obs.height * 0.5, 10);
      spawnDamageNumber(obs.x, obs.y - obs.height - 8, total, isCrit, isHeavy);
      screenShake = Math.max(screenShake, isHeavy ? 8 : 4);
      playTone(150, 0.1, "triangle", 0.08);

      if (obs.hp <= 0) {
        obs.alive = false;
        objectives.smashedTarget = true;
        score += (obs.type === "crystal" ? 65 : 40) * selectedLevel.id;
        if (obs.type === "wall") {
      ctx.fillStyle = obs.hitFlash > 0 ? "#fef08a" : "#3f3b48";
      ctx.fillRect(x, y, obs.width, obs.height);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, obs.width, obs.height);
      // Cracked fortress bricks
      ctx.strokeStyle = "#1e1b24";
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 22);
      ctx.lineTo(x + obs.width - 10, y + 48);
      ctx.lineTo(x + 14, y + 78);
      ctx.stroke();
    } else if (obs.type === "crystal") {
          hammer.energy = Math.min(hammer.maxEnergy, hammer.energy + 25);
          spawnDamageNumber(obs.x, obs.y - 45, "+25 ENERGY", false, false);
        }
        spawnDust(obs.x, obs.y - 12, 12);
      }
    }
  }

  // Check hammer hits against environment switches
  for (const sw of switches) {
    if (sw.active || hammer.hitIds.has(sw.id)) continue;
    const rx = sw.x - sw.width / 2;
    const ry = sw.y - sw.height;
    if (circleIntersectsRect(hammer.headX, hammer.headY, hitRadius + 6, rx, ry, sw.width, sw.height)) {
      sw.active = true;
      hammer.hitIds.add(sw.id);
      if (sw.kind === "cool") {
        hammer.energy = Math.min(hammer.maxEnergy, hammer.energy + 50);
        spawnDamageNumber(sw.x, sw.y - 36, "COOLED +50%", false, false);
      } else {
        spawnDamageNumber(sw.x, sw.y - 36, "UNLOCKED!", true, false);
      }
      spawnSparks(sw.x, sw.y - 14, 16);
      screenShake = 6;
      playTone(680, 0.22, "triangle", 0.12);
    }
  }
}

function updateCombatEntities(dt) {
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (!levelCleared && !gameOver) {
    levelTimer = Math.max(0, levelTimer - dt);
    if (levelTimer <= 0) {
      gameOver = true;
    }
  }

  // Update moving & collapsing platforms
  for (const plat of platforms) {
    if (plat.collapsible) {
      if (plat.triggered && !plat.fallen) {
        plat.collapseTimer -= dt;
        if (plat.collapseTimer <= 0) {
          plat.fallen = true;
          plat.respawnTimer = 3.2;
          spawnDust(plat.x + plat.width / 2, plat.y, 10);
        }
      } else if (plat.fallen) {
        plat.respawnTimer -= dt;
        if (plat.respawnTimer <= 0) {
          plat.fallen = false;
          plat.triggered = false;
        }
      }
    }
    if (plat.vx) {
      const prevX = plat.x;
      plat.x += plat.vx * dt;
      if (plat.x <= plat.minX) {
        plat.x = plat.minX;
        plat.vx = Math.abs(plat.vx);
      } else if (plat.x >= plat.maxX) {
        plat.x = plat.maxX;
        plat.vx = -Math.abs(plat.vx);
      }
      plat.deltaX = plat.x - prevX;
    } else {
      plat.deltaX = 0;
    }
  }

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    if (enemy.dying) {
      enemy.dyingTimer -= dt;
      enemy.vy -= 40 * dt;
      if (enemy.dyingTimer <= 0) enemy.alive = false;
      continue;
    }
    if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);

    // Knockback friction & gravity
    enemy.vx *= Math.pow(0.08, dt);
    enemy.vy += 1200 * dt;
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;

    if (enemy.y >= GROUND_Y) {
      enemy.y = GROUND_Y;
      enemy.vy = 0;
    }

    // Boss AI: attack patterns + vulnerable moments
    if (enemy.variant === "boss") {
      if (enemy.vulnerableTimer > 0) {
        enemy.vulnerableTimer = Math.max(0, enemy.vulnerableTimer - dt);
        enemy.speed = 18;
      } else {
        enemy.speed = 78;
        enemy.patternTimer -= dt;
        if (enemy.patternTimer <= 0) {
          enemy.patternTimer = 3.2;
          enemy.vy = -440;
          enemy.vx = (player.x < enemy.x ? -1 : 1) * 210;
          enemy.vulnerableTimer = 1.4;
          screenShake = 6;
          spawnDust(enemy.x, GROUND_Y, 12);
        }
      }
    }

    // Simple patrol when not knocked back
    if (Math.abs(enemy.vx) < 25) {
      enemy.x += enemy.dir * enemy.speed * dt;
      if (enemy.x < 55) {
        enemy.x = 55;
        enemy.dir = 1;
      } else if (enemy.x > GAME_WIDTH - 55) {
        enemy.x = GAME_WIDTH - 55;
        enemy.dir = -1;
      }
    } else {
      enemy.x = Math.max(40, Math.min(GAME_WIDTH - 40, enemy.x));
    }

    // Enemy contact / attack collision with player (scaled by level)
    if (player.invulnTimer <= 0 && Math.abs(enemy.x - player.x) < (enemy.width * 0.5 + 18) && Math.abs(enemy.y - player.y) < 52) {
      const dmg = Math.round(6 + selectedLevel.id * 1.4 + (enemy.variant === "boss" ? 8 : 0));
      player.hp = Math.max(0, player.hp - dmg);
      player.invulnTimer = 0.85;
      player.vx = (player.x < enemy.x ? -1 : 1) * 240;
      player.vy = -180;
      screenShake = 7;
      spawnDamageNumber(player.x, player.y - 110, `-${dmg}`, false, true);
      playTone(130, 0.14, "sawtooth", 0.09);
      if (player.hp <= 0) {
        gameOver = true;
      }
    }
  }

  for (const obs of obstacles) {
    if (obs.hitFlash > 0) obs.hitFlash = Math.max(0, obs.hitFlash - dt);
  }

  // Timed falling rocks (Level 4) / ice blocks (Level 6) / boss magma (Level 10)
  if (selectedLevel.id === 4 || selectedLevel.id === 6 || selectedLevel.id === 10) {
    rockSpawnTimer -= dt;
    if (rockSpawnTimer <= 0) {
      rockSpawnTimer = selectedLevel.id === 6 ? 2.2 + Math.random() * 1.2 : 2.1 + Math.random() * 1.1;
      fallingRocks.push({
        x: 160 + Math.random() * 480,
        y: -28,
        vy: 140,
        radius: 16 + Math.random() * 6,
        isIce: selectedLevel.id === 6,
      });
    }
    for (let i = fallingRocks.length - 1; i >= 0; i--) {
      const r = fallingRocks[i];
      r.vy += 420 * dt;
      r.y += r.vy * dt;
      const distPlayer = Math.hypot(r.x - player.x, r.y - (player.y - 44));
      if (distPlayer < r.radius + 24) {
        screenShake = 8;
        spawnDust(r.x, r.y, 10);
        player.vx = (player.x < r.x ? -1 : 1) * 260;
        player.vy = -180;
        playTone(120, 0.16, "sawtooth", 0.1);
        fallingRocks.splice(i, 1);
      } else if (r.y >= GROUND_Y - r.radius * 0.4) {
        spawnDust(r.x, GROUND_Y, 8);
        fallingRocks.splice(i, 1);
      }
    }
  }

  for (let i = damageNumbers.length - 1; i >= 0; i--) {
    const d = damageNumbers[i];
    d.y += d.vy * dt;
    d.vy += 180 * dt;
    d.life -= dt;
    if (d.life <= 0) damageNumbers.splice(i, 1);
  }

  // Update objective, enemy waves & Exit Gate state
  const aliveCount = enemies.filter((e) => e.alive).length;
  if (aliveCount === 0 && currentWave < maxWaves) {
    currentWave += 1;
    spawnDamageNumber(GAME_WIDTH / 2, 180, `WAVE ${currentWave}!`, true, true);
    for (let i = 0; i < 3; i++) {
      enemies.push({
        id: nextEntityId++,
        x: 360 + i * 120,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        width: 44,
        height: 66,
        hp: 95,
        maxHp: 95,
        speed: 74 + i * 4,
        dir: -1,
        hitFlash: 0,
        alive: true,
        variant: "shadow",
      });
    }
  }
  const finalAlive = enemies.filter((e) => e.alive).length;
  const allSwitchesActive = switches.every((s) => s.active);
  objectives.defeatedAll = finalAlive === 0 && currentWave >= maxWaves;
  exitGate.open = objectives.defeatedAll && allSwitchesActive && (selectedLevel.id !== 1 || objectives.smashedTarget);

  if (exitGate.open && !levelCleared) {
    const nearGate = Math.abs(player.x - exitGate.x) < 42 && Math.abs(player.y - exitGate.y) < 48;
    if (nearGate) {
      levelCleared = true;
      if (!levelBonusAwarded) {
        levelBonusAwarded = true;
        const timeBonus = Math.round(levelTimer * 10);
        score += timeBonus + selectedLevel.id * 150;
        if (selectedLevel.id >= unlockedLevel && selectedLevel.id < 10) {
          unlockedLevel = selectedLevel.id + 1;
        }
        if (score > highScore) highScore = score;
        saveProgress();
        updateLevelLockUI();
      }
      playTone(720, 0.28, "triangle", 0.12);
    }
  }
}

function advanceToNextLevel() {
  const nextId = selectedLevel.id < 10 ? selectedLevel.id + 1 : 1;
  selectedLevel = { id: nextId, name: LEVEL_THEMES[nextId].name };
  selectedLevelLabel.textContent = `${selectedLevel.id}. ${selectedLevel.name}`;
  hudLevelName.textContent = `Level ${selectedLevel.id}: ${selectedLevel.name}`;
  levelCards.forEach((c) => c.classList.toggle("active", Number(c.dataset.level) === nextId));
  resetPlayer();
}

function updateHammer(dt) {
  if (hammer.normalCooldown > 0) hammer.normalCooldown = Math.max(0, hammer.normalCooldown - dt);
  if (hammer.heavyCooldown > 0) hammer.heavyCooldown = Math.max(0, hammer.heavyCooldown - dt);
  if (hammer.energy < hammer.maxEnergy) {
    const regenRate = selectedLevel.id === 5 ? 11 : hammer.energyRegen;
    hammer.energy = Math.min(hammer.maxEnergy, hammer.energy + regenRate * dt);
  }

  // Linear acceleration of the warrior creates inertial lag on the hammer
  const playerAccelX = dt > 0 ? (player.vx - hammer.prevPlayerVx) / dt : 0;
  hammer.prevPlayerVx = player.vx;

  const inertiaTorque = -playerAccelX * player.facing * 0.0085;
  const airTiltTorque = !player.onGround ? Math.max(-1, Math.min(1, player.vy / 650)) * 5.2 : 0;
  const runBobTorque =
    player.state === "run" ? Math.sin(player.animTime * 11) * 4.5 : Math.sin(elapsedTime * 1.8) * 0.9;

  // Gravity pulls heavy hammer downward toward vertical/forward arc
  const gravityTorque = Math.sin(hammer.angle + 0.15) * 9.5;

  // Spring gently returns hammer toward rest angle when not actively swinging
  let targetRest = hammer.restAngle;
  if (player.state === "run") targetRest = -0.22;
  else if (player.state === "jump") targetRest = -0.55;
  else if (player.state === "fall") targetRest = 0.08;

  const springTorque =
    hammer.swingTimer <= 0 ? (targetRest - hammer.angle) * hammer.springStiffness : 0;

  // Active swing torque curve (brief wind-up, heavy accelerate, follow-through)
  let activeTorque = 0;
  if (hammer.swingTimer > 0) {
    hammer.swingTimer = Math.max(0, hammer.swingTimer - dt);
    const progress = 1 - hammer.swingTimer / hammer.swingDuration;
    if (progress > 0.18) {
      activeTorque = hammer.swingTorque * Math.sin(progress * Math.PI);
    }
  }

  // Angular dynamics: alpha = sum(torque) / I
  const dampingTorque = -hammer.angularVelocity * hammer.damping;
  const totalTorque =
    activeTorque + springTorque + gravityTorque + inertiaTorque + airTiltTorque + runBobTorque + dampingTorque;

  hammer.angularAcceleration = totalTorque / hammer.inertia;
  hammer.angularVelocity += hammer.angularAcceleration * dt;
  hammer.angle += hammer.angularVelocity * dt;

  // Clamp angle with meaty impact rebound on the smash bottom
  const minAngle = -1.65;
  const maxAngle = 1.68;
  if (hammer.angle < minAngle) {
    hammer.angle = minAngle;
    hammer.angularVelocity *= -0.25;
  } else if (hammer.angle > maxAngle) {
    hammer.angle = maxAngle;
    if (hammer.angularVelocity > 3.5 && !hammer.hasHitGround) {
      hammer.hasHitGround = true;
      screenShake = 9;
      const headX = player.x + player.facing * 86;
      const headY = Math.min(GROUND_Y, player.y - 6);
      spawnSparks(headX, headY, 14);
      spawnDust(headX, headY, 8);
    }
    hammer.angularVelocity *= -0.32;
  }

  // Compute world-space hammer head position for motion trail
  const scale = 0.78;
  const shoulderX = player.x + player.facing * (32 * scale);
  const shoulderY = player.y - 124 * scale;
  const headRadius = 116 * scale;
  const headWorldX = shoulderX + Math.sin(hammer.angle) * headRadius * player.facing;
  const headWorldY = shoulderY - Math.cos(hammer.angle) * headRadius;
  hammer.headX = headWorldX;
  hammer.headY = headWorldY;

  checkHammerCollisions();

  if (Math.abs(hammer.angularVelocity) > 2.2) {
    hammer.trail.push({ x: headWorldX, y: headWorldY, alpha: 0.75 });
    if (hammer.trail.length > 14) hammer.trail.shift();
  }

  for (let i = hammer.trail.length - 1; i >= 0; i--) {
    hammer.trail[i].alpha -= dt * 3.8;
    if (hammer.trail[i].alpha <= 0) hammer.trail.splice(i, 1);
  }

  for (let i = hammer.sparks.length - 1; i >= 0; i--) {
    const s = hammer.sparks[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 420 * dt;
    s.life -= dt;
    if (s.life <= 0) hammer.sparks.splice(i, 1);
  }
}

// Update Loop
function update(deltaTime) {
  elapsedTime += deltaTime;

  if (slamTimer > 0) {
    slamTimer = Math.max(0, slamTimer - deltaTime);
  }
  if (screenShake > 0) {
    screenShake = Math.max(0, screenShake - deltaTime * 22);
  }
  if (fadeAlpha > 0) {
    fadeAlpha = Math.max(0, fadeAlpha - deltaTime * 2.2);
  }
  if (soundEnabled && gameState === "playing") {
    musicTimer -= deltaTime;
    if (musicTimer <= 0) {
      musicTimer = 0.65;
      const notes = [110, 130.81, 146.83, 164.81, 146.83, 130.81];
      const n = notes[Math.floor(elapsedTime / 0.65) % notes.length];
      playTone(n, 0.45, "sine", 0.025);
    }
  }

  if (gameState === "playing") {
    updatePlayer(deltaTime);
  }

  for (const e of embers) {
    e.y -= e.speedY * deltaTime;
    e.x += Math.sin(elapsedTime * 1.4 + e.phase) * 14 * deltaTime + e.drift * deltaTime * 0.2;
    if (e.y < -10) {
      e.y = GAME_HEIGHT + 10;
      e.x = Math.random() * GAME_WIDTH;
    }
    if (e.x < -10) e.x = GAME_WIDTH + 10;
    if (e.x > GAME_WIDTH + 10) e.x = -10;
  }

  for (let i = dustParticles.length - 1; i >= 0; i--) {
    const p = dustParticles[i];
    p.x += p.vx * deltaTime;
    p.y += p.vy * deltaTime;
    p.vy += 120 * deltaTime;
    p.life -= deltaTime;
    if (p.life <= 0) dustParticles.splice(i, 1);
  }
}

// Drawing Functions
function drawSkyAndMountains() {
  const theme = LEVEL_THEMES[selectedLevel.id] || LEVEL_THEMES[1];
  const sky = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  sky.addColorStop(0, theme.sky[0]);
  sky.addColorStop(0.45, theme.sky[1]);
  sky.addColorStop(0.75, theme.sky[2]);
  sky.addColorStop(1, theme.sky[3]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Twinkling stars in upper sky
  for (const s of stars) {
    const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(elapsedTime * 2.2 + s.phase));
    ctx.fillStyle = `rgba(255, 250, 235, ${a})`;
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }

  // Glowing fantasy moon
  const moonX = 560;
  const moonY = 135;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 130);
  moonGlow.addColorStop(0, "rgba(255, 232, 166, 0.85)");
  moonGlow.addColorStop(0.35, "rgba(245, 193, 86, 0.22)");
  moonGlow.addColorStop(1, "rgba(245, 193, 86, 0)");
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 130, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.moon;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 38, 0, Math.PI * 2);
  ctx.fill();

  // Distant mountain range
  ctx.fillStyle = "rgba(18, 17, 30, 0.72)";
  ctx.beginPath();
  ctx.moveTo(0, 440);
  ctx.lineTo(130, 310);
  ctx.lineTo(250, 390);
  ctx.lineTo(390, 260);
  ctx.lineTo(510, 360);
  ctx.lineTo(650, 275);
  ctx.lineTo(800, 370);
  ctx.lineTo(800, 600);
  ctx.lineTo(0, 600);
  ctx.closePath();
  ctx.fill();

  // Distant citadel towers silhouette
  ctx.fillStyle = "rgba(15, 16, 26, 0.9)";
  ctx.fillRect(610, 290, 42, 150);
  ctx.fillRect(660, 250, 36, 190);
  ctx.fillRect(705, 310, 50, 130);
  ctx.beginPath();
  ctx.moveTo(656, 250);
  ctx.lineTo(678, 198);
  ctx.lineTo(700, 250);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(606, 290);
  ctx.lineTo(631, 252);
  ctx.lineTo(656, 290);
  ctx.closePath();
  ctx.fill();

  // Castle ground platform
  const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, GAME_HEIGHT);
  floorGrad.addColorStop(0, theme.floor[0]);
  floorGrad.addColorStop(0.25, theme.floor[1]);
  floorGrad.addColorStop(1, theme.floor[2]);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, GROUND_Y, GAME_WIDTH, GAME_HEIGHT - GROUND_Y);

  // Stone block highlights on floor
  ctx.fillStyle = "rgba(245, 193, 86, 0.3)";
  ctx.fillRect(0, GROUND_Y, GAME_WIDTH, 3);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 2;
  for (let x = 0; x < GAME_WIDTH; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y);
    ctx.lineTo(x, GROUND_Y + 42);
    ctx.stroke();
  }
}

function drawTorch(x, y) {
  ctx.fillStyle = "#2b2533";
  ctx.fillRect(x - 6, y, 12, 95);
  ctx.fillStyle = "#7a541a";
  ctx.fillRect(x - 10, y - 4, 20, 8);

  const flicker = Math.sin(elapsedTime * 11 + x) * 4 + Math.cos(elapsedTime * 7) * 2;
  const glow = ctx.createRadialGradient(x, y - 14, 4, x, y - 14, 68 + flicker);
  glow.addColorStop(0, "rgba(255, 214, 102, 0.55)");
  glow.addColorStop(0.45, "rgba(249, 115, 22, 0.18)");
  glow.addColorStop(1, "rgba(249, 115, 22, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 14, 68 + flicker, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fb923c";
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 4);
  ctx.quadraticCurveTo(x - 6, y - 28 - flicker * 0.5, x, y - 34 - flicker);
  ctx.quadraticCurveTo(x + 8, y - 26 - flicker * 0.4, x + 10, y - 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#fef08a";
  ctx.beginPath();
  ctx.moveTo(x - 5, y - 4);
  ctx.quadraticCurveTo(x, y - 20 - flicker * 0.5, x + 5, y - 4);
  ctx.closePath();
  ctx.fill();
}

function drawWarrior(baseX, baseY, options = {}) {
  const {
    facing = 1,
    animState = "idle",
    squashX = 1,
    squashY = 1,
    attackProgress = 0,
    scale = 1,
  } = options;

  const isRunning = animState === "run";
  const isJumping = animState === "jump";
  const isFalling = animState === "fall";
  const isAttacking = animState === "attack";

  const breathe = isRunning
    ? Math.abs(Math.sin(elapsedTime * 11)) * -6
    : Math.sin(elapsedTime * 2.4) * 3.5;

  const lean = isRunning ? 0.1 : isJumping ? -0.06 : isFalling ? 0.08 : 0;
  const legSwing = isRunning
    ? Math.sin(elapsedTime * 11) * 18
    : isJumping
      ? -12
      : isFalling
        ? 10
        : 0;

  const capeWave = isRunning
    ? 22 + Math.sin(elapsedTime * 12) * 10
    : isJumping
      ? 16
      : Math.sin(elapsedTime * 4.2) * 10;

  let swingAngle = Math.sin(elapsedTime * 1.8) * 0.08;
  if (options.hammerAngle !== undefined) {
    swingAngle = options.hammerAngle;
  } else {
    if (isRunning) {
      swingAngle = Math.sin(elapsedTime * 11) * 0.22 - 0.1;
    } else if (isJumping) {
      swingAngle = -0.32;
    } else if (isFalling) {
      swingAngle = 0.18;
    }
    if (isAttacking || slamTimer > 0) {
      const p = isAttacking ? attackProgress : 1 - slamTimer / 0.55;
      swingAngle = Math.sin(p * Math.PI) * 1.6 - 0.25;
    }
  }

  ctx.save();
  ctx.translate(baseX, baseY);

  // Ground shadow shrinks smoothly when airborne
  const heightAboveGround = Math.max(0, GROUND_Y - baseY);
  const shadowScale = Math.max(0.35, 1 - heightAboveGround / 280);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.5 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(0, heightAboveGround + 4, 62 * scale * shadowScale, 13 * scale * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(facing * scale * squashX, scale * squashY);
  ctx.rotate(lean);

  // Flowing crimson cape
  ctx.fillStyle = "#991b1b";
  ctx.beginPath();
  ctx.moveTo(-22, -138 + breathe);
  ctx.quadraticCurveTo(-78 - capeWave * 0.6, -78, -68 - capeWave, -12);
  ctx.lineTo(-10 - capeWave * 0.4, -22);
  ctx.quadraticCurveTo(-18, -76, 12, -132 + breathe);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Back leg
  ctx.save();
  ctx.translate(-16, -54);
  ctx.rotate((-legSwing * Math.PI) / 180);
  ctx.fillStyle = "#334155";
  ctx.fillRect(-9, 0, 18, 52);
  ctx.fillStyle = "#475569";
  ctx.fillRect(-11, 26, 22, 26);
  ctx.fillStyle = "#f5c156";
  ctx.fillRect(-11, 22, 22, 5);
  ctx.restore();

  // Front leg
  ctx.save();
  ctx.translate(16, -54);
  ctx.rotate((legSwing * Math.PI) / 180);
  ctx.fillStyle = "#334155";
  ctx.fillRect(-9, 0, 18, 52);
  ctx.fillStyle = "#475569";
  ctx.fillRect(-11, 26, 22, 26);
  ctx.fillStyle = "#f5c156";
  ctx.fillRect(-11, 22, 22, 5);
  ctx.restore();

  // Torso / Chestplate
  ctx.save();
  ctx.translate(0, breathe);

  ctx.fillStyle = "#475569";
  ctx.beginPath();
  ctx.moveTo(-30, -142);
  ctx.lineTo(30, -142);
  ctx.lineTo(24, -64);
  ctx.lineTo(-24, -64);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#f5c156";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#f5c156";
  ctx.beginPath();
  ctx.moveTo(0, -124);
  ctx.lineTo(14, -104);
  ctx.lineTo(0, -82);
  ctx.lineTo(-14, -104);
  ctx.closePath();
  ctx.fill();

  // Belt
  ctx.fillStyle = "#5c3b14";
  ctx.fillRect(-26, -70, 52, 12);
  ctx.fillStyle = "#f5c156";
  ctx.fillRect(-8, -72, 16, 16);

  // Pauldrons
  ctx.fillStyle = "#64748b";
  ctx.beginPath();
  ctx.arc(-34, -134, 18, Math.PI, Math.PI * 2);
  ctx.arc(34, -134, 18, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f5c156";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Helmet & Plume
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(0, -196);
  ctx.quadraticCurveTo(-26 - capeWave * 0.4, -214, -36 - capeWave * 0.6, -184);
  ctx.quadraticCurveTo(-18, -188, 0, -178);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#64748b";
  ctx.beginPath();
  ctx.arc(0, -166, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Visor & glowing eyes
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(-14, -172, 28, 12);
  ctx.fillStyle = "#fde047";
  ctx.shadowColor = "#f5c156";
  ctx.shadowBlur = 10;
  ctx.fillRect(-9, -168, 6, 4);
  ctx.fillRect(3, -168, 6, 4);
  ctx.shadowBlur = 0;

  // Horns
  ctx.fillStyle = "#e2dcc8";
  ctx.beginPath();
  ctx.moveTo(-19, -174);
  ctx.quadraticCurveTo(-36, -192, -30, -206);
  ctx.quadraticCurveTo(-22, -188, -14, -182);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(19, -174);
  ctx.quadraticCurveTo(36, -192, 30, -206);
  ctx.quadraticCurveTo(22, -188, 14, -182);
  ctx.closePath();
  ctx.fill();

  // Articulated Right Arm + Mighty War Hammer
  ctx.save();
  ctx.translate(32, -124);
  ctx.rotate(swingAngle);

  ctx.fillStyle = "#475569";
  ctx.fillRect(-6, 0, 14, 48);
  ctx.fillStyle = "#f5c156";
  ctx.fillRect(-8, 38, 18, 12);

  // Hammer handle (oversized for heroic weight)
  ctx.fillStyle = "#6b4226";
  ctx.fillRect(-6, -108, 12, 168);
  ctx.fillStyle = "#f5c156";
  ctx.fillRect(-7, 52, 14, 10);

  // Hammer head
  ctx.save();
  ctx.translate(0, -116);

  const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, isAttacking ? 74 : 56);
  aura.addColorStop(0, isAttacking ? "rgba(255, 232, 150, 0.72)" : "rgba(255, 224, 130, 0.38)");
  aura.addColorStop(1, "rgba(245, 193, 86, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, isAttacking ? 74 : 56, 0, Math.PI * 2);
  ctx.fill();

  const headGrad = ctx.createLinearGradient(-44, -22, 44, 22);
  headGrad.addColorStop(0, "#64748b");
  headGrad.addColorStop(0.5, "#cbd5e1");
  headGrad.addColorStop(1, "#475569");
  ctx.fillStyle = headGrad;
  ctx.fillRect(-42, -24, 84, 48);
  ctx.strokeStyle = "#f5c156";
  ctx.lineWidth = 3;
  ctx.strokeRect(-42, -24, 84, 48);

  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(-48, -28, 10, 56);
  ctx.fillRect(38, -28, 10, 56);

  ctx.fillStyle = "#ffe299";
  ctx.shadowColor = "#fbbf24";
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(10, 0);
  ctx.lineTo(0, 12);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

function drawHammerTrail() {
  if (hammer.trail.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 1; i < hammer.trail.length; i++) {
    const prev = hammer.trail[i - 1];
    const curr = hammer.trail[i];
    ctx.strokeStyle = `rgba(255, 214, 102, ${Math.max(0, curr.alpha * 0.55)})`;
    ctx.lineWidth = 4 + (i / hammer.trail.length) * 18;
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSparks() {
  for (const s of hammer.sparks) {
    const alpha = Math.max(0, s.life / s.maxLife);
    ctx.fillStyle = `rgba(255, 232, 130, ${alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDust() {
  for (const p of dustParticles) {
    const alpha = Math.max(0, p.life / p.maxLife) * 0.65;
    ctx.fillStyle = `rgba(226, 214, 192, ${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEmbers() {
  for (const e of embers) {
    ctx.fillStyle = `rgba(255, 196, 86, ${e.alpha * (0.6 + 0.4 * Math.sin(elapsedTime * 5 + e.phase))})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLavaZones() {
  for (const lava of lavaZones) {
    ctx.save();
    if (lava.kind === "pit") {
      const grad = ctx.createLinearGradient(0, GROUND_Y, 0, GAME_HEIGHT);
      grad.addColorStop(0, "#090e1c");
      grad.addColorStop(0.55, "#04070f");
      grad.addColorStop(1, "#000000");
      ctx.fillStyle = grad;
      ctx.fillRect(lava.x, GROUND_Y - 2, lava.width, GAME_HEIGHT - GROUND_Y + 2);
      ctx.strokeStyle = "rgba(34, 211, 238, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lava.x, GROUND_Y);
      ctx.lineTo(lava.x + lava.width, GROUND_Y);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    const grad = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 42);
    grad.addColorStop(0, "#fde047");
    grad.addColorStop(0.28, "#f97316");
    grad.addColorStop(1, "#991b1b");
    ctx.fillStyle = grad;
    ctx.fillRect(lava.x, GROUND_Y - 2, lava.width, GAME_HEIGHT - GROUND_Y + 2);

    // Bubbling magma glow
    const pulse = 0.55 + 0.35 * Math.sin(elapsedTime * 6);
    ctx.fillStyle = `rgba(255, 224, 102, ${pulse})`;
    for (let x = lava.x + 18; x < lava.x + lava.width - 14; x += 38) {
      const bob = Math.sin(elapsedTime * 5 + x * 0.1) * 3;
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y + bob, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSwitches() {
  for (const sw of switches) {
    ctx.save();
    ctx.fillStyle = "#334155";
    ctx.fillRect(sw.x - 16, sw.y - 8, 32, 8);
    ctx.fillStyle = sw.active ? "#22c55e" : "#f59e0b";
    ctx.shadowColor = sw.active ? "#4ade80" : "#fbbf24";
    ctx.shadowBlur = sw.active ? 14 : 8;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y - 18, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.textAlign = "center";
    ctx.font = "700 10px 'Segoe UI', sans-serif";
    ctx.fillStyle = sw.active ? "#86efac" : "#fde68a";
    ctx.fillText(sw.active ? "ACTIVE" : "HIT SWITCH", sw.x, sw.y - 34);
    ctx.restore();
  }
}

function drawPlatforms() {
  for (const plat of platforms) {
    if (plat.fallen) continue;
    ctx.save();
    const shakeX = plat.triggered ? (Math.random() - 0.5) * 5 : 0;
    ctx.fillStyle = plat.collapsible ? "#4a3f46" : "#4b382a";
    ctx.fillRect(plat.x + shakeX, plat.y, plat.width, plat.height);
    ctx.strokeStyle = plat.triggered ? "#f87171" : "#d9a952";
    ctx.lineWidth = 2;
    ctx.strokeRect(plat.x + shakeX, plat.y, plat.width, plat.height);
    ctx.fillStyle = "#2b211a";
    ctx.fillRect(plat.x + shakeX + 12, plat.y + plat.height, 10, 14);
    ctx.fillRect(plat.x + shakeX + plat.width - 22, plat.y + plat.height, 10, 14);
    ctx.restore();
  }
}

function drawFallingRocks() {
  for (const r of fallingRocks) {
    ctx.save();
    // Warning shadow on ground
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(r.x, GROUND_Y + 2, r.radius, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Falling rock boulder or ice block
    if (r.isIce) {
      ctx.fillStyle = "rgba(186, 230, 253, 0.9)";
      ctx.fillRect(r.x - r.radius, r.y - r.radius, r.radius * 2, r.radius * 2);
      ctx.strokeStyle = "#f0f9ff";
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x - r.radius, r.y - r.radius, r.radius * 2, r.radius * 2);
    } else {
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawExitGate() {
  const gx = exitGate.x - exitGate.width / 2;
  const gy = exitGate.y - exitGate.height;
  ctx.save();

  // Outer stone arch
  ctx.fillStyle = "#2f2a38";
  ctx.fillRect(gx - 8, gy - 8, exitGate.width + 16, exitGate.height + 8);
  ctx.strokeStyle = exitGate.open ? "#fbbf24" : "#64748b";
  ctx.lineWidth = 3;
  ctx.strokeRect(gx - 8, gy - 8, exitGate.width + 16, exitGate.height + 8);

  if (exitGate.open) {
    // Glowing golden portal
    const pulse = 0.65 + 0.35 * Math.sin(elapsedTime * 5);
    const portal = ctx.createRadialGradient(exitGate.x, gy + exitGate.height / 2, 6, exitGate.x, gy + exitGate.height / 2, 46);
    portal.addColorStop(0, `rgba(255, 240, 175, ${pulse})`);
    portal.addColorStop(0.6, "rgba(245, 193, 86, 0.45)");
    portal.addColorStop(1, "rgba(245, 193, 86, 0.05)");
    ctx.fillStyle = portal;
    ctx.fillRect(gx, gy, exitGate.width, exitGate.height);

    ctx.textAlign = "center";
    ctx.font = "700 11px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#ffe299";
    ctx.fillText("EXIT OPEN", exitGate.x, gy - 16);
  } else {
    // Locked iron bars
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(gx, gy, exitGate.width, exitGate.height);
    ctx.fillStyle = "#475569";
    for (let i = 10; i < exitGate.width; i += 12) {
      ctx.fillRect(gx + i, gy, 4, exitGate.height);
    }
    ctx.textAlign = "center";
    ctx.font = "700 10px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("LOCKED", exitGate.x, gy - 16);
  }

  ctx.restore();
}

function drawObjectivesCard() {
  if (selectedLevel.id === 1) {
    const items = [
      { done: objectives.movedLeft && objectives.movedRight, text: "Move Left & Right [A / D]" },
      { done: objectives.jumped, text: "Jump [W / Space]" },
      { done: objectives.smashedTarget, text: "Smash a Crate/Barrier [J / K]" },
      { done: objectives.defeatedAll, text: "Defeat Training Foes" },
      { done: levelCleared, text: "Enter the Exit Gate" },
    ];

    ctx.save();
    ctx.fillStyle = "rgba(12, 14, 22, 0.78)";
    ctx.strokeStyle = "rgba(245, 193, 86, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(16, 78, 228, 108);
    ctx.strokeRect(16, 78, 228, 108);

    ctx.font = "700 11px Georgia, serif";
    ctx.fillStyle = "#ffe299";
    ctx.fillText("TRAINING OBJECTIVES", 28, 96);

    ctx.font = "600 11px 'Segoe UI', sans-serif";
    items.forEach((item, idx) => {
      const y = 115 + idx * 15;
      ctx.fillStyle = item.done ? "#86efac" : "#e2e8f0";
      ctx.fillText(`${item.done ? "✓" : "○"} ${item.text}`, 28, y);
    });
    ctx.restore();
  } else if (selectedLevel.id === 2) {
    const switchDone = switches.every((s) => s.active);
    const items = [
      { done: switchDone, text: "Hit the Forge Switch" },
      { done: objectives.defeatedAll, text: "Defeat Enemy Warriors" },
      { done: levelCleared, text: "Enter the Exit Gate" },
    ];

    ctx.save();
    ctx.fillStyle = "rgba(18, 10, 14, 0.82)";
    ctx.strokeStyle = "rgba(249, 115, 22, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(16, 78, 220, 78);
    ctx.strokeRect(16, 78, 220, 78);

    ctx.font = "700 11px Georgia, serif";
    ctx.fillStyle = "#fdba74";
    ctx.fillText("FORGE OBJECTIVES", 28, 96);

    ctx.font = "600 11px 'Segoe UI', sans-serif";
    items.forEach((item, idx) => {
      const y = 115 + idx * 16;
      ctx.fillStyle = item.done ? "#86efac" : "#f1f5f9";
      ctx.fillText(`${item.done ? "✓" : "○"} ${item.text}`, 28, y);
    });
    ctx.restore();
  } else if (selectedLevel.id === 3) {
    const switchDone = switches.every((s) => s.active);
    const items = [
      { done: switchDone, text: "Activate Energy Switch" },
      { done: objectives.defeatedAll, text: "Defeat Crystal Guardian" },
      { done: levelCleared, text: "Enter the Exit Gate" },
    ];

    ctx.save();
    ctx.fillStyle = "rgba(8, 16, 30, 0.84)";
    ctx.strokeStyle = "rgba(34, 211, 238, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(16, 78, 228, 78);
    ctx.strokeRect(16, 78, 228, 78);

    ctx.font = "700 11px Georgia, serif";
    ctx.fillStyle = "#a5f3fc";
    ctx.fillText("CAVERN OBJECTIVES", 28, 96);

    ctx.font = "600 11px 'Segoe UI', sans-serif";
    items.forEach((item, idx) => {
      const y = 115 + idx * 16;
      ctx.fillStyle = item.done ? "#86efac" : "#f1f5f9";
      ctx.fillText(`${item.done ? "✓" : "○"} ${item.text}`, 28, y);
    });
    ctx.restore();
  } else if (selectedLevel.id === 4) {
    const items = [
      { done: objectives.smashedTarget, text: "Break Destructible Wall" },
      { done: objectives.defeatedAll, text: "Defeat Armored Guards" },
      { done: levelCleared, text: "Escape the Fortress Gate" },
    ];

    ctx.save();
    ctx.fillStyle = "rgba(14, 15, 22, 0.84)";
    ctx.strokeStyle = "rgba(203, 213, 225, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(16, 78, 228, 78);
    ctx.strokeRect(16, 78, 228, 78);

    ctx.font = "700 11px Georgia, serif";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("FORTRESS OBJECTIVES", 28, 96);

    ctx.font = "600 11px 'Segoe UI', sans-serif";
    items.forEach((item, idx) => {
      const y = 115 + idx * 16;
      ctx.fillStyle = item.done ? "#86efac" : "#f1f5f9";
      ctx.fillText(`${item.done ? "✓" : "○"} ${item.text}`, 28, y);
    });
    ctx.restore();
  }
}

function drawLevelClearedOverlay() {
  if (gameOver) {
    ctx.save();
    ctx.fillStyle = "rgba(18, 6, 10, 0.8)";
    ctx.fillRect(GAME_WIDTH / 2 - 200, GAME_HEIGHT / 2 - 70, 400, 140);
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(GAME_WIDTH / 2 - 200, GAME_HEIGHT / 2 - 70, 400, 140);
    ctx.textAlign = "center";
    ctx.font = "700 30px Georgia, serif";
    ctx.fillStyle = "#fca5a5";
    ctx.fillText("GAME OVER", GAME_WIDTH / 2, GAME_HEIGHT / 2 - 14);
    ctx.font = "600 14px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#f1f5f9";
    ctx.fillText(`Best: ${highScore}  •  Press R to Retry`, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 26);
    ctx.restore();
    return;
  }
  if (!levelCleared) return;
  ctx.save();
  ctx.fillStyle = "rgba(10, 10, 18, 0.72)";
  ctx.fillRect(GAME_WIDTH / 2 - 200, GAME_HEIGHT / 2 - 70, 400, 140);
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(GAME_WIDTH / 2 - 200, GAME_HEIGHT / 2 - 70, 400, 140);

  ctx.textAlign = "center";
  ctx.font = "700 30px Georgia, serif";
  ctx.fillStyle = "#ffe299";
  ctx.fillText(selectedLevel.id === 10 ? "CHAMPION OF THE REALMS!" : "REALM CLEARED!", GAME_WIDTH / 2, GAME_HEIGHT / 2 - 14);

  ctx.font = "600 14px 'Segoe UI', sans-serif";
  ctx.fillStyle = "#e2e8f0";
  ctx.fillText(`Score: ${score}  •  Best: ${highScore}  •  ENTER: Next  •  R: Retry`, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 26);
  ctx.restore();
}

function drawObstacles() {
  for (const obs of obstacles) {
    if (!obs.alive) continue;
    const x = obs.x - obs.width / 2;
    const y = obs.y - obs.height;
    ctx.save();
    if (obs.type === "wall") {
      ctx.fillStyle = obs.hitFlash > 0 ? "#fef08a" : "#3f3b48";
      ctx.fillRect(x, y, obs.width, obs.height);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, obs.width, obs.height);
      // Cracked fortress bricks
      ctx.strokeStyle = "#1e1b24";
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 22);
      ctx.lineTo(x + obs.width - 10, y + 48);
      ctx.lineTo(x + 14, y + 78);
      ctx.stroke();
    } else if (obs.type === "crystal") {
      ctx.fillStyle = obs.hitFlash > 0 ? "#ffffff" : "rgba(34, 211, 238, 0.85)";
      ctx.shadowColor = "#22d3ee";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(obs.x, y);
      ctx.lineTo(x + obs.width, y + obs.height * 0.35);
      ctx.lineTo(x + obs.width - 4, obs.y);
      ctx.lineTo(x + 4, obs.y);
      ctx.lineTo(x, y + obs.height * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#ecfeff";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (obs.type === "metal") {
      ctx.fillStyle = obs.hitFlash > 0 ? "#fef08a" : "#334155";
      ctx.fillRect(x, y, obs.width, obs.height);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, y, obs.width, obs.height);
      ctx.fillStyle = "#64748b";
      ctx.fillRect(x + 4, y + 12, obs.width - 8, 6);
      ctx.fillRect(x + 4, y + obs.height - 18, obs.width - 8, 6);
    } else if (obs.type === "pillar") {
      ctx.fillStyle = obs.hitFlash > 0 ? "#fef08a" : "#475569";
      ctx.fillRect(x, y, obs.width, obs.height);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, obs.width, obs.height);
      ctx.fillStyle = "#334155";
      ctx.fillRect(x - 4, y, obs.width + 8, 10);
      ctx.fillRect(x - 4, obs.y - 10, obs.width + 8, 10);
    } else {
      ctx.fillStyle = obs.hitFlash > 0 ? "#fef08a" : "#78492a";
      ctx.fillRect(x, y, obs.width, obs.height);
      ctx.strokeStyle = "#c28550";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, obs.width, obs.height);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + obs.width, y + obs.height);
      ctx.moveTo(x + obs.width, y);
      ctx.lineTo(x, y + obs.height);
      ctx.stroke();
    }
    // Small HP bar if damaged
    if (obs.hp < obs.maxHp) {
      const ratio = Math.max(0, obs.hp / obs.maxHp);
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(x, y - 9, obs.width, 5);
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(x, y - 9, obs.width * ratio, 5);
    }
    ctx.restore();
  }
}

function drawEnemies() {
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const x = enemy.x - enemy.width / 2;
    const y = enemy.y - enemy.height;
    ctx.save();
    if (enemy.dying) {
      const t = Math.max(0, enemy.dyingTimer / 0.42);
      ctx.globalAlpha = t;
      ctx.translate(enemy.x, enemy.y);
      ctx.scale(1 + (1 - t) * 0.4, t);
      ctx.translate(-enemy.x, -enemy.y);
    }

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(enemy.x, GROUND_Y + 3, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    const isGuardian = enemy.variant === "guardian";
    const isArmored = enemy.variant === "armored";
    const isFire = enemy.variant === "fire";
    const isIce = enemy.variant === "ice";
    const isShadow = enemy.variant === "shadow";
    const isMech = enemy.variant === "mech";
    const isBoss = enemy.variant === "boss";
    ctx.fillStyle = enemy.hitFlash > 0 ? "#fff7ed" : isBoss ? (enemy.vulnerableTimer > 0 ? "#f59e0b" : "#450a0a") : isGuardian ? "#0e7490" : isArmored ? "#334155" : isFire ? "#b91c1c" : isIce ? "#0284c7" : isShadow ? "#1e1b4b" : isMech ? "#78350f" : "#581c87";
    ctx.fillRect(x, y + 14, enemy.width, enemy.height - 14);
    ctx.strokeStyle = isBoss ? "#fde047" : isGuardian ? "#67e8f9" : isArmored ? "#cbd5e1" : isFire ? "#fbbf24" : isIce ? "#e0f2fe" : isShadow ? "#a78bfa" : isMech ? "#fcd34d" : "#c084fc";
    ctx.lineWidth = isBoss || isGuardian || isArmored || isFire || isIce || isShadow || isMech ? 3 : 2;
    ctx.strokeRect(x, y + 14, enemy.width, enemy.height - 14);

    // Head
    ctx.fillStyle = enemy.hitFlash > 0 ? "#ffffff" : isGuardian ? "#155e75" : "#3b0764";
    ctx.beginPath();
    ctx.arc(enemy.x, y + 12, isGuardian ? 20 : 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isGuardian ? "#22d3ee" : "#a855f7";
    ctx.stroke();

    // Glowing eyes
    ctx.fillStyle = isGuardian ? "#67e8f9" : "#ef4444";
    const eyeOffset = enemy.dir * 5;
    ctx.fillRect(enemy.x + eyeOffset - 4, y + 8, 4, 4);
    ctx.fillRect(enemy.x + eyeOffset + 2, y + 8, 4, 4);

    // Health bar
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(x - 4, y - 16, enemy.width + 8, 6);
    ctx.fillStyle = ratio > 0.4 ? "#ef4444" : "#f97316";
    ctx.fillRect(x - 4, y - 16, (enemy.width + 8) * ratio, 6);

    ctx.restore();
  }
}

function drawDamageNumbers() {
  for (const d of damageNumbers) {
    const alpha = Math.max(0, d.life / d.maxLife);
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = `700 ${d.size}px Georgia, serif`;
    ctx.fillStyle = d.color;
    ctx.globalAlpha = alpha;
    ctx.shadowColor = "rgba(0,0,0,0.9)";
    ctx.shadowBlur = 6;
    ctx.fillText(d.text, d.x, d.y);
    ctx.restore();
  }
}

function drawCombatHud() {
  const aliveEnemies = enemies.filter((e) => e.alive).length;
  ctx.save();
  // Bottom-left cooldown bars
  const barX = 18;
  const barY = GAME_HEIGHT - 54;
  const barW = 132;
  const barH = 12;

  ctx.font = "700 11px 'Segoe UI', sans-serif";
  ctx.fillStyle = "#f4efe6";
  ctx.fillText("NORMAL [J / LMB]", barX, barY - 4);
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(barX, barY, barW, barH);
  const nReady = 1 - hammer.normalCooldown / 0.42;
  ctx.fillStyle = nReady >= 1 ? "#fbbf24" : "#94a3b8";
  ctx.fillRect(barX, barY, barW * Math.max(0, nReady), barH);

  ctx.fillStyle = "#f4efe6";
  ctx.fillText("HEAVY [K / RMB]", barX, barY + 26);
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(barX, barY + 30, barW, barH);
  const hReady = 1 - hammer.heavyCooldown / 1.15;
  ctx.fillStyle = hReady >= 1 ? "#f97316" : "#64748b";
  ctx.fillRect(barX, barY + 30, barW * Math.max(0, hReady), barH);

  // Boss health bar on Level 10
  const boss = enemies.find((e) => e.alive && e.variant === "boss");
  if (boss) {
    const bw = 420;
    const bx = GAME_WIDTH / 2 - bw / 2;
    const by = 46;
    ctx.textAlign = "center";
    ctx.font = "700 13px Georgia, serif";
    ctx.fillStyle = boss.vulnerableTimer > 0 ? "#fde047" : "#fca5a5";
    ctx.fillText(boss.vulnerableTimer > 0 ? "HAMMER CHAMPION — VULNERABLE! (2x DMG)" : "FINAL HAMMER CHAMPION", GAME_WIDTH / 2, by - 7);
    ctx.fillStyle = "rgba(0,0,0,0.72)";
    ctx.fillRect(bx, by, bw, 14);
    ctx.fillStyle = boss.vulnerableTimer > 0 ? "#f59e0b" : "#dc2626";
    ctx.fillRect(bx, by, bw * Math.max(0, boss.hp / boss.maxHp), 14);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, 14);
  }

  // Countdown Timer (top-center)
  ctx.textAlign = "center";
  ctx.font = "700 16px 'Segoe UI', sans-serif";
  ctx.fillStyle = levelTimer <= 15 ? "#f87171" : "#fde68a";
  ctx.fillText(`TIME: ${Math.ceil(levelTimer)}s`, GAME_WIDTH / 2, 26);

  // Player HP bar (top-right under menu button)
  const hpW = 150;
  const hpX = GAME_WIDTH - hpW - 18;
  const hpY = 66;
  ctx.textAlign = "right";
  ctx.font = "700 11px 'Segoe UI', sans-serif";
  ctx.fillStyle = "#fecaca";
  ctx.fillText(`HP  ${player.hp}/${player.maxHp}`, GAME_WIDTH - 18, hpY - 4);
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(hpX, hpY, hpW, 10);
  ctx.fillStyle = player.hp > 35 ? "#22c55e" : "#ef4444";
  ctx.fillRect(hpX, hpY, hpW * (player.hp / player.maxHp), 10);

  // Hammer Energy bar (bottom center)
  const eW = 160;
  const eX = GAME_WIDTH / 2 - eW / 2;
  const eY = GAME_HEIGHT - 28;
  ctx.font = "700 11px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#bae6fd";
  ctx.fillText(`HAMMER ENERGY  ${Math.round(hammer.energy)}%`, GAME_WIDTH / 2, eY - 5);
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(eX, eY, eW, 11);
  ctx.fillStyle = hammer.energy >= 28 ? "#38bdf8" : "#f87171";
  ctx.fillRect(eX, eY, eW * (hammer.energy / hammer.maxEnergy), 11);

  // Bottom-right score & foes remaining
  ctx.textAlign = "right";
  ctx.font = "700 14px Georgia, serif";
  ctx.fillStyle = "#ffe299";
  ctx.fillText(`Foes: ${aliveEnemies}   Score: ${score}`, GAME_WIDTH - 18, GAME_HEIGHT - 22);
  ctx.restore();
}

function drawPlayingBanner() {
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "700 24px Georgia, serif";
  ctx.fillStyle = "#ffe299";
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 10;
  ctx.fillText(`Realm ${selectedLevel.id}: ${selectedLevel.name}`, GAME_WIDTH / 2, 105);

  ctx.font = "400 13px Georgia, serif";
  ctx.fillStyle = "rgba(244, 239, 230, 0.8)";
  ctx.fillText("A/D: Move  •  W/Space: Jump  •  J/LMB: Normal  •  K/RMB: Heavy Smash", GAME_WIDTH / 2, 130);
  ctx.restore();
}

function draw() {
  ctx.save();
  if (screenShake > 0) {
    const dx = (Math.random() - 0.5) * screenShake;
    const dy = (Math.random() - 0.5) * screenShake;
    ctx.translate(dx, dy);
  }

  ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  drawSkyAndMountains();
  drawTorch(710, 385);

  if (gameState === "playing") {
    drawTorch(90, 385);
    drawLavaZones();
    drawPlatforms();
    drawFallingRocks();
    drawSwitches();
    drawExitGate();
    drawObstacles();
    drawEnemies();
    drawDust();
    drawHammerTrail();
    drawWarrior(player.x, player.y, {
      facing: player.facing,
      animState: player.state,
      squashX: player.squashX,
      squashY: player.squashY,
      attackProgress: player.attackTimer > 0 ? 1 - player.attackTimer / player.attackDuration : 0,
      hammerAngle: hammer.angle,
      scale: 0.78,
    });
    drawSparks();
    drawDamageNumbers();
    drawPlayingBanner();
    drawObjectivesCard();
    drawCombatHud();
    drawLevelClearedOverlay();
  } else {
    drawWarrior(585, GROUND_Y, { facing: 1, animState: "idle", scale: 1 });
  }

  drawEmbers();
  if (fadeAlpha > 0) {
    ctx.fillStyle = `rgba(5, 6, 12, ${fadeAlpha})`;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  }
  ctx.restore();
}

function gameLoop(timestamp) {
  if (lastTime === 0) lastTime = timestamp;
  const deltaTime = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  update(deltaTime);
  draw();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
