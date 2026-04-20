// 사이니지 앱의 기본 데이터(슬라이드/티커/자동 전환 주기)
const signageData = {
  // 자동 슬라이드 전환 간격(ms)
  intervalMs: 6000,
  // 하단 티커에 순환 표시할 공지 목록
  tickerMessages: [
    "오늘 3층 회의실에서 14:00 전사 미팅이 진행됩니다.",
    "방문객은 안내 데스크에서 출입증을 발급받아 주세요.",
    "긴급 상황 발생 시 비상 대피 안내를 따라 이동해 주세요.",
  ],
  // 슬라이드 데이터 목록
  slides: [
    {
      // 슬라이드 제목
      title: "환영합니다",
      // 슬라이드 메시지
      message: "디지털 사이니지 시스템에 오신 것을 환영합니다.",
      // 슬라이드 하단 메타 정보
      meta: "로비 전광판",
      // 카드 배경 테마(그라디언트)
      theme: "linear-gradient(135deg, #164f73 0%, #10314a 100%)",
    },
    {
      title: "오늘의 일정",
      message: "09:30 데일리 스탠드업\n14:00 전사 미팅\n17:30 프로젝트 리뷰",
      meta: "업데이트: 인사팀",
      theme: "linear-gradient(135deg, #335b1e 0%, #1d3810 100%)",
      // 이미지 슬라이드 경로(프로젝트 상대 경로)
      imageSrc: "assets/images/signage-promo.svg",
    },
    {
      title: "안내 공지",
      message: "카페테리아 운영시간은 08:00 ~ 19:00 입니다.",
      meta: "문의: 총무팀 내선 1234",
      theme: "linear-gradient(135deg, #614116 0%, #3a250a 100%)",
    },
  ],
};

// DOM 요소 참조(슬라이드/티커/시간/컨트롤 버튼)
const slideContainer = document.getElementById("slide-container");
const tickerText = document.getElementById("ticker-text");
const currentDate = document.getElementById("current-date");
const currentTime = document.getElementById("current-time");
const prevBtn = document.getElementById("prev-btn");
const nextBtn = document.getElementById("next-btn");
const pauseBtn = document.getElementById("pause-btn");
const fullscreenBtn = document.getElementById("fullscreen-btn");

// 런타임 상태값
let currentSlideIndex = 0;
let tickerIndex = 0;
let autoplayTimerId = null;
let tickerTimerId = null;
let isPaused = false;
let fullscreenUiTimerId = null;
// 전체화면 UI 자동 숨김 지연시간(ms)
const FULLSCREEN_UI_HIDE_DELAY_MS = 2000;
// 폴더 이미지 자동 탐색 대상 경로
const IMAGE_DIRECTORY = "assets/images/";
// 자동 탐색 시 허용할 이미지 확장자
const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"];

// 현재 슬라이드가 assets/images 폴더 기반 이미지인지 확인
function isFolderImageSlide(slide) {
  if (!slide || !slide.imageSrc) {
    return false;
  }
  const normalized = String(slide.imageSrc).replaceAll("\\", "/").toLowerCase();
  return normalized.startsWith(IMAGE_DIRECTORY);
}

// 현재 인덱스의 슬라이드를 화면에 렌더링
function renderSlide() {
  // 현재 슬라이드 객체 조회
  const slide = signageData.slides[currentSlideIndex];

  // 폴더 이미지 슬라이드면 전용 레이아웃으로 렌더링
  if (isFolderImageSlide(slide)) {
    // 이미지 전용 모드로 전환하여 슬라이드 컨테이너 여백을 제거
    slideContainer.classList.add("folder-image-mode");
    slideContainer.innerHTML = `
      <article class="slide slide-image-only">
        <div class="slide-media-wrap">
          <img
            class="slide-image-plain"
            src="${escapeHtml(slide.imageSrc)}"
            alt="${escapeHtml(slide.title)}"
            loading="eager"
          />
        </div>
      </article>
    `;
    return;
  }

  // 일반 슬라이드는 기본 컨테이너 모드로 복귀
  slideContainer.classList.remove("folder-image-mode");

  // 일반 슬라이드에서 이미지가 있으면 이미지 블록 생성
  const imageBlock = slide.imageSrc
    ? `
      <div class="slide-media-wrap">
        <img
          class="slide-image"
          src="${escapeHtml(slide.imageSrc)}"
          alt="${escapeHtml(slide.title)}"
          loading="eager"
        />
      </div>
    `
    : "";

  // 일반 슬라이드 카드 템플릿 렌더링
  slideContainer.innerHTML = `
    <article class="slide" style="background: ${slide.theme}">
      <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
      ${imageBlock}
      <p class="slide-message">${escapeHtml(slide.message).replace(/\n/g, "<br>")}</p>
      <p class="slide-meta">${escapeHtml(slide.meta)}</p>
    </article>
  `;
}

// 경로가 허용 확장자 이미지인지 확인
function isImagePath(path) {
  const lowerPath = path.toLowerCase();
  return IMAGE_EXTENSIONS.some((extension) => lowerPath.endsWith(extension));
}

// 폴더에서 발견한 이미지 경로를 슬라이드 객체 형태로 변환
function buildImageSlide(imagePath) {
  // 파일명 추출(없으면 기본명 사용)
  const fileName = imagePath.split("/").pop() || "이미지";
  // 확장자 제거한 제목 생성
  const title = fileName.replace(/\.[^.]+$/, "");
  return {
    title: `${title} 안내`,
    message: "이미지 슬라이드",
    meta: imagePath,
    theme: "linear-gradient(135deg, #2f3745 0%, #1b2028 100%)",
    imageSrc: imagePath,
  };
}

// 디렉터리 인덱스 링크를 앱에서 쓸 상대 경로로 정규화
function normalizeRelativePath(href) {
  // 빈 링크는 빈 문자열 반환
  if (!href) {
    return "";
  }
  // 쿼리스트링/해시 제거
  const withoutQuery = href.split("?")[0].split("#")[0];
  // 윈도우 백슬래시를 슬래시로 통일
  const normalized = withoutQuery.replaceAll("\\", "/");
  // 절대 URL은 그대로 반환
  if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
    return normalized;
  }
  // 루트 기준(/) 경로는 맨 앞 슬래시 제거
  if (normalized.startsWith("/")) {
    return normalized.slice(1);
  }
  // 현재 경로 기준(./)은 접두어 제거
  if (normalized.startsWith("./")) {
    return normalized.slice(2);
  }
  // 그 외는 이미지 폴더 경로를 붙여 상대 경로 완성
  return `${IMAGE_DIRECTORY}${normalized}`;
}

// 이미지 폴더의 링크 목록을 읽어 이미지 경로 배열 반환
async function discoverImagesFromFolder() {
  try {
    // 디렉터리 URL 요청(디렉터리 인덱스가 노출되는 서버에서 동작)
    const response = await fetch(IMAGE_DIRECTORY);
    if (!response.ok) {
      return [];
    }

    // HTML 문서 파싱
    const html = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    // a 태그 href를 모두 수집 후 정규화/필터링
    const links = Array.from(doc.querySelectorAll("a"))
      .map((anchor) => anchor.getAttribute("href") || "")
      .map(normalizeRelativePath)
      .filter((path) => path.startsWith(IMAGE_DIRECTORY) && isImagePath(path));

    // 중복 제거 후 반환
    return [...new Set(links)];
  } catch (error) {
    // 파일 열기(file://) 또는 디렉터리 인덱스 비활성 서버에서는 실패 가능
    console.info("이미지 폴더 자동 탐색 불가:", error);
    return [];
  }
}

// 폴더에서 발견한 이미지를 기존 슬라이드 목록에 중복 없이 병합
async function syncSlidesWithFolderImages() {
  // 폴더 이미지 목록 탐색
  const discoveredImages = await discoverImagesFromFolder();
  if (!discoveredImages.length) {
    return;
  }

  // 기존 슬라이드의 imageSrc를 소문자 기준으로 집합화
  const existingImageSet = new Set(
    signageData.slides
      .map((slide) => slide.imageSrc)
      .filter(Boolean)
      .map((path) => path.toLowerCase()),
  );

  // 신규 이미지 경로만 골라 슬라이드 객체로 변환
  const newSlides = discoveredImages
    .filter((imagePath) => !existingImageSet.has(imagePath.toLowerCase()))
    .map(buildImageSlide);

  // 신규 슬라이드 일괄 추가
  signageData.slides.push(...newSlides);
}

// 다음 슬라이드로 이동하고 렌더링
function showNextSlide() {
  currentSlideIndex = (currentSlideIndex + 1) % signageData.slides.length;
  renderSlide();
}

// 이전 슬라이드로 이동하고 렌더링
function showPrevSlide() {
  currentSlideIndex =
    (currentSlideIndex - 1 + signageData.slides.length) %
    signageData.slides.length;
  renderSlide();
}

// 자동 재생 타이머 시작(기존 타이머는 정리)
function startAutoplay() {
  clearInterval(autoplayTimerId);
  autoplayTimerId = setInterval(showNextSlide, signageData.intervalMs);
}

// 자동 재생 타이머 중지
function stopAutoplay() {
  clearInterval(autoplayTimerId);
}

// 재생/일시정지 상태 토글
function togglePause() {
  // 상태 플래그 반전
  isPaused = !isPaused;
  if (isPaused) {
    // 일시정지 상태면 타이머 중지 + 버튼 상태 변경
    stopAutoplay();
    pauseBtn.textContent = "재생";
    pauseBtn.classList.add("paused");
    return;
  }

  // 재생 상태면 타이머 재시작 + 버튼 상태 복구
  startAutoplay();
  pauseBtn.textContent = "일시정지";
  pauseBtn.classList.remove("paused");
}

// 현재 티커 인덱스 문구를 하단에 렌더링
function renderTickerMessage() {
  tickerText.textContent = `공지: ${signageData.tickerMessages[tickerIndex]}`;
}

// 티커 자동 순환 시작(4초 간격)
function startTickerRotation() {
  // 초기 문구 즉시 렌더링
  renderTickerMessage();
  // 기존 타이머 정리 후 새 타이머 시작
  clearInterval(tickerTimerId);
  tickerTimerId = setInterval(() => {
    // 다음 티커로 순환
    tickerIndex = (tickerIndex + 1) % signageData.tickerMessages.length;
    renderTickerMessage();
  }, 4000);
}

// 상단 시계(날짜/시간) 갱신
function updateClock() {
  // 현재 시각 조회
  const now = new Date();
  // 날짜 포맷 요소 추출(YYYY-MM-DD)
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");

  // 시간 포맷 요소 추출(HH:mm:ss)
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  const sec = String(now.getSeconds()).padStart(2, "0");

  // DOM 반영
  currentDate.textContent = `${yyyy}-${mm}-${dd}`;
  currentTime.textContent = `${hh}:${min}:${sec}`;
}

// 전체화면 상태 토글
function toggleFullscreen() {
  // 전체화면이 아니면 진입
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch((error) => {
      console.error("전체화면 전환 실패:", error);
    });
    return;
  }

  // 이미 전체화면이면 종료
  document.exitFullscreen().catch((error) => {
    console.error("전체화면 종료 실패:", error);
  });
}

// 전체화면에서 UI를 잠시 표시 후 자동 숨김 처리
function showFullscreenUiTemporarily() {
  // 전체화면이 아니면 동작하지 않음
  if (!document.fullscreenElement) {
    return;
  }

  // 즉시 UI 보이기
  document.body.classList.remove("fullscreen-ui-hidden");
  // 기존 숨김 타이머 취소
  clearTimeout(fullscreenUiTimerId);
  // 지연 후 다시 숨김
  fullscreenUiTimerId = setTimeout(() => {
    if (document.fullscreenElement) {
      document.body.classList.add("fullscreen-ui-hidden");
    }
  }, FULLSCREEN_UI_HIDE_DELAY_MS);
}

// 브라우저 fullscreenchange 이벤트 핸들러
function handleFullscreenChange() {
  // 전체화면 여부 판별
  const isFullscreen = Boolean(document.fullscreenElement);
  // body 클래스에 전체화면 상태 반영
  document.body.classList.toggle("is-fullscreen", isFullscreen);

  // 기존 타이머 정리
  clearTimeout(fullscreenUiTimerId);
  if (!isFullscreen) {
    // 전체화면 해제 시 UI 숨김 클래스 제거
    document.body.classList.remove("fullscreen-ui-hidden");
    return;
  }

  // 전체화면 진입 직후 UI 잠시 표시
  showFullscreenUiTemporarily();
}

// 템플릿 문자열에 삽입되는 텍스트를 HTML 이스케이프
function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// 앱 초기화(폴더 이미지 동기화 + 초기 렌더링 + 타이머 시작)
async function bootstrapSignage() {
  // 폴더 이미지 자동 등록
  await syncSlidesWithFolderImages();

  // 표시할 슬라이드가 없으면 안내 문구 출력 후 종료
  if (!signageData.slides.length) {
    slideContainer.innerHTML = `<p class="slide-message">표시할 슬라이드가 없습니다.</p>`;
    return;
  }

  // 첫 슬라이드 렌더링
  renderSlide();
  // 슬라이드 자동 재생 시작
  startAutoplay();
  // 티커 자동 순환 시작
  startTickerRotation();
  // 시계 즉시 갱신
  updateClock();
  // 시계를 1초 주기로 갱신
  setInterval(updateClock, 1000);
}

// 이전 버튼 클릭 시 이전 슬라이드 이동
prevBtn.addEventListener("click", () => {
  showPrevSlide();
  // 재생 중이면 클릭 후 자동재생 타이머를 재시작
  if (!isPaused) {
    startAutoplay();
  }
});

// 다음 버튼 클릭 시 다음 슬라이드 이동
nextBtn.addEventListener("click", () => {
  showNextSlide();
  // 재생 중이면 클릭 후 자동재생 타이머를 재시작
  if (!isPaused) {
    startAutoplay();
  }
});

// 일시정지 버튼 클릭 핸들러
pauseBtn.addEventListener("click", togglePause);
// 전체화면 버튼 클릭 핸들러
fullscreenBtn.addEventListener("click", toggleFullscreen);
// 브라우저 전체화면 상태 변경 핸들러
document.addEventListener("fullscreenchange", handleFullscreenChange);
// 전체화면에서 마우스 이동 시 UI를 잠시 다시 보여줌
document.addEventListener("mousemove", () => {
  if (document.fullscreenElement) {
    showFullscreenUiTemporarily();
  }
});

// 키보드 단축키(좌/우/스페이스) 처리
document.addEventListener("keydown", (event) => {
  // 오른쪽 화살표: 다음 슬라이드
  if (event.key === "ArrowRight") {
    nextBtn.click();
  // 왼쪽 화살표: 이전 슬라이드
  } else if (event.key === "ArrowLeft") {
    prevBtn.click();
  // 스페이스: 재생/일시정지(페이지 스크롤 방지)
  } else if (event.key === " ") {
    event.preventDefault();
    pauseBtn.click();
  }
});

// 앱 부트스트랩 실행(실패 시 콘솔 로그)
bootstrapSignage().catch((error) => {
  console.error("사이니지 초기화 실패:", error);
});
