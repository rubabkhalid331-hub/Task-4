"use strict";

/* =========================================================
   DINO RUNNER - vanilla JS, SVG rendering
   All artwork is drawn with simple SVG rects/ellipses to
   create an original, pixel-style look inspired by the
   classic Chrome dinosaur game (no copied assets).
   ========================================================= */

/* ---------- SVG board setup ---------- */
const SVG_NS = "http://www.w3.org/2000/svg";
const svg = document.getElementById("gameSvg");

const GAME_WIDTH = svg.viewBox.baseVal.width; // 600
const GAME_HEIGHT = svg.viewBox.baseVal.height; // 200
const GROUND_Y = 170; // y-coordinate of the ground line

/* Persistent SVG layers, created once in initializeGame(). Each frame
   updates attributes on these instead of recreating the whole tree. */
let svgBackground = null;
let svgCloudsLayer = null;
let svgGroundLayer = null;
let svgObstaclesLayer = null;
let svgDinoLayer = null;
let svgScoreText = null;
let svgOverlayLayer = null;

/* ---------- Game states ---------- */
const STATE = {
  START: "start",
  PLAYING: "playing",
  PAUSED: "paused",
  GAMEOVER: "gameover",
};
let gameState = STATE.START;

/* ---------- Physics constants ---------- */
const GRAVITY = 0.9; // pixels / frame^2 at 60fps
const JUMP_VELOCITY = -13.5; // upward speed applied when jumping
const FAST_FALL_GRAVITY = 2.6; // extra gravity when holding duck mid-air

/* ---------- Difficulty constants ---------- */
const BASE_SPEED = 6; // starting scroll speed (pixels / frame)
const MAX_SPEED = 13; // top scroll speed
const SPEED_PER_POINT = 0.0025; // how fast speed ramps up with score

/* ---------- Dino dimensions ---------- */
const DINO_STAND_WIDTH = 44;
const DINO_STAND_HEIGHT = 48;
const DINO_DUCK_WIDTH = 66;
const DINO_DUCK_HEIGHT = 26;
const DINO_START_X = 50; // fixed horizontal position on screen

/* ---------- Bird flight heights (top of the bird sprite) ---------- */
const BIRD_HEIGHT = 34;
const BIRD_FLY_HIGH_Y = GROUND_Y - 100; // above the dino's head - no action needed
const BIRD_DUCK_Y = GROUND_Y - 70; // standing dino's head height - must duck
const BIRD_LOW_Y = GROUND_Y - BIRD_HEIGHT; // ground level - must jump

/* ---------- Collision fairness ---------- */
const HITBOX_PADDING = 6; // shrinks hitboxes so near-misses feel fair

/* ---------- Colors ---------- */
const COLORS = {
  day: { sky: "#ffffff", ground: "#535353", fg: "#535353", cloud: "#c7c7c7" },
  night: { sky: "#1a1a2e", ground: "#e8e8e8", fg: "#e8e8e8", cloud: "#4d4d6b" },
};
const DAY_NIGHT_SCORE_STEP = 500; // toggle day/night every 500 points

/* ---------- The dinosaur (player) ---------- */
const dino = {
  x: DINO_START_X,
  y: GROUND_Y - DINO_STAND_HEIGHT,
  width: DINO_STAND_WIDTH,
  height: DINO_STAND_HEIGHT,
  velocityY: 0,
  isJumping: false,
  isDucking: false,
  legFrame: 0,
  legTimer: 0,
};

/* ---------- Score / high score ---------- */
let score = 0;
let scoreAccumulator = 0;
let highScore = 0;

/* ---------- World state ---------- */
let speed = BASE_SPEED;
let obstacles = [];
let clouds = [];
let obstacleTimer = 0; // ms until the next obstacle may spawn
let cloudTimer = 0; // ms until the next cloud spawns
let groundOffset = 0; // scrolling offset for the ground texture
let isNight = false;
let lastDayNightScore = 0;

/* ---------- Input state ---------- */
let duckHeld = false;

/* ---------- Animation loop bookkeeping ---------- */
let lastTimestamp = 0;
let animationFrameStarted = false; // guards against ever starting a 2nd loop

/* =========================================================
   INITIALIZATION
   ========================================================= */
function initializeGame() {
  createSvgLayers();
  loadHighScore();
  setupInputListeners();
  resetGame();

  // Only ever start ONE animation loop for the whole page lifetime.
  if (!animationFrameStarted) {
    animationFrameStarted = true;
    requestAnimationFrame(gameLoop);
  }
}

function resetGame() {
  score = 0;
  scoreAccumulator = 0;
  speed = BASE_SPEED;
  obstacles = [];
  clouds = [];
  obstacleTimer = randomBetween(800, 1500);
  cloudTimer = randomBetween(500, 2000);
  groundOffset = 0;
  isNight = false;
  lastDayNightScore = 0;
  duckHeld = false; // don't let a stuck duck key/button carry over into a new run

  dino.width = DINO_STAND_WIDTH;
  dino.height = DINO_STAND_HEIGHT;
  dino.y = GROUND_Y - DINO_STAND_HEIGHT;
  dino.velocityY = 0;
  dino.isJumping = false;
  dino.isDucking = false;
  dino.legFrame = 0;
  dino.legTimer = 0;
}

function startGame() {
  resetGame();
  gameState = STATE.PLAYING;
}

/* =========================================================
   INPUT HANDLING
   ========================================================= */
function setupInputListeners() {
  document.addEventListener("keydown", handleKeyDown);
  document.addEventListener("keyup", handleKeyUp);

  const jumpButton = document.getElementById("jumpButton");
  const duckButton = document.getElementById("duckButton");

  jumpButton.addEventListener("touchstart", (e) => {
    e.preventDefault();
    handleInput("jump");
  });
  duckButton.addEventListener("touchstart", (e) => {
    e.preventDefault();
    duckHeld = true;
    handleInput("duck");
  });
  duckButton.addEventListener("touchend", (e) => {
    e.preventDefault();
    duckHeld = false;
    handleInput("standup");
  });

  // Tapping the game board itself also jumps / starts / restarts the game.
  svg.addEventListener("touchstart", (e) => {
    e.preventDefault();
    handleInput("jump");
  });
}

function handleKeyDown(e) {
  const key = e.code;

  if (
    key === "Space" ||
    key === "ArrowUp" ||
    key === "ArrowDown" ||
    key === "KeyP"
  ) {
    e.preventDefault(); // stop the page from scrolling
  }

  if (key === "Space" || key === "ArrowUp") {
    handleInput("jump");
  } else if (key === "ArrowDown") {
    duckHeld = true;
    handleInput("duck");
  } else if (key === "KeyP") {
    handleInput("pause");
  }
}

function handleKeyUp(e) {
  if (e.code === "ArrowDown") {
    duckHeld = false;
    handleInput("standup");
  }
}

// Central place that decides what an input action means in the
// current game state.
function handleInput(action) {
  if (gameState === STATE.START || gameState === STATE.GAMEOVER) {
    if (action === "jump") startGame();
    return;
  }

  if (gameState === STATE.PAUSED) {
    if (action === "pause") gameState = STATE.PLAYING;
    return;
  }

  if (gameState === STATE.PLAYING) {
    if (action === "jump") jump();
    else if (action === "duck") duck();
    else if (action === "standup") standUp();
    else if (action === "pause") gameState = STATE.PAUSED;
  }
}

function jump() {
  // Only allow jumping from the ground, and never while ducking.
  if (dino.isJumping || dino.isDucking) return;
  dino.isJumping = true;
  dino.velocityY = JUMP_VELOCITY;
}

function duck() {
  if (dino.isJumping) return; // mid-air duck is a fast-fall, not a pose change
  dino.isDucking = true;
  dino.width = DINO_DUCK_WIDTH;
  dino.height = DINO_DUCK_HEIGHT;
  dino.y = GROUND_Y - DINO_DUCK_HEIGHT;
}

function standUp() {
  if (dino.isJumping) return;
  dino.isDucking = false;
  dino.width = DINO_STAND_WIDTH;
  dino.height = DINO_STAND_HEIGHT;
  dino.y = GROUND_Y - DINO_STAND_HEIGHT;
}

/* =========================================================
   MAIN GAME LOOP  (requestAnimationFrame - never setInterval)
   ========================================================= */
function gameLoop(timestamp) {
  if (!lastTimestamp) {
    lastTimestamp = timestamp;
  }
  let deltaTime = timestamp - lastTimestamp;
  lastTimestamp = timestamp;

  // Clamp deltaTime so tab-switching / lag spikes don't teleport objects.
  deltaTime = Math.min(deltaTime, 50);

  if (gameState === STATE.PLAYING) {
    updateGame(deltaTime);
  }

  drawGame();

  requestAnimationFrame(gameLoop);
}

/* =========================================================
   UPDATE
   ========================================================= */
function updateGame(deltaTime) {
  const frameFactor = deltaTime / (1000 / 60); // 1.0 at a steady 60fps

  updateDifficulty();
  updatePlayer(frameFactor);
  updateGround(frameFactor);
  updateObstacles(deltaTime, frameFactor);
  updateClouds(deltaTime, frameFactor);
  updateScore(frameFactor);

  if (detectCollision()) {
    gameOver();
  }
}

function updatePlayer(frameFactor) {
  if (dino.isJumping) {
    const gravity = duckHeld ? GRAVITY + FAST_FALL_GRAVITY : GRAVITY;
    dino.velocityY += gravity * frameFactor;
    dino.y += dino.velocityY * frameFactor;

    const groundLevel = GROUND_Y - dino.height;
    if (dino.y >= groundLevel) {
      // Smooth landing: snap exactly to the ground, stop falling.
      dino.y = groundLevel;
      dino.velocityY = 0;
      dino.isJumping = false;
      if (duckHeld) duck(); // keep ducking if the key was held through the jump
    }
  }

  // Running-leg animation (skipped while jumping - legs stay tucked).
  if (!dino.isJumping) {
    dino.legTimer += frameFactor;
    const legSpeed = Math.max(4, 10 - speed * 0.4); // legs move faster at higher speed
    if (dino.legTimer >= legSpeed) {
      dino.legTimer = 0;
      dino.legFrame = dino.legFrame === 0 ? 1 : 0;
    }
  }
}

function updateDifficulty() {
  speed = Math.min(BASE_SPEED + score * SPEED_PER_POINT, MAX_SPEED);
}

function updateGround(frameFactor) {
  const patternWidth = 50;
  groundOffset -= speed * frameFactor;
  if (groundOffset <= -patternWidth) {
    groundOffset += patternWidth;
  }
}

function updateObstacles(deltaTime, frameFactor) {
  // Move every obstacle to the left.
  for (const obstacle of obstacles) {
    obstacle.x -= speed * frameFactor;
    if (obstacle.type === "bird") {
      obstacle.wingTimer += deltaTime;
      if (obstacle.wingTimer > 200) {
        obstacle.wingTimer = 0;
        obstacle.wingFrame = obstacle.wingFrame === 0 ? 1 : 0;
      }
    }
  }

  // Remove obstacles once they've fully scrolled off screen.
  obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width > 0);

  // Countdown to the next spawn.
  obstacleTimer -= deltaTime;
  if (obstacleTimer <= 0) {
    createObstacle();
    obstacleTimer = randomBetween(getMinSpawnGap(), getMaxSpawnGap());
  }
}

// Spawn gaps shrink gradually as the score rises, but never below a
// safe floor - this keeps the game fair even at top speed.
function getMinSpawnGap() {
  const reduction = Math.min(score * 0.4, 700);
  return Math.max(1400 - reduction, 700);
}
function getMaxSpawnGap() {
  return getMinSpawnGap() + 900;
}

function createObstacle() {
  const birdsUnlocked = score >= 200;
  // Birds get more common as the score climbs, capped so cacti never vanish.
  const birdChance = Math.min(0.25 + score * 0.0002, 0.55);
  const spawnBird = birdsUnlocked && Math.random() < birdChance;

  if (spawnBird) {
    obstacles.push(createBird());
  } else {
    obstacles.push(createCactus());
  }
}

function createCactus() {
  const cactusTypes = [
    { width: 17, height: 35, spikes: 1 },
    { width: 34, height: 35, spikes: 2 },
    { width: 51, height: 35, spikes: 3 },
    { width: 25, height: 48, spikes: 1, large: true },
    { width: 50, height: 48, spikes: 2, large: true },
  ];
  const chosen = cactusTypes[Math.floor(Math.random() * cactusTypes.length)];

  return {
    type: chosen.large ? "cactusLarge" : "cactusSmall",
    x: GAME_WIDTH,
    y: GROUND_Y - chosen.height,
    width: chosen.width,
    height: chosen.height,
    spikes: chosen.spikes,
  };
}

function createBird() {
  // Early birds only fly at heights that don't demand a perfectly timed
  // jump, so the player has time to learn the mechanic first.
  const heights =
    score >= 400
      ? [BIRD_FLY_HIGH_Y, BIRD_DUCK_Y, BIRD_LOW_Y]
      : [BIRD_FLY_HIGH_Y, BIRD_DUCK_Y];
  const y = heights[Math.floor(Math.random() * heights.length)];

  return {
    type: "bird",
    x: GAME_WIDTH,
    y,
    width: 46,
    height: BIRD_HEIGHT,
    wingFrame: 0,
    wingTimer: 0,
  };
}

function updateClouds(deltaTime, frameFactor) {
  for (const cloud of clouds) {
    cloud.x -= speed * 0.3 * frameFactor; // clouds drift slower than the ground (parallax)
  }
  clouds = clouds.filter((cloud) => cloud.x + cloud.width > 0);

  cloudTimer -= deltaTime;
  if (cloudTimer <= 0) {
    clouds.push({
      x: GAME_WIDTH,
      y: randomBetween(20, 70),
      width: 46,
    });
    cloudTimer = randomBetween(2000, 5000);
  }
}

function updateScore(frameFactor) {
  scoreAccumulator += frameFactor * 0.15;
  if (scoreAccumulator >= 1) {
    const gained = Math.floor(scoreAccumulator);
    score += gained;
    scoreAccumulator -= gained;
  }

  if (score - lastDayNightScore >= DAY_NIGHT_SCORE_STEP) {
    lastDayNightScore = score;
    isNight = !isNight;
  }
}

/* =========================================================
   COLLISION DETECTION
   ========================================================= */
function detectCollision() {
  const dinoBox = {
    x: dino.x + HITBOX_PADDING,
    y: dino.y + HITBOX_PADDING,
    width: dino.width - HITBOX_PADDING * 2,
    height: dino.height - HITBOX_PADDING * 2,
  };

  for (const obstacle of obstacles) {
    const obstacleBox = {
      x: obstacle.x + HITBOX_PADDING,
      y: obstacle.y + HITBOX_PADDING,
      width: obstacle.width - HITBOX_PADDING * 2,
      height: obstacle.height - HITBOX_PADDING * 2,
    };
    if (rectsOverlap(dinoBox, obstacleBox)) return true;
  }
  return false;
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/* =========================================================
   GAME OVER / HIGH SCORE
   ========================================================= */
function gameOver() {
  gameState = STATE.GAMEOVER;
  if (score > highScore) {
    highScore = score;
    saveHighScore();
  }
}

function saveHighScore() {
  try {
    localStorage.setItem("dinoHighScore", String(highScore));
  } catch (err) {
    // localStorage might be unavailable (e.g. private browsing) - fail silently.
  }
}

function loadHighScore() {
  try {
    const saved = localStorage.getItem("dinoHighScore");
    highScore = saved ? parseInt(saved, 10) : 0;
    if (Number.isNaN(highScore)) highScore = 0;
  } catch (err) {
    highScore = 0;
  }
}

/* =========================================================
   DRAWING (SVG)
   ========================================================= */

// Build the persistent group/layer elements once. Each frame only
// updates attributes on these or replaces the contents of a layer -
// the layer structure itself never changes.
function createSvgLayers() {
  svgBackground = createSvgElement("rect", {
    x: 0,
    y: 0,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
  });
  svgCloudsLayer = createSvgElement("g", { id: "svgClouds" });
  svgGroundLayer = createSvgElement("g", { id: "svgGround" });
  svgObstaclesLayer = createSvgElement("g", { id: "svgObstacles" });
  svgDinoLayer = createSvgElement("g", { id: "svgDino" });
  svgScoreText = createSvgElement("text", {
    id: "svgScoreText",
    "text-anchor": "end",
    "font-family": "'Courier New', monospace",
    "font-size": 16,
  });
  svgOverlayLayer = createSvgElement("g", { id: "svgOverlay" });

  svg.append(
    svgBackground,
    svgCloudsLayer,
    svgGroundLayer,
    svgObstaclesLayer,
    svgDinoLayer,
    svgScoreText,
    svgOverlayLayer,
  );
}

function createSvgElement(tag, attributes) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const name in attributes) {
    el.setAttribute(name, attributes[name]);
  }
  return el;
}

function clearLayer(layer) {
  while (layer.firstChild) {
    layer.removeChild(layer.firstChild);
  }
}

function drawGame() {
  const palette = isNight ? COLORS.night : COLORS.day;

  drawBackground(palette);
  drawClouds(palette);
  drawGround(palette);
  drawObstacles(palette);
  drawDino(palette);
  drawScore(palette);

  clearLayer(svgOverlayLayer);
  if (gameState === STATE.START) drawStartScreen(palette);
  else if (gameState === STATE.PAUSED) drawPauseOverlay(palette);
  else if (gameState === STATE.GAMEOVER) drawGameOverScreen(palette);
}

function drawBackground(palette) {
  svgBackground.setAttribute("fill", palette.sky);
}

function drawGround(palette) {
  clearLayer(svgGroundLayer);
  svgGroundLayer.appendChild(
    createSvgElement("rect", {
      x: 0,
      y: GROUND_Y,
      width: GAME_WIDTH,
      height: 2,
      fill: palette.ground,
    }),
  );

  // Small scrolling texture marks so the ground doesn't look static.
  const patternWidth = 50;
  for (let x = groundOffset; x < GAME_WIDTH; x += patternWidth) {
    svgGroundLayer.appendChild(
      createSvgElement("rect", {
        x: x + 10,
        y: GROUND_Y + 4,
        width: 8,
        height: 2,
        fill: palette.ground,
      }),
    );
    svgGroundLayer.appendChild(
      createSvgElement("rect", {
        x: x + 30,
        y: GROUND_Y + 4,
        width: 3,
        height: 2,
        fill: palette.ground,
      }),
    );
  }
}

function drawClouds(palette) {
  clearLayer(svgCloudsLayer);
  for (const cloud of clouds) {
    svgCloudsLayer.appendChild(
      createCloudShape(cloud.x, cloud.y, cloud.width, palette.cloud),
    );
  }
}

function createCloudShape(x, y, width, fill) {
  const group = createSvgElement("g", { fill });
  const h = width * 0.4;
  group.appendChild(
    createSvgElement("ellipse", {
      cx: x,
      cy: y,
      rx: width * 0.35,
      ry: h * 0.5,
    }),
  );
  group.appendChild(
    createSvgElement("ellipse", {
      cx: x + width * 0.3,
      cy: y - h * 0.3,
      rx: width * 0.28,
      ry: h * 0.45,
    }),
  );
  group.appendChild(
    createSvgElement("ellipse", {
      cx: x + width * 0.6,
      cy: y,
      rx: width * 0.32,
      ry: h * 0.45,
    }),
  );
  return group;
}

function drawObstacles(palette) {
  clearLayer(svgObstaclesLayer);
  for (const obstacle of obstacles) {
    const shape =
      obstacle.type === "bird"
        ? createBirdShape(obstacle, palette)
        : createCactusShape(obstacle, palette);
    svgObstaclesLayer.appendChild(shape);
  }
}

function createCactusShape(obstacle, palette) {
  const { x, y, width, height, spikes } = obstacle;
  const group = createSvgElement("g", { fill: palette.fg });
  const segmentWidth = width / spikes;
  for (let i = 0; i < spikes; i++) {
    const segX = x + i * segmentWidth;
    const trunkWidth = Math.max(6, segmentWidth * 0.4);
    const trunkX = segX + (segmentWidth - trunkWidth) / 2;

    // Main trunk
    group.appendChild(
      createSvgElement("rect", { x: trunkX, y, width: trunkWidth, height }),
    );
    // Two arm nubs at different heights for a classic cactus silhouette
    group.appendChild(
      createSvgElement("rect", {
        x: trunkX - trunkWidth * 0.6,
        y: y + height * 0.25,
        width: trunkWidth * 0.6,
        height: height * 0.3,
      }),
    );
    group.appendChild(
      createSvgElement("rect", {
        x: trunkX + trunkWidth,
        y: y + height * 0.45,
        width: trunkWidth * 0.6,
        height: height * 0.3,
      }),
    );
  }
  return group;
}

function createBirdShape(obstacle, palette) {
  const { x, y, wingFrame } = obstacle;
  const group = createSvgElement("g", { fill: palette.fg });

  // Body, head, beak and tail
  group.appendChild(
    createSvgElement("rect", { x: x + 14, y: y + 12, width: 20, height: 10 }),
  );
  group.appendChild(
    createSvgElement("rect", { x: x + 34, y: y + 8, width: 10, height: 8 }),
  );
  group.appendChild(
    createSvgElement("rect", { x: x + 44, y: y + 10, width: 4, height: 4 }),
  );
  group.appendChild(
    createSvgElement("rect", { x, y: y + 14, width: 10, height: 6 }),
  );

  // Wings flap up/down to animate flight
  if (wingFrame === 0) {
    group.appendChild(
      createSvgElement("rect", { x: x + 6, y, width: 18, height: 10 }),
    ); // wings up
  } else {
    group.appendChild(
      createSvgElement("rect", { x: x + 6, y: y + 18, width: 18, height: 10 }),
    ); // wings down
  }
  return group;
}

function drawDino(palette) {
  clearLayer(svgDinoLayer);
  const shape = dino.isDucking
    ? createDuckingDinoShape(dino.x, dino.y, dino.legFrame, palette)
    : createStandingDinoShape(
        dino.x,
        dino.y,
        dino.isJumping ? "jump" : dino.legFrame,
        palette,
      );
  svgDinoLayer.appendChild(shape);
}

function createStandingDinoShape(x, y, frame, palette) {
  const group = createSvgElement("g", { fill: palette.fg });

  // Head and snout
  group.appendChild(
    createSvgElement("rect", { x: x + 24, y, width: 20, height: 18 }),
  );
  group.appendChild(
    createSvgElement("rect", { x: x + 40, y: y + 8, width: 8, height: 6 }),
  );

  // Eye (drawn in the sky color so it reads as a dot cut into the head)
  group.appendChild(
    createSvgElement("rect", {
      x: x + 34,
      y: y + 5,
      width: 3,
      height: 3,
      fill: palette.sky,
    }),
  );

  // Body, tail and small arm
  group.appendChild(
    createSvgElement("rect", { x: x + 14, y: y + 14, width: 24, height: 20 }),
  );
  group.appendChild(
    createSvgElement("rect", { x, y: y + 18, width: 16, height: 10 }),
  );
  group.appendChild(
    createSvgElement("rect", { x: x + 26, y: y + 26, width: 8, height: 4 }),
  );

  // Legs
  const legTop = y + 34;
  const legWidth = 8;
  const fullLeg = 14;
  const shortLeg = 9;
  if (frame === "jump") {
    // Both legs tuck up while airborne
    group.appendChild(
      createSvgElement("rect", {
        x: x + 14,
        y: legTop,
        width: legWidth,
        height: shortLeg,
      }),
    );
    group.appendChild(
      createSvgElement("rect", {
        x: x + 28,
        y: legTop,
        width: legWidth,
        height: shortLeg,
      }),
    );
  } else if (frame === 0) {
    group.appendChild(
      createSvgElement("rect", {
        x: x + 14,
        y: legTop,
        width: legWidth,
        height: fullLeg,
      }),
    );
    group.appendChild(
      createSvgElement("rect", {
        x: x + 28,
        y: legTop,
        width: legWidth,
        height: shortLeg,
      }),
    );
  } else {
    group.appendChild(
      createSvgElement("rect", {
        x: x + 14,
        y: legTop,
        width: legWidth,
        height: shortLeg,
      }),
    );
    group.appendChild(
      createSvgElement("rect", {
        x: x + 28,
        y: legTop,
        width: legWidth,
        height: fullLeg,
      }),
    );
  }
  return group;
}

function createDuckingDinoShape(x, y, frame, palette) {
  const group = createSvgElement("g", { fill: palette.fg });

  // Long low body
  group.appendChild(
    createSvgElement("rect", { x: x + 10, y: y + 10, width: 40, height: 16 }),
  );
  // Head and snout
  group.appendChild(
    createSvgElement("rect", { x: x + 44, y, width: 16, height: 14 }),
  );
  group.appendChild(
    createSvgElement("rect", { x: x + 58, y: y + 4, width: 8, height: 6 }),
  );

  // Eye
  group.appendChild(
    createSvgElement("rect", {
      x: x + 50,
      y: y + 3,
      width: 3,
      height: 3,
      fill: palette.sky,
    }),
  );

  // Tail
  group.appendChild(
    createSvgElement("rect", { x, y: y + 8, width: 12, height: 10 }),
  );

  // Short running legs
  if (frame === 0) {
    group.appendChild(
      createSvgElement("rect", { x: x + 14, y: y + 20, width: 8, height: 6 }),
    );
    group.appendChild(
      createSvgElement("rect", { x: x + 30, y: y + 18, width: 8, height: 8 }),
    );
  } else {
    group.appendChild(
      createSvgElement("rect", { x: x + 14, y: y + 18, width: 8, height: 8 }),
    );
    group.appendChild(
      createSvgElement("rect", { x: x + 30, y: y + 20, width: 8, height: 6 }),
    );
  }
  return group;
}

function drawScore(palette) {
  svgScoreText.setAttribute("fill", palette.fg);
  svgScoreText.setAttribute("x", GAME_WIDTH - 12);
  svgScoreText.setAttribute("y", 24);
  const scoreValue = String(Math.floor(score)).padStart(5, "0");
  const highText = "HI " + String(highScore).padStart(5, "0");
  svgScoreText.textContent = highText + "   " + scoreValue;
}

function drawCenteredText(lines, palette) {
  lines.forEach((line, i) => {
    const textEl = createSvgElement("text", {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT / 2 - 20 + i * 22,
      fill: palette.fg,
      "text-anchor": "middle",
      "font-family": "'Courier New', monospace",
      "font-size": line.fontSize || 16,
      "font-weight": line.bold ? "bold" : "normal",
    });
    textEl.textContent = line.text;
    svgOverlayLayer.appendChild(textEl);
  });
}

function drawStartScreen(palette) {
  drawCenteredText(
    [
      { text: "DINO RUNNER", fontSize: 22, bold: true },
      { text: "Press Space or ↑ to Start" },
    ],
    palette,
  );
}

function drawPauseOverlay(palette) {
  drawCenteredText([{ text: "PAUSED", fontSize: 20, bold: true }], palette);
}

function drawGameOverScreen(palette) {
  drawCenteredText(
    [
      { text: "GAME OVER", fontSize: 20, bold: true },
      { text: "Score: " + Math.floor(score) },
      { text: "Press Space to Restart" },
    ],
    palette,
  );
}

/* =========================================================
   UTILITIES
   ========================================================= */
function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

/* =========================================================
   BOOT
   ========================================================= */
initializeGame();
