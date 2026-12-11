import * as THREE from 'three'

/**
 * 3D 오브젝트 모드를 생성합니다.
 *
 * @param {{ canvas: HTMLCanvasElement }} options 3D 장면을 출력할 캔버스
 * @returns {{ activate: Function, update: Function, deactivate: Function, destroy: Function }} 모드 제어 객체
 * @author 정효림
 */
export function createObjectControl({ canvas }) {
  if (!canvas) {
    throw new Error('3D 장면을 출력할 캔버스가 필요합니다.')
  }

  let scene = null
  let camera = null
  let renderer = null
  let object = null
  let isActive = false

  function initialize() {
    scene = new THREE.Scene()

    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100)
    camera.position.set(0, 0, 5)

    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)

    const ambientLight = new THREE.AmbientLight(0xffffff, 1.4)
    const mainLight = new THREE.DirectionalLight(0x9adfff, 3.2)
    const rimLight = new THREE.DirectionalLight(0xa66cff, 2.4)

    mainLight.position.set(3, 4, 5)
    rimLight.position.set(-4, -2, 3)
    scene.add(ambientLight, mainLight, rimLight)

    const geometry = new THREE.SphereGeometry(1, 64, 64)
    const material = new THREE.MeshStandardMaterial({
      color: 0x7c6cff,
      metalness: 0.35,
      roughness: 0.2,
    })

    object = new THREE.Mesh(geometry, material)
    scene.add(object)
  }

  function resizeRenderer() {
    const width = Math.max(canvas.clientWidth, 1)
    const height = Math.max(canvas.clientHeight, 1)
    const pixelRatio = renderer.getPixelRatio()
    const needsResize =
      canvas.width !== Math.floor(width * pixelRatio) ||
      canvas.height !== Math.floor(height * pixelRatio)

    if (!needsResize) {
      return
    }

    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  function activate() {
    if (!renderer) {
      initialize()
    }

    isActive = true
    canvas.classList.add('is-rendering-3d')
  }

  function update() {
    if (!isActive) {
      return
    }

    resizeRenderer()
    object.rotation.y += 0.004
    renderer.render(scene, camera)
  }

  function deactivate() {
    isActive = false
    canvas.classList.remove('is-rendering-3d')
    renderer?.clear()
  }

  function destroy() {
    deactivate()
    object?.geometry.dispose()
    object?.material.dispose()
    renderer?.dispose()

    scene = null
    camera = null
    renderer = null
    object = null
  }

  return {
    activate,
    update,
    deactivate,
    destroy,
  }
}
