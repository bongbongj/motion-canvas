// src/effects/lightDrawing.js
let canvas = null;
let ctx = null;
let prev = null; // 이전 프레임의 POINT 위치 (캔버스 픽셀 좌표)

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
}

// data: { gesture, position: {x, y, z}, handDistance, handCount }
function update(data) {
  if (!ctx) return;

  // 손이 없으면 선을 끊음
  if (!data || !data.position || data.handCount < 1) {
    prev = null;
    return;
  }

  // 0~1 정규화 좌표를 캔버스 픽셀 좌표로 변환
  const x = data.position.x * canvas.width;
  const y = data.position.y * canvas.height;

  if (prev) {
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(x, y);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  prev = { x, y };
}

function deactivate() {
  if (canvas) canvas.remove(); // 다른 모드로 바뀔 때 자원 정리
  canvas = null;
  ctx = null;
  prev = null;
}

export const lightDrawing = { activate, update, deactivate };