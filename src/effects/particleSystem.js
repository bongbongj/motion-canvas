import { GESTURES } from '../core/gestureData.js'
import { createMockGestureData } from '../mocks/mockGesture.js'

/**
 * 4. 파티클 생성 및 제어 모듈
 * 목표 1: 화면에 기본 파티클을 생성하고 애니메이션을 적용합니다.
 * 목표 2: 손 위치에 따라 파티클이 이동하도록 구현합니다.
 * 목표 3: OPEN_HAND로 퍼짐, FIST로 모임, PINCH로 집중 효과를 구현합니다.
 */
export class ParticleSystem {
  constructor(canvas) {
    this.canvas = canvas || document.querySelector('#scene-canvas')
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null
    this.particles = []
    this.isActive = false
    this.animationId = null
    this.particleCount = 80
    this.target = { x: null, y: null }
  }

  #resizeCanvas() {
    if (!this.canvas) return
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) {
      this.canvas.width = rect.width
      this.canvas.height = rect.height
    }
  }

  #createParticle() {
    const width = this.canvas?.width || 800
    const height = this.canvas?.height || 600
    const colors = ['#60a5fa', '#38bdf8', '#818cf8', '#c084fc', '#f472b6']

    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
      radius: Math.random() * 3 + 2,
      alpha: Math.random() * 0.5 + 0.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      orbitAngle: Math.random() * Math.PI * 2,
      orbitRadius: Math.random() * 45 + 15,
      spreadRadius: Math.random() * 140 + 90,
      ease: Math.random() * 0.05 + 0.04,
    }
  }

  #initParticles() {
    this.particles = Array.from({ length: this.particleCount }, () =>
      this.#createParticle(),
    )
  }

  activate() {
    if (!this.canvas || !this.ctx) return
    this.isActive = true
    this.#resizeCanvas()
    if (this.particles.length === 0) {
      this.#initParticles()
    }
  }

  update(gestureData) {
    if (!this.isActive || !this.canvas || !this.ctx) return

    if (
      this.canvas.width !== this.canvas.clientWidth ||
      this.canvas.height !== this.canvas.clientHeight
    ) {
      this.#resizeCanvas()
    }

    const { width, height } = this.canvas
    this.ctx.clearRect(0, 0, width, height)

    const hasHand = gestureData && gestureData.handCount > 0 && gestureData.position
    const gesture = gestureData?.gesture ?? GESTURES.NONE

    if (hasHand) {
      this.target.x = gestureData.position.x * width
      this.target.y = gestureData.position.y * height
    } else {
      this.target.x = null
      this.target.y = null
    }

    for (const p of this.particles) {
      let currentRadius = p.radius

      if (hasHand && this.target.x !== null && this.target.y !== null) {
        if (gesture === GESTURES.OPEN_HAND) {
          // OPEN_HAND: 손 주변으로 넓게 퍼짐
          p.orbitAngle += 0.015
          const destX = this.target.x + Math.cos(p.orbitAngle) * p.spreadRadius
          const destY = this.target.y + Math.sin(p.orbitAngle) * p.spreadRadius
          p.x += (destX - p.x) * (p.ease * 0.9)
          p.y += (destY - p.y) * (p.ease * 0.9)
        } else if (gesture === GESTURES.FIST) {
          // FIST: 손 주변으로 조밀하게 모임
          p.orbitAngle += 0.05
          const gatherRadius = p.orbitRadius * 0.35
          const destX = this.target.x + Math.cos(p.orbitAngle) * gatherRadius
          const destY = this.target.y + Math.sin(p.orbitAngle) * gatherRadius
          p.x += (destX - p.x) * (p.ease * 1.4)
          p.y += (destY - p.y) * (p.ease * 1.4)
        } else if (gesture === GESTURES.PINCH) {
          // PINCH: 손 중심 한 점으로 강하게 집중
          p.orbitAngle += 0.1
          const focusRadius = 4
          const destX = this.target.x + Math.cos(p.orbitAngle) * focusRadius
          const destY = this.target.y + Math.sin(p.orbitAngle) * focusRadius
          p.x += (destX - p.x) * 0.18
          p.y += (destY - p.y) * 0.18
          currentRadius = p.radius * 1.3
        } else {
          // 기본 손 위치 추종
          p.orbitAngle += 0.03
          const destX = this.target.x + Math.cos(p.orbitAngle) * p.orbitRadius
          const destY = this.target.y + Math.sin(p.orbitAngle) * p.orbitRadius
          p.x += (destX - p.x) * p.ease
          p.y += (destY - p.y) * p.ease
        }
      } else {
        p.x += p.vx
        p.y += p.vy

        if (p.x < 0 || p.x > width) p.vx *= -1
        if (p.y < 0 || p.y > height) p.vy *= -1
      }

      this.ctx.save()
      this.ctx.globalAlpha = p.alpha
      this.ctx.beginPath()
      this.ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2)
      this.ctx.fillStyle = p.color
      this.ctx.shadowBlur = gesture === GESTURES.PINCH ? 18 : 12
      this.ctx.shadowColor = p.color
      this.ctx.fill()
      this.ctx.restore()
    }
  }

  deactivate() {
    this.isActive = false
    if (this.animationId) {
      cancelAnimationFrame(this.animationId)
      this.animationId = null
    }
    if (this.canvas && this.ctx) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    }
  }

  startStandaloneLoop() {
    this.activate()
    const loop = (timestamp) => {
      if (!this.isActive) return
      const mockData = createMockGestureData(timestamp)
      this.update(mockData)
      this.animationId = requestAnimationFrame(loop)
    }
    this.animationId = requestAnimationFrame(loop)
  }
}

export function createParticleSystem(canvas) {
  return new ParticleSystem(canvas)
}

const defaultCanvas = document.querySelector('#scene-canvas')
if (defaultCanvas) {
  const particleSystem = new ParticleSystem(defaultCanvas)
  particleSystem.startStandaloneLoop()
}