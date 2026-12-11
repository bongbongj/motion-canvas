import './styles/style.css'

import { createGestureData, GESTURES } from './core/gestureData.js'
import { MODE_LABELS, MODES } from './core/modes.js'
import { ModeManager } from './core/modeManager.js'
import { createObjectControl } from './effects/objectControl.js'
import { createMockGestureData } from './mocks/mockGesture.js'

/**
 * Motion Canvas 공통 진입점입니다.
 * 팀원별 효과 모듈은 ModeManager에 등록하여 연결합니다.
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
      <div class="status-group" aria-label="실행 상태">
        <span class="status-dot" aria-hidden="true"></span>
        <span id="input-status">가상 입력 사용 중</span>
      </div>
    </header>

    <main>
      <section class="stage" aria-labelledby="stage-title">
        <video id="webcam" class="webcam" autoplay muted playsinline></video>
        <canvas id="scene-canvas" aria-label="인터랙티브 아트 출력 화면"></canvas>
        <div id="mock-pointer" class="mock-pointer" aria-hidden="true"></div>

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
          <p class="control-title">개발용 입력</p>
          <button id="mock-toggle" class="secondary-button" type="button">
            가상 입력 일시정지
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
const mockPointer = document.querySelector('#mock-pointer')
const mockToggle = document.querySelector('#mock-toggle')
const sceneCanvas = document.querySelector('#scene-canvas')
const modeButtons = [...document.querySelectorAll('[data-mode]')]

const modeManager = new ModeManager({
  onModeChange: (mode) => {
    stageTitle.textContent = MODE_LABELS[mode]

    modeButtons.forEach((button) => {
      const isActive = button.dataset.mode === mode
      button.classList.toggle('is-active', isActive)
      button.setAttribute('aria-pressed', String(isActive))
    })
  },
})

const objectControl = createObjectControl({ canvas: sceneCanvas })
modeManager.register(MODES.OBJECT_CONTROL, objectControl)

let isMockRunning = true
let currentGestureData = createGestureData()

modeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    modeManager.setMode(button.dataset.mode)
  })
})

mockToggle.addEventListener('click', () => {
  isMockRunning = !isMockRunning
  mockToggle.textContent = isMockRunning ? '가상 입력 일시정지' : '가상 입력 다시 시작'

  if (!isMockRunning) {
    currentGestureData = createGestureData()
    renderGestureData(currentGestureData)
  }
})

function renderGestureData(gestureData) {
  gestureValue.textContent = gestureData.gesture
  handCountValue.textContent = String(gestureData.handCount)
  mockPointer.style.left = `${gestureData.position.x * 100}%`
  mockPointer.style.top = `${gestureData.position.y * 100}%`
  mockPointer.classList.toggle('is-visible', gestureData.handCount > 0)
}

function animate(timestamp) {
  if (isMockRunning) {
    currentGestureData = createMockGestureData(timestamp)
    renderGestureData(currentGestureData)
    modeManager.update(currentGestureData)
  }

  requestAnimationFrame(animate)
}

modeManager.setMode(MODES.LIGHT_DRAWING)
requestAnimationFrame(animate)
