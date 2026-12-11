import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

/**
 * 실시간 손 관절 추적 클래스 (1단계: 웹캠 연결 및 21개 관절 좌표 출력)
 */
export class HandTracker {
  /**
   * @param {HTMLVideoElement} videoElement 웹캠 스트림을 표시할 video 요소
   */
  constructor(videoElement) {
    this.video = videoElement
    this.handLandmarker = null
    this.stream = null
    this.isRunning = false
    this.lastVideoTime = -1
    this.rafId = null
    this.landmarks = []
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
      numHands: 1,
    })

    await this.startWebcam()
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
   * 매 프레임마다 손 관절 21개 좌표를 추출하여 출력합니다.
   */
  start() {
    if (this.isRunning) return
    this.isRunning = true

    const detectLoop = () => {
      if (!this.isRunning) return

      if (this.handLandmarker && this.video.readyState >= 2) {
        if (this.video.currentTime !== this.lastVideoTime) {
          this.lastVideoTime = this.video.currentTime
          const result = this.handLandmarker.detectForVideo(this.video, performance.now())

          if (result.landmarks && result.landmarks.length > 0) {
            this.landmarks = result.landmarks[0]
            console.log('[HandTracker] 손 관절 21개 좌표:', this.landmarks)
          } else {
            this.landmarks = []
          }
        }
      }

      this.rafId = requestAnimationFrame(detectLoop)
    }

    this.rafId = requestAnimationFrame(detectLoop)
  }

  /**
   * 추적을 중지하고 웹캠 리소스를 정리합니다.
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
  }
}

/**
 * 단독 테스트용 헬퍼: 웹캠과 HandTracker를 즉시 실행합니다.
 */
export async function startHandTrackingTest() {
  const video = document.querySelector('#webcam')
  if (!video) {
    throw new Error('#webcam 요소를 찾을 수 없습니다.')
  }

  const tracker = new HandTracker(video)
  await tracker.init()
  tracker.start()
  return tracker
}

if (typeof window !== 'undefined') {
  window.HandTracker = HandTracker
  window.startHandTrackingTest = startHandTrackingTest
}