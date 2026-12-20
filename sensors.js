// 기울기 센서
// 폰의 기울기(각도)를 "진짜 위쪽이 폰 기준으로 어느 방향인지"를 나타내는 화살표(벡터)로 바꿔 둔다.
// 각도를 그대로 쓰면 폰을 세웠을 때 값이 갑자기 튀는 문제가 있어서, 벡터로 바꾼 뒤 부드럽게 평균 낸다.
// 2단계 수평계, 3단계 음식 각도 가이드에서 같이 쓴다.

const Sensors = (() => {
  // 기기 기준 좌표: x = 화면 오른쪽, y = 화면 위쪽, z = 화면에서 나를 향하는 쪽
  let up = null;
  let permission = 'unknown';
  const SMOOTHING = 0.15; // 0~1, 작을수록 부드럽지만 반응이 느려짐

  function onOrientation(e) {
    if (e.beta == null || e.gamma == null) return; // Mac처럼 센서가 없는 기기
    const b = (e.beta * Math.PI) / 180;
    const g = (e.gamma * Math.PI) / 180;
    const u = {
      x: -Math.sin(g) * Math.cos(b),
      y: Math.sin(b),
      z: Math.cos(g) * Math.cos(b),
    };
    if (!up) {
      up = u;
    } else {
      up.x += (u.x - up.x) * SMOOTHING;
      up.y += (u.y - up.y) * SMOOTHING;
      up.z += (u.z - up.z) * SMOOTHING;
    }
  }

  return {
    // 아이폰은 버튼을 누른 그 순간에 물어봐야 하므로, 시작하기 버튼에서 다른 await보다 먼저 부른다
    requestPermission() {
      const DOE = window.DeviceOrientationEvent;
      if (DOE && typeof DOE.requestPermission === 'function') {
        return DOE.requestPermission().then(
          (r) => (permission = r),
          () => (permission = 'denied')
        );
      }
      permission = 'granted'; // 권한을 묻지 않는 브라우저
      return Promise.resolve(permission);
    },

    start() {
      window.addEventListener('deviceorientation', onOrientation);
    },

    get permission() {
      return permission;
    },

    // 화면 기준 위쪽 방향 (x: 화면 오른쪽, y: 화면 위쪽, z: 화면 바깥쪽).
    // 화면이 가로로 돌아간 경우까지 반영한다. 센서 값이 아직 없으면 null.
    screenUp() {
      if (!up) return null;
      const deg = screen.orientation?.angle ?? window.orientation ?? 0;
      const a = (deg * Math.PI) / 180;
      const x = up.x * Math.cos(a) - up.y * Math.sin(a);
      const y = up.x * Math.sin(a) + up.y * Math.cos(a);
      const len = Math.hypot(x, y, up.z) || 1;
      return { x: x / len, y: y / len, z: up.z / len };
    },
  };
})();
