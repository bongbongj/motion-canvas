import { createGestureData, GESTURES } from '../core/gestureData.js'

const MOCK_GESTURES = [
  GESTURES.POINT,
  GESTURES.OPEN_HAND,
  GESTURES.FIST,
  GESTURES.PINCH,
  GESTURES.VICTORY,
]

/**
 * 실제 손 추적 모듈이 완성되기 전에 사용할 가상 데이터를 생성합니다.
 *
 * @param {number} timestamp requestAnimationFrame에서 전달된 시간
 * @returns {import('../core/gestureData.js').GestureData} 가상 제스처 데이터
 * @author 정효림
 */
export function createMockGestureData(timestamp = 0) {
  const seconds = timestamp / 1000
  const gestureIndex = Math.floor(seconds / 2) % MOCK_GESTURES.length

  return createGestureData({
    gesture: MOCK_GESTURES[gestureIndex],
    position: {
      x: 0.5 + Math.sin(seconds * 0.8) * 0.32,
      y: 0.5 + Math.cos(seconds * 1.1) * 0.28,
      z: Math.sin(seconds * 0.5) * 0.1,
    },
    handCount: 1,
  })
}
