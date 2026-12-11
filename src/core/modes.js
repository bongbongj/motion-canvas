/**
 * 프로그램에서 동시에 하나만 활성화되는 그래픽 모드입니다.
 *
 * @author 정효림
 */
export const MODES = Object.freeze({
  LIGHT_DRAWING: 'light-drawing',
  PARTICLE_UNIVERSE: 'particle-universe',
  OBJECT_CONTROL: 'object-control',
})

export const MODE_LABELS = Object.freeze({
  [MODES.LIGHT_DRAWING]: 'Light Drawing',
  [MODES.PARTICLE_UNIVERSE]: 'Particle Universe',
  [MODES.OBJECT_CONTROL]: '3D Object',
})
