import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

/**
 * 실시간 손 관절 추적 클래스
 * (2단계: 왼손과 오른손 구분 및 최대 두 손 추적)
 */
export class HandTracker {
  constructor(videoElement, { numHands = 2, mirror = true } = {}) {
    this.video = videoElement
    this.numHands = numHands
    this.mirror = mirror

    this.handLandmarker = null
    this.stream = null
    this.isRunning = false
    this.lastVideoTime = -1
    this.rafId = null
    this.hands = []
  }

  async init() {
    const vision = await FilesetResolver.forVisionTasks(WASM_URL)
    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numHands: this.numHands,
      minHandDetectionConfidence: 0.3,
      minHandPresenceConfidence: 0.3,
      minTrackingConfidence: 0.3,
    })

    await this.startWebcam()
  }

  async startWebcam() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('이 브라우저는 웹캠(getUserMedia)을 지원하지 않습니다.')
    }

    this.stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        facingMode: 'user',
      },
      audio: false,
    })

    this.video.srcObject = this.stream
    Object.assign(this.video.style, {
      display: 'block',
      position: 'absolute',
      inset: '0',
      zIndex: '1',
      opacity: '1',
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      transform: this.mirror ? 'scaleX(-1)' : 'none',
    })

    await new Promise((resolve) => {
      if (this.video.readyState >= 2) {
        resolve()
        return
      }
      this.video.onloadeddata = () => resolve()
    })

    await this.video.play()
  }

  normalizeLandmarks(rawLandmarks) {
    return rawLandmarks.map((point) => ({
      x: this.mirror ? 1 - point.x : point.x,
      y: point.y,
      z: point.z,
    }))
  }

  parseHands(result) {
    const landmarksList = result.landmarks ?? []
    const handednessList = result.handednesses ?? []

    return landmarksList.map((rawLandmarks, index) => {
      const category = handednessList[index]?.[0]
      const rawLabel = category?.categoryName ?? 'Unknown'
      const handedness = this.mirror
        ? rawLabel === 'Left'
          ? 'Right'
          : rawLabel === 'Right'
            ? 'Left'
            : rawLabel
        : rawLabel

      return {
        handedness,
        score: category?.score ?? 0,
        landmarks: this.normalizeLandmarks(rawLandmarks),
      }
    })
  }

  start() {
    if (this.isRunning) return
    this.isRunning = true

    const detectLoop = () => {
      if (!this.isRunning) return

      if (this.handLandmarker && this.video.readyState >= 2) {
        if (this.video.currentTime !== this.lastVideoTime) {
          this.lastVideoTime = this.video.currentTime
          const result = this.handLandmarker.detectForVideo(this.video, performance.now())
          this.hands = this.parseHands(result)
        }
      }

      this.rafId = requestAnimationFrame(detectLoop)
    }

    this.rafId = requestAnimationFrame(detectLoop)
  }

  stop() {
    this.isRunning = false
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop())
      this.stream = null
    }
  }
}

export async function startHandTrackingTest() {
  if (typeof window !== 'undefined' && window._activeHandTracker) {
    window._activeHandTracker.stop()
  }

  const video = document.querySelector('#webcam')
  if (!video) {
    throw new Error('#webcam 요소를 찾을 수 없습니다.')
  }

  const tracker = new HandTracker(video)
  await tracker.init()
  tracker.start()

  if (typeof window !== 'undefined') {
    window._activeHandTracker = tracker
  }
  return tracker
}

if (typeof window !== 'undefined') {
  window.HandTracker = HandTracker
  window.startHandTrackingTest = startHandTrackingTest
}
