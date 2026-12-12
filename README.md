# Motion Canvas

웹캠으로 손의 움직임을 인식하여 빛의 궤적, 파티클, 3D 오브젝트를 조작하는 브라우저 기반 인터랙티브 아트 프로젝트입니다.

## 기술 구성

- JavaScript
- Vite 8.4.2
- MediaPipe Tasks Vision 1.3.0
- Three.js 0.187.0

## 설치 및 실행

Node.js 20.19 이상 또는 22.12 이상이 필요합니다.

```bash
npm ci
npm run dev
```

배포용 빌드는 다음 명령으로 확인합니다.

```bash
npm run build
```

## 사용 방법

1. 화면 아래에서 `Light Drawing`, `Particle Universe`, `3D Object` 중 하나를 선택합니다.
2. 기본 가상 입력으로 모드별 동작을 먼저 확인합니다.
3. `웹캠 입력 시작`을 누르고 브라우저의 카메라 권한을 허용합니다.
4. 화면 오른쪽 위에서 인식된 제스처와 손 개수를 확인합니다.
5. 다시 가상 입력을 사용하려면 `가상 입력으로 전환`을 누릅니다.

웹캠 입력은 MediaPipe 손 추적 결과를 제스처 분석 모듈에 전달하고, 분석된 공통 데이터를 현재 선택된 그래픽 모드에만 전달합니다.

| 모드 | 주요 제스처 |
| --- | --- |
| Light Drawing | `POINT`로 그리기, `FIST`로 중단, `VICTORY`로 색상 변경 |
| Particle Universe | `OPEN_HAND`로 퍼짐, `FIST`로 모임, `PINCH`로 집중 |
| 3D Object | `PINCH`로 이동, `OPEN_HAND`로 회전, 두 손 거리로 크기 조절 |

## 데모 영상

| 기능 | 영상 |
| --- | --- |
| 3D 오브젝트 | [데모 영상 보기](docs/demos/3d-object.mp4) |
| 라이트 드로잉 | [데모 영상 보기](docs/demos/light-drawing.mp4) |
| 파티클 | [데모 영상 보기](docs/demos/particle.mp4) |

## 공통 데이터 형식

모든 그래픽 효과 모듈은 다음 형식의 데이터를 전달받습니다.

```js
{
  gesture: 'PINCH',
  position: { x: 0.5, y: 0.3, z: 0.1 },
  handDistance: null,
  handCount: 1,
}
```

지원하는 제스처 값은 `PINCH`, `POINT`, `FIST`, `OPEN_HAND`, `VICTORY`, `ZOOM_IN`, `ZOOM_OUT`, `NONE`입니다.

## 팀원 및 역할

| 팀원 | 역할 | 담당 파일 |
| --- | --- | --- |
| 정효림 | 팀장, 3D 오브젝트 조작, 전체코드 통합 및 프로그램 완성 | `src/effects/objectControl.js` |
| 이효주 | 실시간 손 추적 | `src/tracking/handTracking.js` |
| 윤지민 | 빛의 궤적 및 드로잉 | `src/effects/lightDrawing.js` |
| 김민경 | 파티클 생성 및 제어 | `src/effects/particleSystem.js` |
| 김윤지 | 손동작 인식 및 분류 | `src/gesture/gestureRecognition.js` |

각 효과 모듈은 `activate`, `update`, `deactivate` 메서드를 필요에 따라 구현하고 `ModeManager`에 등록합니다. 실제 손 인식 기능이 완성되기 전에는 `src/mocks/mockGesture.js`의 가상 데이터를 이용할 수 있습니다.

## 브랜치 및 협업 방식

1. 담당 기능 브랜치를 생성합니다.
2. 본인 계정으로 기능 단위 커밋을 남깁니다.
3. 원격 저장소에 브랜치를 푸시합니다.
4. `main` 브랜치를 대상으로 Pull Request를 생성합니다.
5. 팀장 검토 후 병합합니다.

## 참고 자료

- [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision)
- [Three.js](https://threejs.org/docs/)
- [Vite](https://vite.dev/guide/)
