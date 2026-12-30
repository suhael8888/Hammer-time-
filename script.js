const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;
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

// Game State
let gameState = "menu"; // "menu" | "playing"
let soundEnabled = true;
let selectedLevel = { id: 1, name: "Ironwood Keep" };
let lastTime = 0;
let elapsedTime = 0;
let slamTimer = 0;
let screenShake = 0;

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

function playHammerSlam() {
  if (!soundEnabled) return;
  ensureAudio();
  if (!audioCtx) return;

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(36, now + 0.35);

  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.4);
}

// Floating Embers
const embers = Array.from({ length: 34 }, () => ({
  x: Math.random() * GAME_WIDTH,
  y: Math.random() * GAME_HEIGHT,
  size: 1.4 + Math.random() * 2.8,
  speedY: 18 + Math.random() * 34,
  drift: (Math.random() - 0.5) * 18,
  alpha: 0.3 + Math.random() * 0.65,
  phase: Math.random() * Math.PI * 2,
}));

// UI Event Listeners
playBtn.addEventListener("click", () => {
  playHammerSlam();
  slamTimer = 0.55;
  screenShake = 8;
  gameState = "playing";
  mainMenu.classList.add("hidden");
  gameHud.classList.remove("hidden");
  hudLevelName.textContent = selectedLevel.name;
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
});

levelCards.forEach((card) => {
  card.addEventListener("click", () => {
    levelCards.forEach((c) => c.classList.remove("active"));
    card.classList.add("active");
    selectedLevel = {
      id: Number(card.dataset.level),
      name: card.dataset.name,
    };
    selectedLevelLabel.textContent = selectedLevel.name;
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

// Update Loop
function update(deltaTime) {
  elapsedTime += deltaTime;

  if (slamTimer > 0) {
    slamTimer = Math.max(0, slamTimer - deltaTime);
  }
  if (screenShake > 0) {
    screenShake = Math.max(0, screenShake - deltaTime * 22);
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
}

// Drawing Functions
function drawSkyAndMountains() {
  const sky = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  if (selectedLevel.id === 2) {
    // Emberforge Cavern palette
    sky.addColorStop(0, "#1c0e13");
    sky.addColorStop(0.5, "#3b171b");
    sky.addColorStop(1, "#14090d");
  } else if (selectedLevel.id === 3) {
    // Stormpeak Citadel palette
    sky.addColorStop(0, "#0c1626");
    sky.addColorStop(0.5, "#1b2e47");
    sky.addColorStop(1, "#0d111a");
  } else {
    // Ironwood Keep palette
    sky.addColorStop(0, "#131326");
    sky.addColorStop(0.45, "#262040");
    sky.addColorStop(0.75, "#3b2638");
    sky.addColorStop(1, "#12101a");
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Glowing fantasy moon
  const moonX = 560;
  const moonY = 135;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 130);
  moonGlow.addColorStop(0, "rgba(255, 232, 166, 0.92)");
  moonGlow.addColorStop(0.35, "rgba(245, 193, 86, 0.25)");
  moonGlow.addColorStop(1, "rgba(245, 193, 86, 0)");
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 130, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff1c9";
  ctx.beginPath();
  ctx.arc(moonX, moonY, 38, 0, Math.PI * 2);
  ctx.fill();

  // Distant mountain range
  ctx.fillStyle = "rgba(18, 17, 30, 0.78)";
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
  ctx.fillStyle = "#11121c";
  ctx.fillRect(610, 290, 42, 150);
  ctx.fillRect(660, 250, 36, 190);
  ctx.fillRect(705, 310, 50, 130);
  // Spires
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
  const floorY = 468;
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, GAME_HEIGHT);
  floorGrad.addColorStop(0, "#2f2a38");
  floorGrad.addColorStop(0.25, "#1d1a24");
  floorGrad.addColorStop(1, "#0d0c12");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, GAME_WIDTH, GAME_HEIGHT - floorY);

  // Stone block highlights on floor
  ctx.fillStyle = "rgba(245, 193, 86, 0.25)";
  ctx.fillRect(0, floorY, GAME_WIDTH, 3);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 2;
  for (let x = 0; x < GAME_WIDTH; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, floorY);
    ctx.lineTo(x, floorY + 42);
    ctx.stroke();
  }
}

function drawTorch(x, y) {
  // Torch stand
  ctx.fillStyle = "#2b2533";
  ctx.fillRect(x - 6, y, 12, 95);
  ctx.fillStyle = "#7a541a";
  ctx.fillRect(x - 10, y - 4, 20, 8);

  // Flicker glow
  const flicker = Math.sin(elapsedTime * 11 + x) * 4 + Math.cos(elapsedTime * 7) * 2;
  const glow = ctx.createRadialGradient(x, y - 14, 4, x, y - 14, 68 + flicker);
  glow.addColorStop(0, "rgba(255, 214, 102, 0.55)");
  glow.addColorStop(0.45, "rgba(249, 115, 22, 0.18)");
  glow.addColorStop(1, "rgba(249, 115, 22, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 14, 68 + flicker, 0, Math.PI * 2);
  ctx.fill();

  // Flame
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

function drawWarrior(baseX, baseY) {
  const breathe = Math.sin(elapsedTime * 2.4) * 3.5;
  const capeWave = Math.sin(elapsedTime * 4.2) * 10;
  const swingAngle =
    slamTimer > 0
      ? Math.sin((1 - slamTimer / 0.55) * Math.PI) * 1.15 - 0.15
      : Math.sin(elapsedTime * 1.8) * 0.08;

  ctx.save();
  ctx.translate(baseX, baseY);

  // Ground shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.52)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 62, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing crimson cape
  ctx.fillStyle = "#991b1b";
  ctx.beginPath();
  ctx.moveTo(-22, -138 + breathe);
  ctx.quadraticCurveTo(-78 - capeWave * 0.6, -78, -68 - capeWave, -12);
  ctx.lineTo(-10 - capeWave * 0.4, -22);
  ctx.quadraticCurveTo(-18, -76, 12, -132 + breathe);
  ctx.closePath();
  ctx.fill();

  // Cape highlight edge
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Armored Legs
  ctx.fillStyle = "#334155";
  ctx.fillRect(-26, -54, 18, 52);
  ctx.fillRect(8, -54, 18, 52);
  // Greaves & boots
  ctx.fillStyle = "#475569";
  ctx.fillRect(-28, -28, 22, 26);
  ctx.fillRect(6, -28, 22, 26);
  ctx.fillStyle = "#f5c156";
  ctx.fillRect(-28, -32, 22, 5);
  ctx.fillRect(6, -32, 22, 5);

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

  // Gold chest emblem & trim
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

  // Left & Right Pauldrons (Shoulder Armor)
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
  ctx.rotate(-0.35 + swingAngle);

  // Arm
  ctx.fillStyle = "#475569";
  ctx.fillRect(-6, 0, 14, 48);
  ctx.fillStyle = "#f5c156";
  ctx.fillRect(-8, 38, 18, 12);

  // Hammer handle
  ctx.fillStyle = "#6b4226";
  ctx.fillRect(-5, -96, 10, 152);
  ctx.fillStyle = "#f5c156";
  ctx.fillRect(-6, 48, 12, 10);

  // Hammer head
  ctx.save();
  ctx.translate(0, -104);

  // Golden rune aura around hammer head
  const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 56);
  aura.addColorStop(0, "rgba(255, 224, 130, 0.38)");
  aura.addColorStop(1, "rgba(245, 193, 86, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();

  // Steel head block
  const headGrad = ctx.createLinearGradient(-44, -22, 44, 22);
  headGrad.addColorStop(0, "#64748b");
  headGrad.addColorStop(0.5, "#cbd5e1");
  headGrad.addColorStop(1, "#475569");
  ctx.fillStyle = headGrad;
  ctx.fillRect(-42, -24, 84, 48);
  ctx.strokeStyle = "#f5c156";
  ctx.lineWidth = 3;
  ctx.strokeRect(-42, -24, 84, 48);

  // Side beveled hammer caps
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(-48, -28, 10, 56);
  ctx.fillRect(38, -28, 10, 56);

  // Glowing center rune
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

function drawEmbers() {
  for (const e of embers) {
    ctx.fillStyle = `rgba(255, 196, 86, ${e.alpha * (0.6 + 0.4 * Math.sin(elapsedTime * 5 + e.phase))})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayingBanner() {
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "700 28px Georgia, serif";
  ctx.fillStyle = "#ffe299";
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 10;
  ctx.fillText(selectedLevel.name, GAME_WIDTH / 2, 130);

  ctx.font = "400 16px Georgia, serif";
  ctx.fillStyle = "rgba(244, 239, 230, 0.82)";
  ctx.fillText("Your warrior awaits the next challenge!", GAME_WIDTH / 2, 162);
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
    drawWarrior(GAME_WIDTH / 2, 468);
    drawPlayingBanner();
  } else {
    drawWarrior(585, 468);
  }
  drawEmbers();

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
