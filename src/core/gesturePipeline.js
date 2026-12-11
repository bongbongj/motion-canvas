import {
  analyzeGestures,
  resetGestureRecognition,
} from '../gesture/gestureRecognition.js'
import { createGestureData, GESTURES } from './gestureData.js'

function getDistance(first, second) {
  if (!first || !second) {
    return null
  }

  return Math.hypot(
    first.x - second.x,
    first.y - second.y,
    (first.z ?? 0) - (second.z ?? 0),
  )
}

function getGesturePosition(gesture, landmarks) {
  if (!landmarks?.length) {
    return { x: 0.5, y: 0.5, z: 0 }
  }

  if (gesture === GESTURES.PINCH && landmarks[4] && landmarks[8]) {
    return {
      x: (landmarks[4].x + landmarks[8].x) / 2,
      y: (landmarks[4].y + landmarks[8].y) / 2,
      z: ((landmarks[4].z ?? 0) + (landmarks[8].z ?? 0)) / 2,
    }
  }

  if (gesture === GESTURES.POINT && landmarks[8]) {
    return landmarks[8]
  }

  return landmarks[9] ?? landmarks[0] ?? { x: 0.5, y: 0.5, z: 0 }
}

/**
 * 손 추적 결과와 제스처 분석 결과를 그래픽 모듈의 공통 데이터 형식으로 변환합니다.
 *
 * @param {object} trackingData HandTracker가 반환한 추적 데이터
 * @returns {import('./gestureData.js').GestureData} 그래픽 모듈 공통 입력 데이터
 * @author 정효림
 */
export function createGestureDataFromTracking(trackingData) {
  const trackedHands = trackingData?.hands ?? []
  const hands = trackedHands.map((hand) => hand.landmarks)

  if (hands.length === 0) {
    resetGestureRecognition()
    return createGestureData()
  }

  const analysis = analyzeGestures(hands)
  const gesture = analysis.type ?? GESTURES.NONE
  const position = getGesturePosition(gesture, hands[0])
  const handDistance =
    hands.length >= 2 ? getDistance(hands[0]?.[9], hands[1]?.[9]) : null

  return createGestureData({
    gesture,
    position,
    handDistance,
    handCount: hands.length,
  })
}
