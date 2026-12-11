/**
 * 팀 전체에서 사용하는 제스처 이름입니다.
 *
 * @author 정효림
 */
export const GESTURES = Object.freeze({
  PINCH: 'PINCH',
  POINT: 'POINT',
  FIST: 'FIST',
  OPEN_HAND: 'OPEN_HAND',
  VICTORY: 'VICTORY',
  ZOOM_IN: 'ZOOM_IN',
  ZOOM_OUT: 'ZOOM_OUT',
  NONE: 'NONE',
})

/**
 * @typedef {Object} Position
 * @property {number} x 0~1 범위로 정규화된 가로 좌표
 * @property {number} y 0~1 범위로 정규화된 세로 좌표
 * @property {number} z 손의 상대적인 깊이 좌표
 */

/**
 * @typedef {Object} GestureData
 * @property {string} gesture 인식된 제스처
 * @property {Position} position 대표 손 위치
 * @property {number|null} handDistance 두 손 사이 거리
 * @property {number} handCount 인식된 손 개수
 */

/**
 * 공통 제스처 데이터 객체를 생성합니다.
 *
 * @param {Partial<GestureData>} overrides 변경할 필드
 * @returns {GestureData} 공통 데이터 형식에 맞는 새 객체
 * @author 정효림
 */
export function createGestureData(overrides = {}) {
  const position = overrides.position ?? {}

  return {
    gesture: overrides.gesture ?? GESTURES.NONE,
    position: {
      x: position.x ?? 0.5,
      y: position.y ?? 0.5,
      z: position.z ?? 0,
    },
    handDistance: overrides.handDistance ?? null,
    handCount: overrides.handCount ?? 0,
  }
}
