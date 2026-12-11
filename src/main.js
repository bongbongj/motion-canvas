import './styles/style.css'

import { createGestureData, GESTURES } from './core/gestureData.js'
import { createGestureDataFromTracking } from './core/gesturePipeline.js'
import { MODE_LABELS, MODES } from './core/modes.js'
import { ModeManager } from './core/modeManager.js'
import { createLightDrawing } from './effects/lightDrawing.js'
import { createObjectControl } from './effects/objectControl.js'
import { createParticleSystem } from './effects/particleSystem.js'
import { createMockGestureData } from './mocks/mockGesture.js'
import { HandTracker } from './tracking/handTracking.js'

/**
 * Motion Canvas의 입력과 그래픽 모드를 연결하는 공통 진입점입니다.
 *
 * @author 정효림
 */
const app = document.querySelector('#app')

if (!app) {
  throw new Error('앱을 표시할 #app 요소를 찾을 수 없습니다.')
}

app.innerHTML = `
  <div class="app-shell">
    <header class="app-header">
      <div>
        <p class="eyebrow">OPEN SOURCE SW · TERM PROJECT</p>
        <h1>Motion Canvas</h1>
      </div>
      <div class="status-group" aria-live="polite">
        <span id="status-dot" class="status-dot" aria-hidden="true"></span>
        <span id="input-status">가상 입력 사용 중</span>
      </div>
    </header>

    <main>
      <section class="stage" aria-labelledby="stage-title">
        <video id="webcam" class="webcam stage-layer" autoplay muted playsinline></video>
        <canvas id="hand-skeleton-canvas" class="stage-layer tracking-layer" aria-hidden="true"></canvas>
        <canvas id="light-canvas" class="stage-layer effect-layer" data-mode-layer="${MODES.LIGHT_DRAWING}" aria-label="빛의 궤적 출력 화면"></canvas>
        <canvas id="particle-canvas" class="stage-layer effect-layer" data-mode-layer="${MODES.PARTICLE_UNIVERSE}" aria-label="파티클 출력 화면"></canvas>
        <canvas id="object-canvas" class="stage-layer effect-layer" data-mode-layer="${MODES.OBJECT_CONTROL}" aria-label="3D 오브젝트 출력 화면"></canvas>
        <div id="input-pointer" class="input-pointer" aria-hidden="true"></div>

        <div class="stage-overlay">
          <div>
            <p class="stage-label">현재 모드</p>
            <h2 id="stage-title">${MODE_LABELS[MODES.LIGHT_DRAWING]}</h2>
          </div>
          <dl class="gesture-debug" aria-label="제스처 입력 데이터">
            <div>
              <dt>Gesture</dt>
              <dd id="gesture-value">${GESTURES.NONE}</dd>
            </div>
            <div>
              <dt>Hands</dt>
              <dd id="hand-count-value">0</dd>
            </div>
          </dl>
        </div>
      </section>

      <section class="control-panel" aria-label="모드 및 입력 제어">
        <div class="mode-control">
          <p class="control-title">모드 선택</p>
          <div class="mode-list" role="group" aria-label="아트 모드">
            ${Object.values(MODES)
              .map(
                (mode) => `
                  <button class="mode-button" type="button" data-mode="${mode}">
                    ${MODE_LABELS[mode]}
                  </button>
                `,
              )
              .join('')}
          </div>
        </div>

        <div class="input-control">
          <p class="control-title">입력 선택</p>
          <button id="input-toggle" class="secondary-button" type="button">
            웹캠 입력 시작
          </button>
        </div>
      </section>
    </main>

    <footer class="app-footer">
      <p>웹캠 → 손 추적 → 제스처 분류 → 선택된 그래픽 모드</p>
    </footer>
  </div>
`

const stageTitle = document.querySelector('#stage-title')
const gestureValue = document.querySelector('#gesture-value')
const handCountValue = document.querySelector('#hand-count-value')
const inputPointer = document.querySelector('#input-pointer')
const inputToggle = document.querySelector('#input-toggle')
const inputStatus = document.querySelector('#input-status')
const statusDot = document.querySelector('#status-dot')
const video = document.querySelector('#webcam')
const skeletonCanvas = document.querySelector('#hand-skeleton-canvas')
const lightCanvas = document.querySelector('#light-canvas')
const particleCanvas = document.querySelector('#particle-canvas')
const objectCanvas = document.querySelector('#object-canvas')
const modeButtons = [...document.querySelectorAll('[data-mode]')]
const effectLayers = [...document.querySelectorAll('[data-mode-layer]')]

const modeManager = new ModeManager({
  onModeChange: (mode) => {
    stageTitle.textContent = MODE_LABELS[mode]

    modeButtons.forEach((button) => {
      const isActive = button.dataset.mode === mode
      button.classList.toggle('is-active', isActive)
      button.setAttribute('aria-pressed', String(isActive))
    })

    effectLayers.forEach((layer) => {
      layer.classList.toggle('is-active', layer.dataset.modeLayer === mode)
    })
  },
})

modeManager.register(MODES.LIGHT_DRAWING, createLightDrawing(lightCanvas))
modeManager.register(MODES.PARTICLE_UNIVERSE, createParticleSystem(particleCanvas))
modeManager.register(MODES.OBJECT_CONTROL, createObjectControl({ canvas: objectCanvas }))

let isUsingMock = true
let isChangingInput = false
let handTracker = null
let currentGestureData = createGestureData()

modeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    modeManager.setMode(button.dataset.mode)
  })
})

function setInputStatus(message, state = 'ready') {
  inputStatus.textContent = message
  statusDot.dataset.state = state
}

function stopWebcamInput() {
  handTracker?.stop()
  handTracker = null
  isUsingMock = true
  currentGestureData = createGestureData()
  inputToggle.textContent = '웹캠 입력 시작'
  setInputStatus('가상 입력 사용 중')
}

async function startWebcamInput() {
  isChangingInput = true
  inputToggle.disabled = true
  setInputStatus('웹캠과 손 추적 모델 준비 중', 'loading')
  let tracker = null

  try {
    tracker = new HandTracker(video, {
      overlayCanvas: skeletonCanvas,
      onResults: (trackingData) => {
        currentGestureData = createGestureDataFromTracking(trackingData)
      },
    })

    await tracker.init()
    tracker.start()
    handTracker = tracker
    isUsingMock = false
    inputToggle.textContent = '가상 입력으로 전환'
    setInputStatus('웹캠 입력 사용 중')
  } catch (error) {
    console.error('웹캠 입력을 시작하지 못했습니다.', error)
    tracker?.stop()
    stopWebcamInput()
    setInputStatus('웹캠 오류 · 가상 입력 사용 중', 'error')
  } finally {
    isChangingInput = false
    inputToggle.disabled = false
  }
}

inputToggle.addEventListener('click', async () => {
  if (isChangingInput) {
    return
  }

  if (isUsingMock) {
    await startWebcamInput()
  } else {
    stopWebcamInput()
  }
})

function renderGestureData(gestureData) {
  gestureValue.textContent = gestureData.gesture
  handCountValue.textContent = String(gestureData.handCount)
  inputPointer.style.left = `${gestureData.position.x * 100}%`
  inputPointer.style.top = `${gestureData.position.y * 100}%`
  inputPointer.classList.toggle('is-visible', gestureData.handCount > 0)
}

function animate(timestamp) {
  if (isUsingMock) {
    currentGestureData = createMockGestureData(timestamp)
  }

  renderGestureData(currentGestureData)
  modeManager.update(currentGestureData)
  requestAnimationFrame(animate)
}

window.addEventListener('beforeunload', () => {
  handTracker?.stop()
  modeManager.destroy()
})

modeManager.setMode(MODES.LIGHT_DRAWING)
requestAnimationFrame(animate)
