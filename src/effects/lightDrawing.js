const COLORS = ['#00e5ff', '#ff2bd6', '#39ff14', '#ffe600', '#ff6a00']
const MIN_WIDTH = 2
const MAX_WIDTH = 14
const MAX_SPEED = 2000
const SMOOTHING = 0.3
const COLOR_COOLDOWN = 500
const FADE_TIME = 2000
const FADE_MIN_STEP = 0.08
const CLEAR_HOLD = 1000

/**
 * 빛의 궤적 드로잉 모드를 생성합니다.
 *
 * @param {HTMLCanvasElement} canvas 빛의 궤적을 출력할 캔버스
 * @returns {{ activate: Function, update: Function, deactivate: Function }} 모드 제어 객체
 * @author 정효림
 */
export function createLightDrawing(canvas) {
  if (!canvas) {
    throw new Error('빛의 궤적을 출력할 캔버스가 필요합니다.')
  }

  let context = null
  let previousPoint = null
  let lineWidth = MAX_WIDTH
  let colorIndex = 0
  let color = COLORS[0]
  let lastGesture = 'NONE'
  let lastColorChange = 0
  let animationId = null
  let lastFrame = 0
  let fadeDebt = 0
  let lastDrawn = 0
  let isDirty = false
  let openHandSince = null
  let isOpenHandCleared = false

  function resizeCanvas() {
    const width = Math.max(Math.round(canvas.clientWidth), 1)
    const height = Math.max(Math.round(canvas.clientHeight), 1)

    if (canvas.width === width && canvas.height === height) {
      return
    }

    canvas.width = width
    canvas.height = height
    previousPoint = null
    isDirty = false
  }

  function clear() {
    if (!context) {
      return
    }

    context.clearRect(0, 0, canvas.width, canvas.height)
    previousPoint = null
    fadeDebt = 0
    isDirty = false
  }

  function handleKeyDown(event) {
    if (event.key.toLowerCase() === 'c') {
      clear()
    }
  }

  function fadeLoop(timestamp) {
    animationId = requestAnimationFrame(fadeLoop)
    const deltaTime = timestamp - lastFrame
    lastFrame = timestamp

    if (!isDirty) {
      return
    }

    fadeDebt += 1 - Math.pow(0.05, deltaTime / FADE_TIME)

    if (fadeDebt >= FADE_MIN_STEP) {
      context.save()
      context.globalCompositeOperation = 'destination-out'
      context.fillStyle = `rgba(0, 0, 0, ${fadeDebt})`
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.restore()
      fadeDebt = 0
    }

    if (timestamp - lastDrawn > FADE_TIME * 1.5) {
      clear()
    }
  }

  function drawSegment(startX, startY, endX, endY, width) {
    context.save()
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.shadowColor = color
    context.shadowBlur = width * 3
    context.strokeStyle = color
    context.lineWidth = width
    context.beginPath()
    context.moveTo(startX, startY)
    context.lineTo(endX, endY)
    context.stroke()

    context.shadowBlur = 0
    context.strokeStyle = '#ffffff'
    context.lineWidth = Math.max(width * 0.4, 1)
    context.beginPath()
    context.moveTo(startX, startY)
    context.lineTo(endX, endY)
    context.stroke()
    context.restore()

    isDirty = true
    lastDrawn = performance.now()
  }

  function activate() {
    context = canvas.getContext('2d')
    resizeCanvas()
    clear()

    lineWidth = MAX_WIDTH
    colorIndex = 0
    color = COLORS[0]
    lastGesture = 'NONE'
    lastColorChange = 0
    openHandSince = null
    isOpenHandCleared = false
    lastFrame = performance.now()

    window.addEventListener('keydown', handleKeyDown)
    animationId = requestAnimationFrame(fadeLoop)
  }

  function update(data) {
    if (!context) {
      return
    }

    resizeCanvas()

    if (!data?.position || data.handCount < 1) {
      previousPoint = null
      lastGesture = 'NONE'
      openHandSince = null
      isOpenHandCleared = false
      return
    }

    const gesture = data.gesture
    const now = performance.now()

    if (
      gesture === 'VICTORY' &&
      lastGesture !== 'VICTORY' &&
      now - lastColorChange > COLOR_COOLDOWN
    ) {
      colorIndex = (colorIndex + 1) % COLORS.length
      color = COLORS[colorIndex]
      lastColorChange = now
    }
    lastGesture = gesture

    if (gesture === 'OPEN_HAND') {
      openHandSince ??= now
      if (!isOpenHandCleared && now - openHandSince >= CLEAR_HOLD) {
        clear()
        isOpenHandCleared = true
      }
    } else {
      openHandSince = null
      isOpenHandCleared = false
    }

    if (gesture !== 'POINT') {
      previousPoint = null
      return
    }

    const x = data.position.x * canvas.width
    const y = data.position.y * canvas.height

    if (previousPoint) {
      const deltaTime = Math.max(now - previousPoint.timestamp, 1) / 1000
      const speed = Math.hypot(x - previousPoint.x, y - previousPoint.y) / deltaTime
      const ratio = Math.min(speed / MAX_SPEED, 1)
      const targetWidth = MAX_WIDTH - (MAX_WIDTH - MIN_WIDTH) * ratio
      lineWidth += (targetWidth - lineWidth) * SMOOTHING
      drawSegment(previousPoint.x, previousPoint.y, x, y, lineWidth)
    }

    previousPoint = { x, y, timestamp: now }
  }

  function deactivate() {
    if (animationId !== null) {
      cancelAnimationFrame(animationId)
    }

    animationId = null
    window.removeEventListener('keydown', handleKeyDown)
    clear()
    context = null
    previousPoint = null
  }

  return {
    activate,
    update,
    deactivate,
  }
}
