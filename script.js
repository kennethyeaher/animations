const container = document.querySelector('#container');
const ball = document.querySelector('#animate');
const status = document.querySelector('#status');
const startButton = document.querySelector('#start');
const pauseButton = document.querySelector('#pause');
const resetButton = document.querySelector('#reset');
const speedInput = document.querySelector('#speed');
const speedValue = document.querySelector('#speed-value');
const wallHits = document.querySelector('#wall-hits');
const stepButton = document.querySelector('#step');
const pathInput = document.querySelector('#show-path');
const pathCanvas = document.querySelector('#path');
const pathContext = pathCanvas.getContext('2d');

const launch = { x: 0.24, y: 0.36, vx: 245, vy: 163 };
const maxFrameSeconds = 0.05;
const stepSeconds = 1 / 60;
const contactTolerance = 1e-9;
const pathLimit = 16;
const pathPoints = [];
let ballRadius = 0;
let pathColor = '';
let pathWidth = 0;
let pathHeight = 0;
const motion = { x: 0, y: 0, vx: launch.vx, vy: launch.vy, hits: 0 };
let bounds = { x: 0, y: 0 };
let speed = Number(speedInput.value);
let frameId = null;
let previousTime = null;

function measureBounds() {
  return {
    x: Math.max(0, container.clientWidth - ball.offsetWidth),
    y: Math.max(0, container.clientHeight - ball.offsetHeight),
  };
}

function drawBall() {
  ball.style.transform = `translate(${motion.x}px, ${motion.y}px)`;
}

function setPlayback(label) {
  const running = label === 'Playing';
  startButton.setAttribute('aria-disabled', String(running));
  pauseButton.setAttribute('aria-disabled', String(!running));
  stepButton.setAttribute('aria-disabled', String(running));
  status.textContent = label;
}

function updateSpeed() {
  speed = Number(speedInput.value);
  speedValue.textContent = `${speed.toFixed(2)}×`;
  speedInput.setAttribute('aria-valuetext', `${speed.toFixed(2)} times normal speed`);
}

function showHits() {
  wallHits.textContent = String(motion.hits).padStart(2, '0');
}

function rememberPoint(contact) {
  // Normalized coordinates keep recorded contacts on their walls after a resize.
  pathPoints.push({
    x: bounds.x ? motion.x / bounds.x : launch.x,
    y: bounds.y ? motion.y / bounds.y : launch.y,
    contact,
  });
  if (pathPoints.length > pathLimit) pathPoints.shift();
}

function drawPath() {
  if (pathCanvas.hidden || !pathContext) return;

  const { x: width, y: height } = bounds;
  pathContext.clearRect(0, 0, pathWidth, pathHeight);

  // A launch point alone is an empty path. Some browsers rasterize a zero-length dash.
  const first = pathPoints[0];
  if (pathPoints.length === 1
    && Math.hypot(first.x * width - motion.x, first.y * height - motion.y) < 0.01) return;

  pathContext.beginPath();
  for (const [index, point] of pathPoints.entries()) {
    const x = point.x * width + ballRadius;
    const y = point.y * height + ballRadius;
    if (index === 0) pathContext.moveTo(x, y);
    else pathContext.lineTo(x, y);
  }
  pathContext.lineTo(motion.x + ballRadius, motion.y + ballRadius);
  pathContext.setLineDash([4, 5]);
  pathContext.strokeStyle = pathColor;
  pathContext.lineWidth = 1.25;
  pathContext.stroke();

  pathContext.fillStyle = pathColor;
  for (const point of pathPoints) {
    if (!point.contact) continue;
    pathContext.beginPath();
    pathContext.arc(point.x * width + ballRadius, point.y * height + ballRadius, 3, 0, 2 * Math.PI);
    pathContext.fill();
  }
}

function sizePath() {
  if (pathCanvas.hidden || !pathContext) return;

  const ratio = window.devicePixelRatio || 1;
  pathWidth = pathCanvas.clientWidth;
  pathHeight = pathCanvas.clientHeight;
  pathCanvas.width = Math.round(pathWidth * ratio);
  pathCanvas.height = Math.round(pathHeight * ratio);
  pathContext.setTransform(ratio, 0, 0, ratio, 0, 0);
  pathColor = getComputedStyle(pathCanvas).color;
  drawPath();
}

function updatePathVisibility() {
  pathCanvas.hidden = !pathInput.checked;
  sizePath();
}

function timeToWall(position, velocity, limit) {
  if (limit === 0) return Infinity;
  const wall = velocity > 0 ? limit : 0;
  return (wall - position) / velocity;
}

function advance(seconds) {
  let remaining = seconds * speed;
  const previousHits = motion.hits;

  // Consume time up to the first contact, then use any leftover time after reflecting.
  while (remaining > 0) {
    const timeX = timeToWall(motion.x, motion.vx, bounds.x);
    const timeY = timeToWall(motion.y, motion.vy, bounds.y);
    const elapsed = Math.min(remaining, timeX, timeY);
    const hitX = timeX <= elapsed + contactTolerance;
    const hitY = timeY <= elapsed + contactTolerance;

    if (bounds.x > 0) motion.x += motion.vx * elapsed;
    if (bounds.y > 0) motion.y += motion.vy * elapsed;

    if (hitX) {
      motion.x = motion.vx > 0 ? bounds.x : 0;
      motion.vx *= -1;
      motion.hits += 1;
    }
    if (hitY) {
      motion.y = motion.vy > 0 ? bounds.y : 0;
      motion.vy *= -1;
      motion.hits += 1;
    }
    if (hitX || hitY) rememberPoint(true);
    remaining -= elapsed;
  }

  if (motion.hits !== previousHits) showHits();
  drawBall();
  drawPath();
}

function animate(timestamp) {
  if (previousTime !== null) {
    advance(Math.min((timestamp - previousTime) / 1000, maxFrameSeconds));
  }

  previousTime = timestamp;
  frameId = requestAnimationFrame(animate);
}

function start() {
  if (frameId !== null) return;
  setPlayback('Playing');
  frameId = requestAnimationFrame(animate);
}

function stop() {
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
  previousTime = null;
}

function pause() {
  if (frameId === null) return;
  stop();
  setPlayback('Paused');
}

function step() {
  if (frameId !== null) return;
  if (status.textContent !== 'Paused') setPlayback('Paused');
  advance(stepSeconds);
}

function reset() {
  stop();
  bounds = measureBounds();
  motion.x = bounds.x * launch.x;
  motion.y = bounds.y * launch.y;
  motion.vx = launch.vx;
  motion.vy = launch.vy;
  motion.hits = 0;
  ballRadius = ball.offsetWidth / 2;
  pathPoints.length = 0;
  rememberPoint(false);
  speedInput.value = speedInput.defaultValue;
  updateSpeed();
  showHits();
  drawBall();
  drawPath();
  setPlayback('Ready');
}

function resize() {
  const next = measureBounds();
  motion.x = next.x * (bounds.x ? motion.x / bounds.x : launch.x);
  motion.y = next.y * (bounds.y ? motion.y / bounds.y : launch.y);
  bounds = next;
  ballRadius = ball.offsetWidth / 2;
  drawBall();
  sizePath();
}

startButton.addEventListener('click', start);
pauseButton.addEventListener('click', pause);
resetButton.addEventListener('click', reset);
speedInput.addEventListener('input', updateSpeed);
stepButton.addEventListener('click', step);
pathInput.addEventListener('change', updatePathVisibility);
matchMedia('(forced-colors: active)').addEventListener('change', sizePath);
document.addEventListener('visibilitychange', () => {
  previousTime = null;
});

reset();
updatePathVisibility();
new ResizeObserver(resize).observe(container);
