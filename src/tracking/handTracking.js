import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

/**
 * MediaPipe 손 관절 21개 연결선(뼈대) 인덱스 쌍
 */
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // 엄지
  [0, 5], [5, 6], [6, 7], [7, 8],       // 검지
  [5, 9], [9, 10], [10, 11], [11, 12],  // 중지
  [9, 13], [13, 14], [14, 15], [15, 16],// 약지
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20], // 소지 및 손바닥
]

/**
 * 실시간 손 관절 추적 클래스
 * (4단계: 손 사라짐 초기화 및 팀 공통 표준 데이터 반환)
 */
export class HandTracker {
  /**
   * @param {HTMLVideoElement} videoElement 웹캠 스트림을 표시할 video 요소
   * @param {object} [options]
   * @param {number} [options.numHands=2] 최대 인식 손 개수
   * @param {boolean} [options.mirror=true] 좌우 반전(거울 모드) 여부
   * @param {number} [options.smoothing=0.55] 좌표 흔들림 보정 강도 (0 ~ 0.95)
   * @param {HTMLCanvasElement|null} [options.overlayCanvas=null] 관절 연결선을 그릴 캔버스
   * @param {function|null} [options.onResults=null] 매 프레임 추적 결과를 전달받을 콜백
   */
  constructor(
    videoElement,
    {
      numHands = 2,
      mirror = true,
      smoothing = 0.55,
      overlayCanvas = null,
      onResults = null,
    } = {},
  ) {
    this.video = videoElement
    this.numHands = numHands
    this.mirror = mirror
    this.smoothing = Math.min(0.95, Math.max(0, smoothing))
    this.overlayCanvas = overlayCanvas
    this.onResults = typeof onResults === 'function' ? onResults : null

    this.handLandmarker = null
    this.stream = null
    this.isRunning = false
    this.lastVideoTime = -1
    this.rafId = null
    this.hands = []
    this.lastTimestamp = 0
    this.previousLandmarksByHand = new Map()
  }

  /**
   * MediaPipe HandLandmarker 모델을 초기화하고 웹캠을 연결합니다.
   */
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

  /**
   * 웹캠 권한을 요청하고 비디오 스트림을 연결합니다.
   */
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

  /**
   * 비디오 위에 관절 연결선을 그릴 투명 캔버스를 준비합니다.
   */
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

  /**
   * 거울 모드(좌우 반전)에 맞춰 좌표를 보정합니다.
   */
  normalizeLandmarks(rawLandmarks) {
    return rawLandmarks.map((point) => ({
      x: this.mirror ? 1 - point.x : point.x,
      y: point.y,
      z: point.z,
    }))
  }

  /**
   * 이전 프레임 좌표와 가중 평균(EMA)하여 손 떨림 노이즈를 보정합니다.
   */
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

  /**
   * 화면에서 손이 사라졌을 때 이전 좌표 버퍼와 캔버스 잔상을 즉시 초기화합니다.
   */
  resetTrackingState() {
    this.hands = []
    this.previousLandmarksByHand.clear()
    this.clearCanvas()
  }

  /**
   * 캔버스에 그려진 관절 연결선을 모두 지웁니다.
   */
  clearCanvas() {
    if (!this.overlayCanvas) return
    const ctx = this.overlayCanvas.getContext('2d')
    ctx?.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height)
  }

  /**
   * MediaPipe 결과를 바탕으로 왼손/오른손 구분 및 흔들림 보정된 좌표를 생성합니다.
   */
  parseHands(result) {
    const landmarksList = result.landmarks ?? []
    const handednessList = result.handednesses ?? []

    if (landmarksList.length === 0) {
      this.resetTrackingState()
      return []
    }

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

  /**
   * 다음 단계(제스처 인식 모듈)에서 바로 사용할 수 있는 팀 공통 표준 데이터를 반환합니다.
   */
  getTrackingData() {
    return {
      isTracking: this.isRunning,
      handCount: this.hands.length,
      hands: this.hands.map((hand) => ({
        handedness: hand.handedness,
        score: hand.score,
        landmarks: hand.landmarks,
        wrist: hand.landmarks[0] ?? null,
        thumbTip: hand.landmarks[4] ?? null,
        indexTip: hand.landmarks[8] ?? null,
      })),
      timestamp: this.lastTimestamp,
    }
  }

  /**
   * 캔버스에 손 관절 연결선(뼈대)과 21개 관절 점을 그립니다.
   */
  drawSkeleton() {
    if (!this.overlayCanvas) return

    if (this.hands.length === 0) {
      this.clearCanvas()
      return
    }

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

  /**
   * 매 프레임마다 손 좌표를 갱신하고 표준 데이터를 콜백으로 전달합니다.
   */
  start() {
    if (this.isRunning) return
    this.isRunning = true

    const detectLoop = () => {
      if (!this.isRunning) return

      if (this.handLandmarker && this.video.readyState >= 2) {
        if (this.video.currentTime !== this.lastVideoTime) {
          this.lastVideoTime = this.video.currentTime
          const now = performance.now()
          const result = this.handLandmarker.detectForVideo(this.video, now)
          this.lastTimestamp = now
          this.hands = this.parseHands(result)
          this.drawSkeleton()

          if (this.onResults) {
            this.onResults(this.getTrackingData())
          }
        }
      }

      this.rafId = requestAnimationFrame(detectLoop)
    }

    this.rafId = requestAnimationFrame(detectLoop)
  }

  /**
   * 추적을 중지하고 웹캠 및 내부 상태를 모두 초기화합니다.
   */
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
    this.video.pause()
    this.video.srcObject = null
    this.video.style.display = 'none'
    this.resetTrackingState()
  }
}

/**
 * 단독 테스트용 헬퍼: 표준 데이터 출력과 손 사라짐 초기화를 확인합니다.
 */
export async function startHandTrackingTest() {
  if (typeof window !== 'undefined' && window._activeHandTracker) {
    window._activeHandTracker.stop()
  }

  const video = document.querySelector('#webcam')
  if (!video) {
    throw new Error('#webcam 요소를 찾을 수 없습니다.')
  }

  let lastState = null
  const tracker = new HandTracker(video, {
    onResults: (data) => {
      if (data.handCount !== lastState) {
        lastState = data.handCount
        console.log('[HandTracker 표준 데이터]', data)
      }
    },
  })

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
