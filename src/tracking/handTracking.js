import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
]

/**
 * 실시간 손 관절 추적 클래스
 * (3단계: 관절 연결선 표시 및 좌표 흔들림 보정)
 */
export class HandTracker {
  constructor(
    videoElement,
    { numHands = 2, mirror = true, smoothing = 0.55, overlayCanvas = null } = {},
  ) {
    this.video = videoElement
    this.numHands = numHands
    this.mirror = mirror
    this.smoothing = Math.min(0.95, Math.max(0, smoothing))
    this.overlayCanvas = overlayCanvas

    this.handLandmarker = null
    this.stream = null
    this.isRunning = false
    this.lastVideoTime = -1
    this.rafId = null
    this.hands = []
    this.previousLandmarksByHand = new Map()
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
    this.ensureOverlayCanvas()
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

  ensureOverlayCanvas() {
    if (this.overlayCanvas) return

    const parent = this.video.parentElement
    if (!parent) return

    let canvas = parent.querySelector('#hand-skeleton-canvas')
    if (!canvas) {
      canvas = document.createElement('canvas')
      canvas.id = 'hand-skeleton-canvas'
      Object.assign(canvas.style, {
        position: 'absolute',
        inset: '0',
        width: '100%',
        height: '100%',
        zIndex: '2',
        pointerEvents: 'none',
      })
      parent.appendChild(canvas)
    }
    this.overlayCanvas = canvas
  }

  normalizeLandmarks(rawLandmarks) {
    return rawLandmarks.map((point) => ({
      x: this.mirror ? 1 - point.x : point.x,
      y: point.y,
      z: point.z,
    }))
  }

  smoothLandmarks(handKey, currentLandmarks) {
    const prevLandmarks = this.previousLandmarksByHand.get(handKey)
    if (!prevLandmarks || this.smoothing === 0) {
      this.previousLandmarksByHand.set(handKey, currentLandmarks)
      return currentLandmarks
    }

    const alpha = 1 - this.smoothing
    const smoothed = currentLandmarks.map((point, i) => {
      const prev = prevLandmarks[i] ?? point
      return {
        x: prev.x + alpha * (point.x - prev.x),
        y: prev.y + alpha * (point.y - prev.y),
        z: prev.z + alpha * (point.z - prev.z),
      }
    })

    this.previousLandmarksByHand.set(handKey, smoothed)
    return smoothed
  }

  parseHands(result) {
    const landmarksList = result.landmarks ?? []
    const handednessList = result.handednesses ?? []
    const activeKeys = new Set()

    const parsed = landmarksList.map((rawLandmarks, index) => {
      const category = handednessList[index]?.[0]
      const rawLabel = category?.categoryName ?? 'Unknown'
      const handedness = this.mirror
        ? rawLabel === 'Left'
          ? 'Right'
          : rawLabel === 'Right'
            ? 'Left'
            : rawLabel
        : rawLabel

      const handKey = `${handedness}-${index}`
      activeKeys.add(handKey)

      const normalized = this.normalizeLandmarks(rawLandmarks)
      const landmarks = this.smoothLandmarks(handKey, normalized)

      return {
        handedness,
        score: category?.score ?? 0,
        landmarks,
      }
    })

    for (const key of this.previousLandmarksByHand.keys()) {
      if (!activeKeys.has(key)) {
        this.previousLandmarksByHand.delete(key)
      }
    }

    return parsed
  }

  drawSkeleton() {
    if (!this.overlayCanvas) return

    const rect = this.overlayCanvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return

    if (this.overlayCanvas.width !== Math.round(rect.width)) {
      this.overlayCanvas.width = Math.round(rect.width)
    }
    if (this.overlayCanvas.height !== Math.round(rect.height)) {
      this.overlayCanvas.height = Math.round(rect.height)
    }

    const ctx = this.overlayCanvas.getContext('2d')
    ctx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height)

    for (const hand of this.hands) {
      const isLeft = hand.handedness === 'Left'
      const lineColor = isLeft ? '#38bdf8' : '#4ade80'
      const jointColor = isLeft ? '#e0f2fe' : '#dcfce7'

      ctx.strokeStyle = lineColor
      ctx.lineWidth = 3
      ctx.lineCap = 'round'

      for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
        const start = hand.landmarks[startIdx]
        const end = hand.landmarks[endIdx]
        if (!start || !end) continue

        ctx.beginPath()
        ctx.moveTo(start.x * this.overlayCanvas.width, start.y * this.overlayCanvas.height)
        ctx.lineTo(end.x * this.overlayCanvas.width, end.y * this.overlayCanvas.height)
        ctx.stroke()
      }

      for (let i = 0; i < hand.landmarks.length; i += 1) {
        const pt = hand.landmarks[i]
        const x = pt.x * this.overlayCanvas.width
        const y = pt.y * this.overlayCanvas.height

        ctx.beginPath()
        ctx.arc(x, y, i === 8 || i === 4 ? 6 : 4, 0, Math.PI * 2)
        ctx.fillStyle = jointColor
        ctx.fill()
        ctx.strokeStyle = lineColor
        ctx.lineWidth = 2
        ctx.stroke()
      }
    }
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
          this.drawSkeleton()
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
    if (this.overlayCanvas) {
      const ctx = this.overlayCanvas.getContext('2d')
      ctx?.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height)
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