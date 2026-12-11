// src/effects/lightDrawing.js
const COLORS = ['#00e5ff', '#ff2bd6', '#39ff14', '#ffe600', '#ff6a00']; // VICTORY마다 순서대로 변경
const MIN_WIDTH = 2;          // 가장 빠를 때 선 굵기
const MAX_WIDTH = 14;         // 가장 느릴 때 선 굵기
const MAX_SPEED = 2000;       // 이 속도(px/초) 이상이면 최소 굵기
const SMOOTHING = 0.3;        // 굵기 변화를 부드럽게 (0~1, 작을수록 부드러움)
const COLOR_COOLDOWN = 500;   // 색상 변경 후 다시 바뀌기까지 최소 시간(ms)
const FADE_TIME = 2000;       // 선이 거의 사라지기까지 걸리는 시간(ms)
const FADE_MIN_STEP = 0.08;   // 한 번에 지우는 최소 비율 (너무 작으면 희미한 잔상이 남음)
const CLEAR_HOLD = 1000;      // OPEN_HAND를 이 시간(ms) 유지하면 화면 초기화

let canvas = null;
let ctx = null;
let prev = null; // 이전 프레임의 POINT 위치 { x, y, t }
let width = MAX_WIDTH;
let colorIndex = 0;
let color = COLORS[0];
let lastGesture = 'NONE';
let lastColorChange = 0;

let rafId = null;       // 잔상 제거 루프 ID
let lastFrame = 0;
let fadeDebt = 0;       // 아직 지우지 않은 누적 비율
let lastDrawn = 0;      // 마지막으로 선을 그린 시각
let dirty = false;      // 캔버스에 그려진 내용이 있는지
let openHandSince = null;
let openHandCleared = false;

// 화면 초기화: 그려진 선을 모두 지움
function clear() {
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  prev = null;
  fadeDebt = 0;
  dirty = false;
}

// 키보드 C로도 초기화 가능 (손 인식 없이 테스트할 때 편함)
function onKeyDown(e) {
  if (e.key.toLowerCase() === 'c') clear();
}

// 잔상 제거: 프레임마다 캔버스를 조금씩 투명하게 만듦
function fadeLoop(now) {
  rafId = requestAnimationFrame(fadeLoop);
  const dt = now - lastFrame;
  lastFrame = now;
  if (!dirty) return;

  // 이번 프레임에서 지울 비율 (시간 기준이라 프레임 속도와 무관)
  fadeDebt += 1 - Math.pow(0.05, dt / FADE_TIME);
  if (fadeDebt >= FADE_MIN_STEP) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = `rgba(0, 0, 0, ${fadeDebt})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    fadeDebt = 0;
  }

  // 한동안 그리지 않았으면 남은 희미한 잔상을 완전히 지움
  if (now - lastDrawn > FADE_TIME * 1.5) clear();
}

function activate() {
  canvas = document.createElement('canvas');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    pointerEvents: 'none',
  });
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');

  prev = null;
  width = MAX_WIDTH;
  colorIndex = 0;
  color = COLORS[0];
  lastGesture = 'NONE';
  lastColorChange = 0;
  fadeDebt = 0;
  dirty = false;
  openHandSince = null;
  openHandCleared = false;

  window.addEventListener('keydown', onKeyDown);
  lastFrame = performance.now();
  rafId = requestAnimationFrame(fadeLoop);
}

// 선분 하나를 네온 느낌으로 그림: 바깥 글로우 + 안쪽 밝은 심
function drawSegment(x1, y1, x2, y2, w) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1) 바깥 글로우
  ctx.shadowColor = color;
  ctx.shadowBlur = w * 3;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // 2) 안쪽 흰색 심
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(w * 0.4, 1);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.restore();

  dirty = true;
  lastDrawn = performance.now();
}

// data: { gesture, position: {x, y, z}, handDistance, handCount }
function update(data) {
  if (!ctx) return;

  // 손이 없으면 선을 끊고 제스처 기록도 초기화
  if (!data || !data.position || data.handCount < 1) {
    prev = null;
    lastGesture = 'NONE';
    openHandSince = null;
    openHandCleared = false;
    return;
  }

  const gesture = data.gesture;
  const now = performance.now();

  // VICTORY: 이 제스처가 시작되는 순간에만 색상을 한 번 변경
  if (
    gesture === 'VICTORY' &&
    lastGesture !== 'VICTORY' &&
    now - lastColorChange > COLOR_COOLDOWN
  ) {
    colorIndex = (colorIndex + 1) % COLORS.length;
    color = COLORS[colorIndex];
    lastColorChange = now;
  }
  lastGesture = gesture;

  // OPEN_HAND를 CLEAR_HOLD 동안 유지하면 화면 초기화 (유지하는 동안 한 번만)
  if (gesture === 'OPEN_HAND') {
    if (openHandSince === null) openHandSince = now;
    if (!openHandCleared && now - openHandSince >= CLEAR_HOLD) {
      clear();
      openHandCleared = true;
    }
  } else {
    openHandSince = null;
    openHandCleared = false;
  }

  // POINT일 때만 그림. FIST를 포함한 나머지 제스처는 그리기를 중단하고 선을 끊음
  if (gesture !== 'POINT') {
    prev = null;
    return;
  }

  const x = data.position.x * canvas.width;
  const y = data.position.y * canvas.height;

  if (prev) {
    // 이동 속도(px/초) 계산
    const dt = Math.max(now - prev.t, 1) / 1000;
    const speed = Math.hypot(x - prev.x, y - prev.y) / dt;

    // 빠를수록 가늘게, 느릴수록 굵게
    const ratio = Math.min(speed / MAX_SPEED, 1);
    const target = MAX_WIDTH - (MAX_WIDTH - MIN_WIDTH) * ratio;
    width += (target - width) * SMOOTHING;

    drawSegment(prev.x, prev.y, x, y, width);
  }
  prev = { x, y, t: now };
}

function deactivate() {
  // 다른 모드로 바뀔 때 루프와 이벤트를 정리
  if (rafId !== null) cancelAnimationFrame(rafId);
  rafId = null;
  window.removeEventListener('keydown', onKeyDown);
  if (canvas) canvas.remove();
  canvas = null;
  ctx = null;
  prev = null;
  dirty = false;
}

export const lightDrawing = { activate, update, deactivate };