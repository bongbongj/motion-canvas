import * as THREE from 'three'

import { GESTURES } from '../core/gestureData.js'

const OBJECT_STYLES = [
  {
    color: 0x7c6cff,
    emissive: 0x17103d,
    createGeometry: () => new THREE.SphereGeometry(1, 64, 64),
  },
  {
    color: 0x41d9ff,
    emissive: 0x063647,
    createGeometry: () => new THREE.TorusGeometry(0.85, 0.32, 32, 96),
  },
  {
    color: 0xff5db1,
    emissive: 0x4a0d2e,
    createGeometry: () => new THREE.IcosahedronGeometry(1.12, 2),
  },
]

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
  let objectStyleIndex = 0
  let previousGesture = GESTURES.NONE
  const targetPosition = new THREE.Vector3()
  const targetRotation = new THREE.Vector2()
  let targetScale = 1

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

    const initialStyle = OBJECT_STYLES[objectStyleIndex]
    const geometry = initialStyle.createGeometry()
    const material = new THREE.MeshStandardMaterial({
      color: initialStyle.color,
      emissive: initialStyle.emissive,
      emissiveIntensity: 0.45,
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

  function updatePosition(position) {
    const normalizedX = THREE.MathUtils.clamp(position.x, 0, 1)
    const normalizedY = THREE.MathUtils.clamp(position.y, 0, 1)
    const distance = camera.position.z - object.position.z
    const verticalFov = THREE.MathUtils.degToRad(camera.fov)
    const visibleHeight = 2 * Math.tan(verticalFov / 2) * distance
    const visibleWidth = visibleHeight * camera.aspect

    targetPosition.set(
      (normalizedX - 0.5) * visibleWidth,
      (0.5 - normalizedY) * visibleHeight,
      0,
    )
    object.position.lerp(targetPosition, 0.18)
  }

  function updateRotation(position) {
    const normalizedX = THREE.MathUtils.clamp(position.x, 0, 1)
    const normalizedY = THREE.MathUtils.clamp(position.y, 0, 1)

    targetRotation.set(
      (normalizedY - 0.5) * Math.PI,
      (normalizedX - 0.5) * Math.PI * 2,
    )

    object.rotation.x = THREE.MathUtils.lerp(object.rotation.x, targetRotation.x, 0.12)
    object.rotation.y = THREE.MathUtils.lerp(object.rotation.y, targetRotation.y, 0.12)
  }

  function updateScale(handDistance) {
    const distance = THREE.MathUtils.clamp(handDistance, 0.08, 0.8)
    targetScale = THREE.MathUtils.mapLinear(distance, 0.08, 0.8, 0.55, 2.2)
    const scale = THREE.MathUtils.lerp(object.scale.x, targetScale, 0.14)

    object.scale.setScalar(scale)
  }

  function changeObjectStyle() {
    objectStyleIndex = (objectStyleIndex + 1) % OBJECT_STYLES.length
    const nextStyle = OBJECT_STYLES[objectStyleIndex]
    const previousGeometry = object.geometry

    object.geometry = nextStyle.createGeometry()
    object.material.color.setHex(nextStyle.color)
    object.material.emissive.setHex(nextStyle.emissive)
    previousGeometry.dispose()
  }

  function activate() {
    if (!renderer) {
      initialize()
    }

    isActive = true
    canvas.classList.add('is-rendering-3d')
  }

  function update(gestureData) {
    if (!isActive) {
      return
    }

    resizeRenderer()

    if (gestureData.gesture === GESTURES.PINCH && gestureData.handCount > 0) {
      updatePosition(gestureData.position)
    }

    if (gestureData.gesture === GESTURES.OPEN_HAND && gestureData.handCount > 0) {
      updateRotation(gestureData.position)
    }

    if (gestureData.handCount >= 2 && Number.isFinite(gestureData.handDistance)) {
      updateScale(gestureData.handDistance)
    }

    if (
      gestureData.gesture === GESTURES.VICTORY &&
      previousGesture !== GESTURES.VICTORY
    ) {
      changeObjectStyle()
    }

    previousGesture = gestureData.gesture
    renderer.render(scene, camera)
  }

  function deactivate() {
    isActive = false
    previousGesture = GESTURES.NONE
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
