// 가이드 오버레이: 그리드, 수평계, 하단 안내 문구

const Guides = (() => {
  const gridEl = document.getElementById('grid');
  const gridBtn = document.getElementById('grid-toggle');
  const levelEl = document.getElementById('level');
  const levelLine = document.getElementById('level-line');
  const levelDeg = document.getElementById('level-deg');
  const levelBtn = document.getElementById('level-toggle');
  const hintEl = document.getElementById('hint');

  const DEFAULT_HINT = '구도를 잡고 셔터를 눌러보세요';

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
    levelBtn.textContent = '수평계';
    levelBtn.classList.toggle('on', levelOn);
  }

  levelBtn.addEventListener('click', () => {
    levelOn = !levelOn;
    localStorage.setItem('levelOn', levelOn);
    renderLevelBtn();
  });

  // 반환값: 안내 문구 (없으면 null)
  function updateLevel() {
    if (!levelOn) {
      levelEl.hidden = true;
      return null;
    }
    const up = Sensors.screenUp();
    if (!up) {
      levelEl.hidden = true;
      return Sensors.permission === 'denied' ? '기울기 센서 권한이 없어 수평계를 쓸 수 없어요' : null;
    }
    if (Math.hypot(up.x, up.y) < MIN_UPRIGHT) {
      levelEl.hidden = true; // 바닥을 내려다보는 중 → 수평선 개념이 없음
      return null;
    }

    // 화면 기준 기울기. 양수면 폰이 반시계 방향(왼쪽이 내려감)으로 기운 것
    let deg = (Math.atan2(up.x, up.y) * 180) / Math.PI;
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

    if (isLevel) return '수평 맞음 ✓';
    return deg > 0 ? '왼쪽을 살짝 올려보세요' : '오른쪽을 살짝 올려보세요';
  }

  // ---------- 안내 문구 ----------

  function setHint(text) {
    if (hintEl.textContent !== text) hintEl.textContent = text;
  }

  function tick() {
    const levelHint = updateLevel();
    setHint(levelHint || DEFAULT_HINT);
    requestAnimationFrame(tick);
  }

  renderGrid();
  renderLevelBtn();

  return {
    start() {
      requestAnimationFrame(tick);
    },
  };
})();
