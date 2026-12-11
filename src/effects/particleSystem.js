/**
 * 4. 파티클 생성 및 제어 모듈
 * 목표 1: 화면에 기본 파티클을 생성하고 애니메이션을 적용합니다.
 */
export class ParticleSystem {
  constructor(canvas) {
    this.canvas = canvas || document.querySelector('#scene-canvas')
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null
    this.particles = []
    this.isActive = false
    this.animationId = null
    this.particleCount = 80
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

  update() {
    if (!this.isActive || !this.canvas || !this.ctx) return

    if (
      this.canvas.width !== this.canvas.clientWidth ||
      this.canvas.height !== this.canvas.clientHeight
    ) {
      this.#resizeCanvas()
    }

    const { width, height } = this.canvas
    this.ctx.clearRect(0, 0, width, height)

    for (const p of this.particles) {
      p.x += p.vx
      p.y += p.vy

      if (p.x < 0 || p.x > width) p.vx *= -1
      if (p.y < 0 || p.y > height) p.vy *= -1

      this.ctx.save()
      this.ctx.globalAlpha = p.alpha
      this.ctx.beginPath()
      this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2)
      this.ctx.fillStyle = p.color
      this.ctx.shadowBlur = 12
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
    const loop = () => {
      if (!this.isActive) return
      this.update()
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