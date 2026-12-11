import { GESTURES } from '../core/gestureData.js'

const COLOR_PALETTES = [
  ['#60a5fa', '#38bdf8', '#818cf8', '#c084fc', '#f472b6'], // 기본 오로라
  ['#fbbf24', '#f59e0b', '#fb7185', '#f43f5e', '#fde047'], // 선셋 골드
  ['#34d399', '#10b981', '#2dd4bf', '#06b6d4', '#a7f3d0'], // 에메랄드 민트
  ['#f472b6', '#e879f9', '#a855f7', '#6366f1', '#fda4af'], // 네온 핑크
]

/**
 * 4. 파티클 생성 및 제어 모듈
 * 목표 1: 화면에 기본 파티클을 생성하고 애니메이션을 적용합니다.
 * 목표 2: 손 위치에 따라 파티클이 이동하도록 구현합니다.
 * 목표 3: OPEN_HAND로 퍼짐, FIST로 모임, PINCH로 집중 효과를 구현합니다.
 * 목표 4: VICTORY로 색상을 변경하고 파티클 성능과 정리 기능을 개선합니다.
 */
export class ParticleSystem {
  constructor(canvas, options = {}) {
    this.canvas = canvas || document.querySelector('#particle-canvas')
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null
    this.particles = []
    this.isActive = false
    this.animationId = null
    this.particleCount = options.particleCount ?? 90
    this.paletteIndex = 0
    this.lastGesture = GESTURES.NONE
    this.target = { x: null, y: null }
  }

  #resizeCanvas() {
    if (!this.canvas) return
    const width = this.canvas.clientWidth || this.canvas.width || 800
    const height = this.canvas.clientHeight || this.canvas.height || 600
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width
      this.canvas.height = height
    }
  }

  #getCurrentPalette() {
    return COLOR_PALETTES[this.paletteIndex % COLOR_PALETTES.length]
  }

  #createParticle() {
    const width = this.canvas?.width || 800
    const height = this.canvas?.height || 600
    const palette = this.#getCurrentPalette()
    const colorIndex = Math.floor(Math.random() * palette.length)

    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
      radius: Math.random() * 2.8 + 1.8,
      alpha: Math.random() * 0.45 + 0.5,
      colorIndex,
      color: palette[colorIndex],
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

  cycleColorPalette() {
    this.paletteIndex = (this.paletteIndex + 1) % COLOR_PALETTES.length
    const palette = this.#getCurrentPalette()
    for (const p of this.particles) {
      p.color = palette[p.colorIndex % palette.length]
    }
  }

  activate() {
    if (!this.canvas || !this.ctx) return
    this.isActive = true
    this.lastGesture = GESTURES.NONE
    this.#resizeCanvas()
    if (this.particles.length === 0) {
      this.#initParticles()
    }
  }

  update(gestureData) {
    if (!this.isActive || !this.canvas || !this.ctx) return

    this.#resizeCanvas()

    const { width, height } = this.canvas
    this.ctx.clearRect(0, 0, width, height)

    const hasHand = Boolean(
      gestureData && gestureData.handCount > 0 && gestureData.position,
    )
    const gesture = hasHand
      ? (gestureData.gesture ?? GESTURES.NONE)
      : GESTURES.NONE

    // VICTORY 제스처 진입 시 1회 색상 테마 변경
    if (gesture === GESTURES.VICTORY && this.lastGesture !== GESTURES.VICTORY) {
      this.cycleColorPalette()
    }
    this.lastGesture = gesture

    if (hasHand) {
      this.target.x = gestureData.position.x * width
      this.target.y = gestureData.position.y * height
    } else {
      this.target.x = null
      this.target.y = null
    }

    const isPinch = gesture === GESTURES.PINCH

    for (const p of this.particles) {
      let currentRadius = p.radius

      if (hasHand && this.target.x !== null && this.target.y !== null) {
        if (gesture === GESTURES.OPEN_HAND) {
          p.orbitAngle += 0.015
          const destX = this.target.x + Math.cos(p.orbitAngle) * p.spreadRadius
          const destY = this.target.y + Math.sin(p.orbitAngle) * p.spreadRadius
          p.x += (destX - p.x) * (p.ease * 0.9)
          p.y += (destY - p.y) * (p.ease * 0.9)
        } else if (gesture === GESTURES.FIST) {
          p.orbitAngle += 0.05
          const gatherRadius = p.orbitRadius * 0.35
          const destX = this.target.x + Math.cos(p.orbitAngle) * gatherRadius
          const destY = this.target.y + Math.sin(p.orbitAngle) * gatherRadius
          p.x += (destX - p.x) * (p.ease * 1.4)
          p.y += (destY - p.y) * (p.ease * 1.4)
        } else if (isPinch) {
          p.orbitAngle += 0.1
          const focusRadius = 4
          const destX = this.target.x + Math.cos(p.orbitAngle) * focusRadius
          const destY = this.target.y + Math.sin(p.orbitAngle) * focusRadius
          p.x += (destX - p.x) * 0.18
          p.y += (destY - p.y) * 0.18
          currentRadius = p.radius * 1.35
        } else {
          p.orbitAngle += 0.03
          const destX = this.target.x + Math.cos(p.orbitAngle) * p.orbitRadius
          const destY = this.target.y + Math.sin(p.orbitAngle) * p.orbitRadius
          p.x += (destX - p.x) * p.ease
          p.y += (destY - p.y) * p.ease
        }
      } else {
        p.x += p.vx
        p.y += p.vy

        if (p.x < 0) {
          p.x = 0
          p.vx *= -1
        } else if (p.x > width) {
          p.x = width
          p.vx *= -1
        }

        if (p.y < 0) {
          p.y = 0
          p.vy *= -1
        } else if (p.y > height) {
          p.y = height
          p.vy *= -1
        }
      }

      // 외곽 글로우 레이어 (shadowBlur 대신 가벼운 반투명 원 렌더링으로 성능 최적화)
      this.ctx.globalAlpha = p.alpha * (isPinch ? 0.35 : 0.22)
      this.ctx.beginPath()
      this.ctx.arc(p.x, p.y, currentRadius * (isPinch ? 2.4 : 1.9), 0, Math.PI * 2)
      this.ctx.fillStyle = p.color
      this.ctx.fill()

      // 중심 코어 레이어
      this.ctx.globalAlpha = p.alpha
      this.ctx.beginPath()
      this.ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2)
      this.ctx.fill()
    }

    this.ctx.globalAlpha = 1
  }

  deactivate() {
    this.isActive = false
    this.lastGesture = GESTURES.NONE
    this.target.x = null
    this.target.y = null

    if (this.animationId) {
      cancelAnimationFrame(this.animationId)
      this.animationId = null
    }
    if (this.canvas && this.ctx) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    }
  }

  dispose() {
    this.deactivate()
    this.particles = []
    this.canvas = null
    this.ctx = null
  }
}

export function createParticleSystem(canvas, options) {
  return new ParticleSystem(canvas, options)
}
