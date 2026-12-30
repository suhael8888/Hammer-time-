const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;

canvas.width = GAME_WIDTH;
canvas.height = GAME_HEIGHT;

let lastTime = 0;
let elapsedTime = 0;

function update(deltaTime) {
  elapsedTime += deltaTime;
}

function drawBackground() {
  // Sky / upper backdrop gradient
  const bgGradient = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  bgGradient.addColorStop(0, "#1e293b");
  bgGradient.addColorStop(0.6, "#334155");
  bgGradient.addColorStop(1, "#0f172a");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Subtle background grid
  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;
  const gridSize = 40;

  for (let x = 0; x <= GAME_WIDTH; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, GAME_HEIGHT);
    ctx.stroke();
  }

  for (let y = 0; y <= GAME_HEIGHT; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(GAME_WIDTH, y);
    ctx.stroke();
  }

  // Ground plane
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, GAME_HEIGHT - 120, GAME_WIDTH, 120);

  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(0, GAME_HEIGHT - 120, GAME_WIDTH, 4);
}

function drawTitleOverlay() {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Main canvas title
  ctx.font = "900 56px 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif";
  ctx.fillStyle = "#fbbf24";
  ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.fillText("HAMMER TIME", GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40);

  // Subtitle / status pulse
  const pulse = 0.65 + 0.35 * Math.sin(elapsedTime * 3);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.font = "600 20px 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif";
  ctx.fillStyle = `rgba(226, 232, 240, ${pulse})`;
  ctx.fillText("Phase 1 Setup Complete — Game Loop Running", GAME_WIDTH / 2, GAME_HEIGHT / 2 + 25);

  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  drawBackground();
  drawTitleOverlay();
}

function gameLoop(timestamp) {
  if (lastTime === 0) {
    lastTime = timestamp;
  }

  const deltaTime = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  update(deltaTime);
  draw();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
