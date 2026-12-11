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
const ZOOM_THRESHOLD = 0.01; // 프레임당 두 손 거리 변화량 (너무 민감하면 키우기)
let prevHandsDistance = null;

function isThumbExtended(landmarks) {
  const base = landmarks[17];
  return distance(base, landmarks[THUMB.tip]) > distance(base, landmarks[THUMB.ip]);
}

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

// hands: 손 landmark 배열의 배열 (예: [손1landmarks, 손2landmarks])
export function recognizeTwoHandGesture(hands) {
  if (!hands || hands.length < 2) {
    prevHandsDistance = null; // 한 손이면 기준값 초기화
    return 'NONE';
  }

  // 각 손의 중지 뿌리(9번)를 손 중심으로 사용
  const current = distance(hands[0][9], hands[1][9]);

  if (prevHandsDistance === null) {
    prevHandsDistance = current;
    return 'NONE';
  }

  const delta = current - prevHandsDistance;
  prevHandsDistance = current;

  if (delta > ZOOM_THRESHOLD) return 'ZOOM_IN'; // 손이 멀어짐 = 확대
  if (delta < -ZOOM_THRESHOLD) return 'ZOOM_OUT'; // 손이 가까워짐 = 축소
  return 'NONE';
}