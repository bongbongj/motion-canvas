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
const ZOOM_THRESHOLD = 0.01;
const HISTORY_SIZE = 5; // 최근 5프레임을 본다
const MIN_VOTES = 3; // 5프레임 중 3번 이상 같아야 인정
let prevHandsDistance = null;
let history = [];
let stableType = 'NONE';

/**
 * 손이 사라지거나 입력 방식을 전환할 때 제스처 판정 이력을 초기화합니다.
 *
 * @author 정효림
 */
export function resetGestureRecognition() {
  prevHandsDistance = null;
  history = [];
  stableType = 'NONE';
}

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

export function recognizeTwoHandGesture(hands) {
  if (!hands || hands.length < 2) {
    prevHandsDistance = null;
    return 'NONE';
  }

  const current = distance(hands[0][9], hands[1][9]);

  if (prevHandsDistance === null) {
    prevHandsDistance = current;
    return 'NONE';
  }

  const delta = current - prevHandsDistance;
  prevHandsDistance = current;

  if (delta > ZOOM_THRESHOLD) return 'ZOOM_IN';
  if (delta < -ZOOM_THRESHOLD) return 'ZOOM_OUT';
  return 'NONE';
}

// 순간적인 오인식 방지: 최근 N프레임 중 다수결로 확정
function smooth(rawType) {
  history.push(rawType);
  if (history.length > HISTORY_SIZE) history.shift();

  const counts = {};
  for (const t of history) counts[t] = (counts[t] || 0) + 1;

  const [topType, topCount] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];

  if (topCount >= MIN_VOTES) stableType = topType;

  return { type: stableType, confidence: (counts[stableType] || 0) / history.length };
}

// 최종 진입 함수: 매 프레임 이것만 호출하면 됨
// hands: [손1 landmarks, 손2 landmarks, ...] (없으면 빈 배열)
export function analyzeGestures(hands) {
  const handCount = hands ? hands.length : 0;
  let raw = 'NONE';

  if (handCount >= 2) {
    raw = recognizeTwoHandGesture(hands);
    if (raw === 'NONE') raw = recognizeGesture(hands[0]);
  } else {
    recognizeTwoHandGesture(hands); // 두 손 기준값 초기화용
    if (handCount === 1) raw = recognizeGesture(hands[0]);
  }

  const { type, confidence } = smooth(raw);

  // 공통 제스처 데이터 형식
  return {
    type, // 'POINT' | 'FIST' | 'OPEN_HAND' | 'PINCH' | 'VICTORY' | 'ZOOM_IN' | 'ZOOM_OUT' | 'NONE'
    confidence, // 0~1
    handCount,
    timestamp: Date.now(),
  };
}
