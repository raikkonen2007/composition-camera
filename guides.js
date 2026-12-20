// 가이드 오버레이: 모드(풍경/음식), 그리드, 수평계, 음식 각도, 탑뷰 버블, 하단 안내 문구

const Guides = (() => {
  const $ = (id) => document.getElementById(id);
  const gridEl = $('grid');
  const gridBtn = $('grid-toggle');
  const levelEl = $('level');
  const levelLine = $('level-line');
  const levelDeg = $('level-deg');
  const levelBtn = $('level-toggle');
  const modeBtns = document.querySelectorAll('#mode-switch button');
  const foodPanel = $('food-panel');
  const foodDeg = $('food-deg');
  const zoneEls = document.querySelectorAll('#food-panel .zone');
  const bubbleEl = $('bubble');
  const bubbleDot = $('bubble-dot');
  const hintEl = $('hint');

  const DEFAULT_HINT = '구도를 잡고 셔터를 눌러보세요';
  const toDeg = (rad) => (rad * 180) / Math.PI;

  // ---------- 모드 ----------

  let mode = localStorage.getItem('mode') === 'food' ? 'food' : 'landscape';

  function renderMode() {
    modeBtns.forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  }

  modeBtns.forEach((b) =>
    b.addEventListener('click', () => {
      mode = b.dataset.mode;
      localStorage.setItem('mode', mode);
      renderMode();
    })
  );

  // ---------- 그리드 ----------

  const GRIDS = {
    none: { label: '그리드 없음', lines: [] },
    thirds: { label: '삼분할', lines: [1 / 3, 2 / 3] },
    golden: { label: '황금비', lines: [0.382, 0.618] },
  };
  const GRID_ORDER = ['none', 'thirds', 'golden'];

  let gridMode = localStorage.getItem('gridMode') || 'thirds';
  if (!GRIDS[gridMode]) gridMode = 'thirds';

  function renderGrid() {
    gridEl.innerHTML = '';
    for (const p of GRIDS[gridMode].lines) {
      const v = document.createElement('div');
      v.className = 'grid-line v';
      v.style.left = p * 100 + '%';
      const h = document.createElement('div');
      h.className = 'grid-line h';
      h.style.top = p * 100 + '%';
      gridEl.append(v, h);
    }
    gridBtn.textContent = GRIDS[gridMode].label;
    gridBtn.classList.toggle('on', gridMode !== 'none');
  }

  gridBtn.addEventListener('click', () => {
    gridMode = GRID_ORDER[(GRID_ORDER.indexOf(gridMode) + 1) % GRID_ORDER.length];
    localStorage.setItem('gridMode', gridMode);
    renderGrid();
  });

  // ---------- 수평계 ----------

  let levelOn = localStorage.getItem('levelOn') !== 'false';
  let isLevel = false; // 초록 상태인지 (깜빡임 방지를 위해 들어갈 때·나올 때 기준을 다르게)
  const LEVEL_IN = 1.0;  // 이 각도 안으로 들어오면 초록
  const LEVEL_OUT = 1.5; // 이 각도 밖으로 나가야 다시 주황
  const MIN_UPRIGHT = 0.35; // 폰이 바닥과 거의 평행하면(약 20° 이내) 수평계를 숨김

  function renderLevelBtn() {
    levelBtn.classList.toggle('on', levelOn);
  }

  levelBtn.addEventListener('click', () => {
    levelOn = !levelOn;
    localStorage.setItem('levelOn', levelOn);
    renderLevelBtn();
  });

  // 반환값: { ok, hint } 또는 수평계를 안 보여주는 상황이면 null
  function updateLevel(up, allowed) {
    if (!allowed || !levelOn || !up || Math.hypot(up.x, up.y) < MIN_UPRIGHT) {
      levelEl.hidden = true;
      return null;
    }

    // 화면 기준 기울기. 양수면 폰이 반시계 방향(왼쪽이 내려감)으로 기운 것
    let deg = toDeg(Math.atan2(up.x, up.y));
    if (deg > 90) deg -= 180;
    else if (deg <= -90) deg += 180;

    const abs = Math.abs(deg);
    if (abs < LEVEL_IN) isLevel = true;
    else if (abs > LEVEL_OUT) isLevel = false;

    levelEl.hidden = false;
    levelEl.classList.toggle('ok', isLevel);
    // 초록이면 선을 딱 수평으로 붙여서 "맞았다"는 느낌을 줌
    levelLine.style.transform = `rotate(${isLevel ? 0 : deg}deg)`;
    levelDeg.textContent = isLevel ? '0°' : `${abs.toFixed(1)}°`;

    if (isLevel) return { ok: true, hint: '수평 맞음 ✓' };
    return { ok: false, hint: deg > 0 ? '왼쪽을 살짝 올려보세요' : '오른쪽을 살짝 올려보세요' };
  }

  // ---------- 음식 각도 ----------
  // 각도 = 카메라가 바로 아래(탑뷰)에서 얼마나 세워졌는지. 0° 탑뷰, 90° 정면(수평)

  const ZONES = {
    top: { label: '탑뷰', target: 0, tol: 3 },
    diag: { label: '45°', target: 45, tol: 5 },
    front: { label: '정면', target: 90, tol: 5 },
  };
  const ZONE_MARGIN = 3; // 구역 경계에서 왔다 갔다 하지 않도록 지금 구역을 3° 더 유지
  const OK_MARGIN = 1.5; // 초록이 된 뒤에는 허용 범위를 1.5° 넓혀서 깜빡임 방지
  let zone = 'diag';
  let zoneOk = false;

  function pickZone(angle) {
    const b1 = zone === 'top' ? 22.5 + ZONE_MARGIN : zone === 'diag' ? 22.5 - ZONE_MARGIN : 22.5;
    const b2 = zone === 'front' ? 67.5 - ZONE_MARGIN : zone === 'diag' ? 67.5 + ZONE_MARGIN : 67.5;
    return angle < b1 ? 'top' : angle < b2 ? 'diag' : 'front';
  }

  // 반환값: 안내 문구
  function updateFood(up) {
    const angle = toDeg(Math.acos(Math.max(-1, Math.min(1, up.z))));
    const next = pickZone(angle);
    if (next !== zone) {
      zone = next;
      zoneOk = false;
    }
    const z = ZONES[zone];
    const diff = angle - z.target;
    const tol = zoneOk ? z.tol + OK_MARGIN : z.tol;
    zoneOk = Math.abs(diff) <= tol;

    foodPanel.hidden = false;
    foodPanel.classList.toggle('ok', zoneOk);
    zoneEls.forEach((el) => el.classList.toggle('on', el.dataset.zone === zone));
    foodDeg.textContent = `${Math.round(angle)}°`;

    if (zone === 'top') {
      updateBubble(up);
      return zoneOk ? '탑뷰 맞음 ✓' : '버블을 가운데 원에 맞춰보세요';
    }
    bubbleEl.hidden = true;

    if (!zoneOk) {
      return diff < 0 ? `${z.label}까지 조금 더 세워보세요` : `${z.label}까지 조금 더 눕혀보세요`;
    }
    // 각도가 맞으면 다음으로 수평 안내
    const level = updateLevel(up, true);
    if (level && !level.ok) return level.hint;
    return `${z.label} 맞음 ✓`;
  }

  // ---------- 탑뷰 버블 ----------
  // 물방울 수평계처럼 버블이 높은 쪽으로 떠오름. 바깥 원 끝 = 10° 기울어짐

  const BUBBLE_RANGE_DEG = 10;
  const BUBBLE_RADIUS_PX = 60;

  function updateBubble(up) {
    const scale = BUBBLE_RADIUS_PX / Math.sin((BUBBLE_RANGE_DEG * Math.PI) / 180);
    let dx = up.x * scale;
    let dy = -up.y * scale; // 화면 좌표는 아래쪽이 +
    const r = Math.hypot(dx, dy);
    if (r > BUBBLE_RADIUS_PX) {
      dx *= BUBBLE_RADIUS_PX / r;
      dy *= BUBBLE_RADIUS_PX / r;
    }
    bubbleEl.hidden = false;
    bubbleEl.classList.toggle('ok', zoneOk);
    bubbleDot.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  // ---------- 매 프레임 갱신 ----------

  function setHint(text) {
    if (hintEl.textContent !== text) hintEl.textContent = text;
  }

  function tick() {
    const up = Sensors.screenUp();
    let hint = null;

    if (mode === 'food' && up) {
      hint = updateFood(up); // 수평계는 각도가 맞았을 때 안에서 처리
      if (zone === 'top' || !zoneOk) levelEl.hidden = true;
    } else {
      foodPanel.hidden = true;
      bubbleEl.hidden = true;
      hint = updateLevel(up, true)?.hint;
    }

    if (!up && Sensors.permission === 'denied') {
      hint = '기울기 센서 권한이 없어 수평계·각도 가이드를 쓸 수 없어요';
    }
    setHint(hint || DEFAULT_HINT);
    requestAnimationFrame(tick);
  }

  renderMode();
  renderGrid();
  renderLevelBtn();

  return {
    start() {
      requestAnimationFrame(tick);
    },
  };
})();
