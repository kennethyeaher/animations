const container = document.querySelector('#container');
const ball = document.querySelector('#animate');
const status = document.querySelector('#status');
const startButton = document.querySelector('#start');
const pauseButton = document.querySelector('#pause');
const resetButton = document.querySelector('#reset');
const speedInput = document.querySelector('#speed');
const speedValue = document.querySelector('#speed-value');
const wallHits = document.querySelector('#wall-hits');

const launch = { x: 0.24, y: 0.36, vx: 245, vy: 163 };
const maxFrameSeconds = 0.05;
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

function moveAxis(positionKey, velocityKey, distanceScale) {
  const limit = bounds[positionKey];
  if (limit === 0) return 0;

  let position = motion[positionKey] + motion[velocityKey] * distanceScale;
  let hits = 0;

  // Reflect the overshoot so a collision preserves the rest of the frame's travel.
  while (position < 0 || position > limit) {
    position = position < 0 ? -position : 2 * limit - position;
    motion[velocityKey] *= -1;
    hits += 1;
  }

  motion[positionKey] = position;
  return hits;
}

function animate(timestamp) {
  if (previousTime !== null) {
    const seconds = Math.min((timestamp - previousTime) / 1000, maxFrameSeconds);
    const distanceScale = seconds * speed;
    const hits = moveAxis('x', 'vx', distanceScale) + moveAxis('y', 'vy', distanceScale);

    if (hits > 0) {
      motion.hits += hits;
      showHits();
    }
    drawBall();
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

function reset() {
  stop();
  bounds = measureBounds();
  motion.x = bounds.x * launch.x;
  motion.y = bounds.y * launch.y;
  motion.vx = launch.vx;
  motion.vy = launch.vy;
  motion.hits = 0;
  speedInput.value = speedInput.defaultValue;
  updateSpeed();
  showHits();
  drawBall();
  setPlayback('Ready');
}

function resize() {
  const next = measureBounds();
  motion.x = next.x * (bounds.x ? motion.x / bounds.x : launch.x);
  motion.y = next.y * (bounds.y ? motion.y / bounds.y : launch.y);
  bounds = next;
  drawBall();
}

startButton.addEventListener('click', start);
pauseButton.addEventListener('click', pause);
resetButton.addEventListener('click', reset);
speedInput.addEventListener('input', updateSpeed);
document.addEventListener('visibilitychange', () => {
  previousTime = null;
});

reset();
new ResizeObserver(resize).observe(container);
