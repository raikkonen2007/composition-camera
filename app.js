// 구도 가이드 카메라 - 1단계: 카메라 프리뷰, 셔터, 저장

const video = document.getElementById('preview');
const flash = document.getElementById('flash');
const hint = document.getElementById('hint');
const shutterBtn = document.getElementById('shutter');
const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start');
const startError = document.getElementById('start-error');
const review = document.getElementById('review');
const reviewImg = document.getElementById('review-img');
const retakeBtn = document.getElementById('retake');
const saveBtn = document.getElementById('save');

let stream = null;
let lastPhoto = null; // { file: File, url: string }

// ---------- 카메라 켜기 ----------

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('이 브라우저는 카메라를 지원하지 않아요.\nHTTPS 주소로 열었는지 확인해 주세요.');
  }

  stopCamera();
  stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: 'environment' }, // 후면 카메라 (없으면 아무 카메라)
      width: { ideal: 3840 },               // 가능한 한 높은 해상도 요청
      height: { ideal: 2160 },
    },
  });
  video.srcObject = stream;
  await video.play();
}

function stopCamera() {
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
}

function cameraErrorMessage(err) {
  switch (err?.name) {
    case 'NotAllowedError':
      return '카메라 권한이 거부됐어요.\n설정 > Safari > 카메라에서 "허용"으로 바꾼 뒤 다시 시도해 주세요.';
    case 'NotFoundError':
      return '사용할 수 있는 카메라를 찾지 못했어요.';
    case 'NotReadableError':
      return '다른 앱이 카메라를 쓰고 있어요. 그 앱을 닫고 다시 시도해 주세요.';
    default:
      return err?.message || String(err);
  }
}

startBtn.addEventListener('click', async () => {
  startError.textContent = '';
  startBtn.disabled = true;
  // 기울기 센서 권한은 탭한 직후에 요청해야 해서 카메라보다 먼저 부름
  const motionPermission = Sensors.requestPermission();
  try {
    await startCamera();
    await motionPermission;
    Sensors.start();
    Guides.start();
    startScreen.hidden = true;
  } catch (err) {
    startError.textContent = cameraErrorMessage(err);
  } finally {
    startBtn.disabled = false;
  }
});

// 앱을 잠깐 나갔다 오면 iOS가 카메라를 꺼버리므로 다시 켜기
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !startScreen.hidden) return;
  const track = stream?.getVideoTracks()[0];
  if (!track || track.readyState === 'ended' || video.paused) {
    try {
      await startCamera();
    } catch (err) {
      hint.textContent = '카메라를 다시 켜지 못했어요. 새로고침해 주세요.';
    }
  }
});

// ---------- 사진 찍기 ----------

// 화면에 보이는 영역만 잘라서 저장 (프리뷰는 object-fit: cover라 가장자리가 잘려 보임)
// → 화면에서 잡은 구도와 저장된 사진의 구도가 똑같아짐
function visibleCrop() {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const sw = video.clientWidth;
  const sh = video.clientHeight;
  const scale = Math.max(sw / vw, sh / vh);
  const cw = Math.round(sw / scale);
  const ch = Math.round(sh / scale);
  return { sx: Math.round((vw - cw) / 2), sy: Math.round((vh - ch) / 2), cw, ch };
}

function takePhoto() {
  if (!video.videoWidth) return;

  const { sx, sy, cw, ch } = visibleCrop();
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  canvas.getContext('2d').drawImage(video, sx, sy, cw, ch, 0, 0, cw, ch);

  // 번쩍 효과
  flash.classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => flash.classList.remove('on')));

  canvas.toBlob(
    (blob) => {
      if (!blob) return;
      if (lastPhoto) URL.revokeObjectURL(lastPhoto.url);
      const file = new File([blob], `photo-${timestamp()}.jpg`, { type: 'image/jpeg' });
      lastPhoto = { file, url: URL.createObjectURL(blob) };
      reviewImg.src = lastPhoto.url;
      review.hidden = false;
    },
    'image/jpeg',
    0.92
  );
}

function timestamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

shutterBtn.addEventListener('click', takePhoto);

// ---------- 저장 ----------

// 공유 시트는 버튼을 누른 바로 그 순간에 호출해야 iOS가 허락해 줌.
// 그래서 사진은 셔터 때 미리 만들어 두고, "저장" 버튼에서 바로 share를 부름.
saveBtn.addEventListener('click', async () => {
  if (!lastPhoto) return;
  const { file, url } = lastPhoto;

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      closeReview();
    } catch (err) {
      // 사용자가 공유 시트를 그냥 닫은 경우(AbortError)는 조용히 넘어감
      if (err.name !== 'AbortError') alert('저장하지 못했어요: ' + err.message);
    }
  } else {
    // 공유를 지원하지 않는 브라우저(예: Mac 크롬)에서는 파일로 다운로드
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    closeReview();
  }
});

retakeBtn.addEventListener('click', closeReview);

function closeReview() {
  review.hidden = true;
}
