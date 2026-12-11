const FINGERS = {
  index: { tip: 8, pip: 6 },
  middle: { tip: 12, pip: 10 },
  ring: { tip: 16, pip: 14 },
  pinky: { tip: 20, pip: 18 },
};

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isFingerExtended(landmarks, finger) {
  const wrist = landmarks[0];
  return distance(wrist, landmarks[finger.tip]) > distance(wrist, landmarks[finger.pip]);
}
const THUMB = { ip: 3, tip: 4 };

// 엄지: 새끼손가락 뿌리(17)에서 끝이 중간 마디보다 멀면 펴진 것
function isThumbExtended(landmarks) {
  const base = landmarks[17];
  return distance(base, landmarks[THUMB.tip]) > distance(base, landmarks[THUMB.ip]);
}

// 엄지 끝과 검지 끝이 손 크기 대비 충분히 가까우면 핀치
function isPinching(landmarks) {
  const handSize = distance(landmarks[0], landmarks[9]);
  return distance(landmarks[4], landmarks[8]) < handSize * 0.25;
}

export function recognizeGesture(landmarks) {
  if (!landmarks || landmarks.length < 21) return 'NONE';

  const thumb = isThumbExtended(landmarks);
  const index = isFingerExtended(landmarks, FINGERS.index);
  const middle = isFingerExtended(landmarks, FINGERS.middle);
  const ring = isFingerExtended(landmarks, FINGERS.ring);
  const pinky = isFingerExtended(landmarks, FINGERS.pinky);

  if (isPinching(landmarks)) return 'PINCH';
  if (thumb && index && middle && ring && pinky) return 'OPEN_HAND';
  if (index && middle && !ring && !pinky) return 'VICTORY';
  if (index && !middle && !ring && !pinky) return 'POINT';
  if (!index && !middle && !ring && !pinky) return 'FIST';

  return 'NONE';
}