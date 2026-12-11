import { MODE_LABELS, MODES } from './modes.js'

/**
 * 모드별 효과 모듈을 등록하고 하나의 모드만 실행되도록 관리합니다.
 * 각 효과 모듈은 필요에 따라 activate, update, deactivate 메서드를 구현합니다.
 *
 * @author 정효림
 */
export class ModeManager {
  #activeMode = null
  #controllers = new Map()
  #onModeChange

  constructor({ onModeChange } = {}) {
    this.#onModeChange = onModeChange
  }

  get activeMode() {
    return this.#activeMode
  }

  register(mode, controller) {
    this.#validateMode(mode)
    this.#controllers.set(mode, controller)
  }

  setMode(mode) {
    this.#validateMode(mode)

    if (this.#activeMode === mode) {
      return
    }

    this.#controllers.get(this.#activeMode)?.deactivate?.()
    this.#activeMode = mode
    this.#controllers.get(this.#activeMode)?.activate?.()
    this.#onModeChange?.(mode)
  }

  update(gestureData) {
    this.#controllers.get(this.#activeMode)?.update?.(gestureData)
  }

  destroy() {
    for (const controller of this.#controllers.values()) {
      if (controller.destroy) {
        controller.destroy()
      } else if (controller.dispose) {
        controller.dispose()
      } else {
        controller.deactivate?.()
      }
    }

    this.#controllers.clear()
    this.#activeMode = null
  }

  #validateMode(mode) {
    if (!Object.values(MODES).includes(mode)) {
      throw new Error(`지원하지 않는 모드입니다: ${MODE_LABELS[mode] ?? mode}`)
    }
  }
}
