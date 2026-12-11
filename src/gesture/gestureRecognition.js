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

export function recognizeGesture(landmarks) {
  if (!landmarks || landmarks.length < 21) return 'NONE';

  const index = isFingerExtended(landmarks, FINGERS.index);
  const middle = isFingerExtended(landmarks, FINGERS.middle);
  const ring = isFingerExtended(landmarks, FINGERS.ring);
  const pinky = isFingerExtended(landmarks, FINGERS.pinky);

  if (index && !middle && !ring && !pinky) return 'POINT';
  if (!index && !middle && !ring && !pinky) return 'FIST';

  return 'NONE';
}