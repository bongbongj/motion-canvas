// src/effects/lightDrawing.js
const COLORS = ['#00e5ff', '#ff2bd6', '#39ff14', '#ffe600', '#ff6a00']; // VICTORY마다 순서대로 변경
const MIN_WIDTH = 2;          // 가장 빠를 때 선 굵기
const MAX_WIDTH = 14;         // 가장 느릴 때 선 굵기
const MAX_SPEED = 2000;       // 이 속도(px/초) 이상이면 최소 굵기
const SMOOTHING = 0.3;        // 굵기 변화를 부드럽게 (0~1, 작을수록 부드러움)
const COLOR_COOLDOWN = 500;   // 색상 변경 후 다시 바뀌기까지 최소 시간(ms)

let canvas = null;
let ctx = null;
let prev = null; // 이전 프레임의 POINT 위치 { x, y, t }
let width = MAX_WIDTH;
let colorIndex = 0;
let color = COLORS[0];
let lastGesture = 'NONE';
let lastColorChange = 0;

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
}

// data: { gesture, position: {x, y, z}, handDistance, handCount }
function update(data) {
  if (!ctx) return;

  // 손이 없으면 선을 끊고 제스처 기록도 초기화
  if (!data || !data.position || data.handCount < 1) {
    prev = null;
    lastGesture = 'NONE';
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
  if (canvas) canvas.remove();
  canvas = null;
  ctx = null;
  prev = null;
}

export const lightDrawing = { activate, update, deactivate };