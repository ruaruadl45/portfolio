// ========== 0. 설정값과 요소 ==========
const GITHUB_USER = 'ruaruadl45';
const FORMSPREE_ENDPOINT = 'https://formspree.io/f/myejlayy'; // 비우면 데모 모드
const SCROLL_TOP_POINT = 300; // 맨 위로 버튼이 나타나는 스크롤 위치(px)
const NAV_CHANGE_POINT = 60; // 헤더 배경이 바뀌는 스크롤 위치(px)
const REVEAL_THRESHOLD = 0.2; // 요소가 20% 보이면 나타난다
const TYPING_DELAY = 90; // 타이핑 한 글자 간격(ms)
const MODAL_MOTION_MS = 200; // 모달 페이드·살짝 올라오기 시간(ms)
const SWIPE_MIN = 40; // 터치로 이미지를 넘기는 최소 가로 이동 거리(px)
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const root = document.documentElement;
const header = document.querySelector('.header');
const hamburger = document.querySelector('.hamburger');
const navMenu = document.querySelector('.nav-menu');
const anchorLinks = document.querySelectorAll('a[href^="#"]');
const themeToggle = document.querySelector('.theme-toggle');
const scrollTopBtn = document.querySelector('.scroll-top');
const typing = document.querySelector('.typing');
const projectList = document.querySelector('.project-list');
const filters = document.querySelector('.filters');
const repoList = document.querySelector('.repo-list');
const modalBackdrop = document.querySelector('.modal-backdrop');
const modal = modalBackdrop.querySelector('.modal');
const modalBody = modalBackdrop.querySelector('.modal-body');
const modalClose = modalBackdrop.querySelector('.modal-close');
const form = document.querySelector('.contact-form');
const submitBtn = form.querySelector('button[type="submit"]');
const formStatus = form.querySelector('.form-status');

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
// '동작 줄이기'를 켠 사용자에게는 부드러운 스크롤 없이 바로 이동한다
const getScrollBehavior = () => (reducedMotion.matches ? 'auto' : 'smooth');

root.classList.add('js');

// ========== 1. 상태(state) ==========
// 페이지의 주요 화면 상태를 여기에 모은다. 바꿀 때는 setState를 쓴다.
// 상세 팝업에서만 쓰는 값(modalState, swipe)은 팝업 코드에 따로 둔다.
const state = {
  theme: localStorage.getItem('theme') || (systemDark.matches ? 'dark' : 'light'),
  menuOpen: false,
  scroll: { pastNav: false, pastTop: false },
  repos: { status: 'loading', items: [], filter: '전체', errorCode: null },
  form: { errors: { name: '', email: '', message: '' }, status: 'idle', sender: '' },
};

// 상태 바꾸기 → 그 상태를 그리는 함수 실행
const setState = (key, value) => {
  state[key] = typeof value === 'object' ? { ...state[key], ...value } : value;
  renderers[key]();
};

// ========== 2. 화면 그리기(render) ==========
const renderTheme = () => {
  root.dataset.theme = state.theme;
  const label = state.theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';
  themeToggle.setAttribute('aria-label', label);
  themeToggle.title = label; // 아이콘 버튼이라 마우스를 올리면 설명이 보이게
};

const renderMenu = () => {
  navMenu.classList.toggle('active', state.menuOpen);
  hamburger.setAttribute('aria-expanded', state.menuOpen);
  hamburger.setAttribute('aria-label', state.menuOpen ? '메뉴 닫기' : '메뉴 열기');
};

const renderScroll = () => {
  const { pastNav, pastTop } = state.scroll;
  header.classList.toggle('scrolled', pastNav || state.menuOpen);
  scrollTopBtn.classList.toggle('show', pastTop);
};

// 글자를 innerHTML에 넣기 전에 태그로 해석되지 않게 바꾼다
const escapeHtml = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const getLanguage = ({ language }) => language ?? '기타';

// 저장소 객체 하나 → 카드 HTML
const createRepoCard = (repo) => {
  const { name, description, html_url: url, stargazers_count: stars, pushed_at: pushedAt } = repo;
  const [date] = pushedAt.split('T');

  return `
    <article class="card reveal">
      <h4>${escapeHtml(name)}</h4>
      <p class="card-desc">${escapeHtml(description ?? '아직 설명이 없어요.')}</p>
      <p class="card-meta">
        <span>● ${escapeHtml(getLanguage(repo))}</span>
        <span>★ ${stars}</span>
        <span>${date}</span>
      </p>
      <a class="card-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">GitHub에서 보기 →</a>
    </article>`;
};

const createStatus = (image, alt, content) => `
  <div class="status">
    <img class="status-image" src="images/${image}" width="160" height="160" alt="${alt}">
    ${content}
  </div>`;

const renderFilters = () => {
  const { status, items, filter } = state.repos;

  if (status !== 'success') {
    filters.innerHTML = '';
    return;
  }

  const languages = ['전체', ...new Set(items.map(getLanguage))];
  filters.innerHTML = languages
    .map((language) => `
      <button type="button" class="filter-btn ${language === filter ? 'selected' : ''}"
        data-language="${escapeHtml(language)}" aria-pressed="${language === filter}">
        ${escapeHtml(language)}
      </button>`)
    .join('');
};

const renderRepos = () => {
  const { status, items, filter, errorCode } = state.repos;
  renderFilters();

  if (status === 'loading') {
    repoList.innerHTML = createStatus(
      'badger-walk.webp',
      '손을 흔들며 걸어오는 벌꿀오소리',
      '<div class="spinner" aria-hidden="true"></div><p>로딩 중... 저장소를 가지러 가고 있어요.</p>',
    );
  } else if (status === 'error') {
    const hint = errorCode === 403 ? '<p>요청 한도(시간당 60회)를 넘었을 수 있어요. 잠시 뒤에 다시 시도해 주세요.</p>' : '';
    repoList.innerHTML = createStatus(
      'badger-rope.webp',
      '밧줄을 물고 버티는 벌꿀오소리',
      `<p>프로젝트를 불러올 수 없습니다.</p>${hint}<button type="button" class="btn retry-btn">다시 시도</button>`,
    );
  } else if (status === 'empty') {
    repoList.innerHTML = createStatus(
      'badger-back.webp',
      '시큰둥하게 뒤돌아보는 벌꿀오소리',
      '<p>표시할 프로젝트가 없습니다.</p>',
    );
  } else {
    repoList.innerHTML = items
      .filter((repo) => filter === '전체' || getLanguage(repo) === filter)
      .map(createRepoCard)
      .join('');
    repoList.querySelectorAll('.reveal').forEach((card) => observer.observe(card));
  }
};

const renderForm = () => {
  const { errors, status, sender } = state.form;

  Object.entries(errors).forEach(([field, message]) => {
    const input = form.elements[field];
    const group = input.closest('.form-group');
    group.querySelector('.error-message').textContent = message;
    group.classList.toggle('invalid', message !== '');
    input.setAttribute('aria-invalid', message !== '');
    input.readOnly = status === 'sending';
  });

  const messages = {
    idle: '',
    sending: '보내는 중...',
    success: `${sender}님, 메시지를 보냈어요!`,
    demo: '입력 확인 완료! 다만 전송 설정 전(데모)이라 메일은 보내지 않았어요.',
    fail: '전송에 실패했어요. 잠시 뒤 다시 시도해 주세요.',
  };

  formStatus.textContent = messages[status];
  formStatus.classList.toggle('success', status === 'success' || status === 'demo');
  formStatus.classList.toggle('fail', status === 'fail');
  submitBtn.disabled = status === 'sending';
};

const renderers = {
  theme: renderTheme,
  menuOpen: () => {
    renderMenu();
    renderScroll(); // 메뉴가 열리면 헤더 배경도 함께 켠다
  },
  scroll: renderScroll,
  repos: renderRepos,
  form: renderForm,
};

// ========== 3. 스크롤 애니메이션 ==========
const observer = new IntersectionObserver((entries) => {
  entries.forEach(({ isIntersecting, target }) => {
    if (isIntersecting) {
      target.classList.add('show');
      observer.unobserve(target); // 한 번 나타나면 감시 끝
    }
  });
}, { threshold: REVEAL_THRESHOLD });

document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));

// ========== 4. 다크 모드 ==========
themeToggle.addEventListener('click', () => {
  setState('theme', state.theme === 'dark' ? 'light' : 'dark');
  localStorage.setItem('theme', state.theme);
});

// 직접 고른 적이 없으면 시스템 설정을 따라간다
systemDark.addEventListener('change', ({ matches }) => {
  if (!localStorage.getItem('theme')) setState('theme', matches ? 'dark' : 'light');
});

// ========== 5. 햄버거 메뉴 & 부드러운 스크롤 ==========
hamburger.addEventListener('click', () => {
  setState('menuOpen', !state.menuOpen);
});

anchorLinks.forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault(); // 순간이동하는 기본 동작 막기
    const target = document.querySelector(link.getAttribute('href'));
    setState('menuOpen', false);
    target.scrollIntoView({ behavior: getScrollBehavior() });
  });
});

// ========== 6. 스크롤에 따른 변화 ==========
const handleScroll = () => {
  const pastNav = window.scrollY >= NAV_CHANGE_POINT;
  const pastTop = window.scrollY >= SCROLL_TOP_POINT;

  // 값이 달라질 때만 다시 그린다
  if (pastNav !== state.scroll.pastNav || pastTop !== state.scroll.pastTop) {
    setState('scroll', { pastNav, pastTop });
  }
};

window.addEventListener('scroll', handleScroll);

scrollTopBtn.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: getScrollBehavior() });
});

// ========== 7. 타이핑 효과 ==========
const typeText = (text, index = 0) => {
  typing.textContent = text.slice(0, index);
  if (index < text.length) {
    setTimeout(() => typeText(text, index + 1), TYPING_DELAY);
  }
};

// ========== 8. 폼 유효성 검사 & 전송 ==========
// 문제가 있으면 에러 문구, 없으면 빈 문자열
const rules = {
  name: (value) => (value.trim() === '' ? '이름을 입력해 주세요.' : ''),
  email: (value) => {
    if (value.trim() === '') return '이메일을 입력해 주세요.';
    if (!EMAIL_PATTERN.test(value.trim())) return '이메일 형식이 맞지 않아요. 예) hello@example.com';
    return '';
  },
  message: (value) => (value.trim() === '' ? '메시지를 입력해 주세요.' : ''),
};

form.addEventListener('input', ({ target }) => {
  if (state.form.status === 'sending') return;
  const { name, value } = target;
  setState('form', {
    errors: { ...state.form.errors, [name]: rules[name](value) },
    status: 'idle',
  });
});

form.addEventListener('submit', async (event) => {
  event.preventDefault(); // 새로고침 막기
  if (state.form.status === 'sending') return;

  const errors = Object.fromEntries(
    Object.entries(rules).map(([field, check]) => [field, check(form.elements[field].value)]),
  );
  const invalidField = Object.keys(errors).find((field) => errors[field] !== '');

  if (invalidField) {
    setState('form', { errors, status: 'idle' });
    form.elements[invalidField].focus();
    return;
  }

  const sender = form.elements.name.value.trim();

  if (!FORMSPREE_ENDPOINT) {
    setState('form', { errors, status: 'demo', sender });
    form.reset();
    return;
  }

  const body = new FormData(form);
  setState('form', { errors, status: 'sending', sender });

  try {
    const response = await fetch(FORMSPREE_ENDPOINT, {
      method: 'POST',
      body,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`전송 실패: ${response.status}`);
    form.reset();
    setState('form', { status: 'success' });
  } catch (error) {
    console.error(error);
    setState('form', { status: 'fail' }); // 입력한 내용은 남겨 둔다
  }
});

// ========== 9. 프로젝트 카드 & 상세 모달 ==========
// 노출 순서와 내용이 정해진 프로젝트 3종. 글을 고칠 때는 여기만 바꾸면 된다.
const PROJECTS = [
  {
    id: 'study-tracker',
    title: '코디세이 학습 트래커',
    summary: '매일 누적된 출석 기록 및 학습 시간과 남은 목표를 한눈에 볼 수 있는 미니앱',
    tags: ['미니앱', '오프라인'],
    thumbnail: {
      src: 'images/study-tracker-1.webp',
      alt: '남은 디데이와 누적 학습 시간, 월 달력이 보이는 코디세이 학습 트래커 화면',
    },
    images: [
      {
        src: 'images/study-tracker-1.webp',
        alt: '남은 디데이 D-3, 누적 학습 시간 105시간 58분, 12월 학습 달력이 보이는 코디세이 학습 트래커 상단 화면',
      },
      {
        src: 'images/study-tracker-2.webp',
        alt: '날짜별 기록 보정 버튼, 예정 추가 인정 시간 온오프 스위치, 출석 시간 순위가 보이는 코디세이 학습 트래커 하단 화면',
      },
    ],
    intro: [
      '코디세이는 자기 주도 학습과 동료 학습이 함께하는 올인원 AI 교육입니다. 장학금 혜택이 있어 한 달 기준으로 충족해야 하는 교육장 학습 시간이 중요합니다.',
      '그런데 누적 학습 시간은 매번 사이트에 로그인해야만 확인할 수 있어 불편했습니다. 누적 출석 시간과 남은 목표, 이번 달 학습 현황을 한 화면에 모아 두고 싶어서 코디세이 학습 트래커를 만들었습니다.',
      '화면 위에는 목표 기한까지 남은 평일 디데이와 누적 학습 시간, 남은 시간이 표시됩니다. 아래 기준 월 달력에서는 날짜별 학습 시간을 한눈에 볼 수 있고, 달이 넘어가도 지난달 기록을 확인할 수 있습니다. 누적 기준일은 코디세이 장학금 지급 일정에 맞춰 정확한 누적·잔여 시간을 계산하도록 했습니다.',
      '또한 오늘 계획을 미리 반영해 총 예상 학습 시간을 확인하는 보정 기능과, 공지된 예정 일정별 누적 시간 예측 기능을 넣었습니다. 운영진이 인정해 준 추가 학습 시간은 배지로 표시해 적용 여부를 한눈에 확인할 수 있습니다.',
      '한 장의 웹페이지가 기기 안에 값을 저장하는 방식이라 서버 없이 바로 열리고, 인터넷이 없어도 기록이 남습니다. 지금도 매일 열어 보는, 가장 많이 쓰는 맞춤 앱입니다.',
    ],
    features: [
      '목표 기간까지 남은 평일 디데이, 누적 학습 시간, 남은 시간을 한 화면에 크게 표시',
      '코디세이 플랫폼 레이아웃을 기준으로 한 달력형 표시로 누적 학습 시간과 이전·이후 기록 확인',
      '누적 기준일을 해당 월 장학금 조건과 동일하게 설정해 정확한 목표 계산 지원',
      '함께 교육을 듣는 동기들과의 출석 시간 순위, 운영진 인정 추가 시간 배지와 기준 시각 표시',
      '날짜별 기록을 행사별 온오프 스위치나 시간 버튼, 직접 입력으로 보정해 예측',
      '서버 없이 기기 안에 값을 저장해 인터넷이 없어도 기록 유지',
      'AI 에이전트를 활용한 자동화 기능 연동',
    ],
    role: '기획과 요구사항 정리, 그리고 매일 쓰면서 발견한 불편을 개선하는 일을 맡았습니다. 사용 중 찾은 개선점을 정리해 방향을 잡았고, 구현은 AI 비서와 함께 진행했습니다. 실시간으로 바뀌는 시간은 비서가 사이트를 확인해 자동으로 채워 줍니다.',
    tech: ['HTML', 'CSS', 'JavaScript', 'LocalStorage', 'Offline'],
    note: '필요하신 분께는 HTML 파일과 Pickle 초대 링크를 보내 드립니다.',
  },
  {
    id: 'storage-app',
    title: '생활공작소',
    summary: '온라인 쇼핑몰·소규모 사업자의 상품 재고를 위치별로 관리하는 웹앱',
    tags: ['웹앱', 'Supabase'],
    thumbnail: {
      src: 'images/storage-app-1.webp',
      alt: '구역별 선반 평면도와 위치 코드가 보이는 창고 재고 웹앱 화면',
    },
    images: [
      {
        src: 'images/storage-app-1.webp',
        alt: '구역별 선반 평면도와 위치 코드 A-1-1, B-2-2 등이 보이는 창고 재고 웹앱의 전체 평면도 화면',
      },
      {
        src: 'images/storage-app-2.webp',
        alt: '위치 A-1-1의 품목·수량·포장 규격과 위치 이동 입력이 보이는 선반 상세 화면',
      },
      {
        src: 'images/storage-app-3.webp',
        alt: '앱 재고와 실사 수량을 나란히 비교해 다른 곳을 보여 주는 이중 확인 화면',
      },
    ],
    intro: [
      '온라인 쇼핑몰·소규모 사업자 창고에서 일할 때, 같은 상품도 사람마다 부르는 이름이 달라 위치를 찾기 어렵고 재고 수량도 실제와 자주 어긋났습니다. 라벨 코드를 눈으로 읽고 기억에 의존해 찾다 보니 하루에도 몇 번씩 위치를 물어야 했습니다. 이 문제를 위치 코드 하나로 정리해 현장 스마트폰에서 바로 확인하도록 만들었습니다.',
      '창고 안을 구역·열·층으로 나눠 위치 코드를 붙이고(예: A-1-1), 그 구조를 그대로 평면도로 그렸습니다. 평면도 탭에서는 전체 선반이 한눈에 들어오고, 위치를 누르면 해당 칸의 품목·수량·포장 규격과 주의 사항이 함께 보입니다. 상품 이름·분류·메모·포장 규격으로 검색할 수 있고 빈 칸은 화면에서 숨깁니다.',
      '상품 등록 화면에서는 사진을 올리면 코드와 수량을 읽어 자동으로 채워 주고, 같은 위치에 여러 줄을 한 번에 등록할 수 있습니다. "이중 확인" 탭은 앱 재고와 현장에서 센 실제 수량을 나란히 비교해 차이가 나는 곳을 보여 주며, 누가 언제 무엇을 얼마나 바꿨는지도 기록으로 남습니다.',
      '기술적으로는 Cloudflare Pages에 올린 웹앱과 Supabase(Postgres·Auth·RLS)를 사용했습니다. 읽기는 공용 비밀번호로 열고, 수량을 바꾸는 쓰기는 로그인한 사용자만 가능하도록 제한했으며, 변경 기록은 DB 트리거로 남깁니다. 사진에서 코드를 읽는 기능은 브라우저에서 동작하는 OCR(PaddleOCR ONNX)로 구현했고, 시트 원본과 어긋나지 않도록 파이썬 스크립트로 주기적 백업을 연동했습니다.',
    ],
    features: [
      '구역·열·층 위치 코드와 평면도로 전체 선반 한눈에 확인',
      '위치 선택 시 해당 칸의 품목·수량·포장 규격·주의 사항 표시',
      '상품 이름·분류·메모·포장 규격 검색 및 빈 칸 숨기기',
      '사진에서 코드·수량을 읽어 채우는 등록 화면과 한 위치 다중 행 일괄 등록',
      '위치 이동: 수량 이동 및 "A-1-1 → B-2-2" 형태 이동 이력 기록',
      '이중 확인: 앱 재고와 현장 실사 수량을 나란히 비교해 차이 표시',
      '변경 주체·시각·수량 변동 이력 자동 기록',
    ],
    role: '현장에서 직접 쓰는 사람으로서 요구사항 정리와 설계를 맡았습니다. 위치 코드 체계와 현장에서 손이 덜 가는 탭 구성을 정하고, 실제 사용 중 드러난 불편을 계속 개선했습니다. 구현과 배포는 AI 비서와 함께 진행했고, 매일 현장에서 사용하며 검수했습니다.',
    tech: ['Cloudflare Pages', 'Supabase', 'Postgres · Auth · RLS', 'PaddleOCR ONNX', 'Python'],
    note: '필요하신 분께는 문의 시 데모/구현 구조를 안내해 드립니다.',
  },
  {
    id: 'stitchly',
    title: 'STITCHLY',
    summary: '손뜨개 도안을 픽셀 그림으로 편집하고 코·단 단위로 진행을 체크하는 앱',
    tags: ['미니앱', '오프라인'],
    thumbnail: {
      src: 'images/stitchly-1.webp',
      alt: '리본 고양이 픽셀 도안과 그리기 도구, 진행 체크 카드가 보이는 STITCHLY 화면',
    },
    images: [
      {
        src: 'images/stitchly-1.webp',
        alt: '리본 고양이 픽셀 도안과 평면뜨기 진행 체크 0%가 보이는 STITCHLY 화면',
      },
      {
        src: 'images/stitchly-2.webp',
        alt: '원통뜨기로 전환해 18단·진행률 35%를 체크한 STITCHLY 화면',
      },
    ],
    intro: [
      '뜨개를 하다 보면 만들고 싶은 그림이 있어도 도안으로 옮기기가 번거롭습니다. 사진을 픽셀 도안으로 바꾸려면 별도 프로그램을 거쳐야 하고, 뜨는 동안에는 종이 도안에 줄을 그어 가며 한 코씩 따라가야 합니다. 이 두 과정을 한 화면에서 해결하려고 STITCHLY를 만들었습니다.',
      '사진을 넣고 도안 크기를 고르면 픽셀 도안으로 변환됩니다. 원하는 그림이 없으면 그리기 도구(색칠·기호·지우기, 최대 40단계 되돌리기)로 직접 칸을 그릴 수 있고, 상하·좌우 반전, 여백 추가·초기화, ×1.5·×2배 확대도 지원합니다.',
      '뜨개 정석 흐름에 맞춰 시작점을 하단 우측(BR)으로 고정하고 코·단 번호를 상시 표시했습니다. 평면뜨기(홀수단 ← · 짝수단 →)와 원통뜨기(모든 단 ←)를 원클릭 토글로 전환하며 진행률을 체크할 수 있고, 7개 기능 카드는 아코디언 접기·펼치기와 드래그 앤 드롭 순서 변경이 가능합니다.',
      '한 장의 웹페이지가 기기 안에 값을 저장하는 방식이라 별도 서버 없이 바로 열리고, 인터넷이 없어도 도안을 확인할 수 있습니다. 공유는 초대로 이뤄지며 진행 체크는 사용자별로 섞이지 않게 분리됩니다.',
    ],
    features: [
      '사진 업로드 및 도안 크기 선택 시 픽셀 도안 자동 변환',
      '그리기 도구: 색칠·기호·지우기, 최대 40단계 되돌리기',
      '상하·좌우 반전, 여백 추가·초기화, ×1.5·×2배 확대',
      '뜨개 정석 흐름에 맞춘 시작점 하단 우측(BR) 고정 및 코·단 번호 상시 표시',
      '평면뜨기(홀수단 ← · 짝수단 →)와 원통뜨기(모든 단 ←) 원클릭 전환 및 진행률 체크',
      '7개 기능 카드 아코디언 접기·펼치기 및 드래그 앤 드롭 순서 변경',
      '내 도안 보관함 저장 및 사진 기반 새 도안 생성',
    ],
    role: '무엇을 만들지 정하고, 실제로 뜨개하는 사람 입장에서 필요한 기능을 하나씩 정리했습니다. 직접 써 보며 불편한 점을 찾아 수정 방향을 잡았고, 완성된 화면과 동작을 검수했습니다. 구현은 AI 비서와 함께 했으며 지금도 사용하면서 계속 다듬고 있습니다.',
    tech: ['HTML', 'CSS', 'JavaScript', 'LocalStorage', 'Offline'],
    note: '필요하신 분께는 HTML 파일과 Pickle 초대 링크를 보내 드립니다.',
  },
];

// 프로젝트 하나 → 카드 HTML (<article> 안에서 카드 전체가 눌리는 <button>)
const createCard = (project, index) => `
  <article class="project-item">
  <button type="button" class="card project-card reveal" data-index="${index}" aria-haspopup="dialog">
    <span class="card-thumb">
      <img src="${project.thumbnail.src}" alt="${escapeHtml(project.thumbnail.alt)}" loading="lazy">
    </span>
    <span class="card-title">${escapeHtml(project.title)}</span>
    <span class="card-desc">${escapeHtml(project.summary)}</span>
    <span class="card-tags">${project.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}</span>
    <span class="card-link">자세히 보기 →</span>
  </button>
  </article>`;

const renderProjects = () => {
  projectList.innerHTML = PROJECTS.map(createCard).join('');
  projectList.querySelectorAll('.reveal').forEach((card) => observer.observe(card));
};

// 방향 화살표 아이콘
const chevron = (direction) => {
  const path = direction === 'prev' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7';
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
};

// 캡처 뷰어: 슬라이드 + 좌우 버튼 + 인디케이터 점
const createViewer = (project) => {
  const slides = project.images
    .map(
      (image, i) => `
      <a class="viewer-slide" href="${image.src}" target="_blank" rel="noopener noreferrer"
         aria-label="${escapeHtml(project.title)} 이미지 ${i + 1} 크게 보기 (새 창)">
        <img src="${image.src}" alt="${escapeHtml(image.alt)}" draggable="false">
      </a>`,
    )
    .join('');

  const dots = project.images
    .map(
      (_, i) =>
        `<button type="button" class="viewer-dot" data-slide="${i}" aria-label="${i + 1}번째 이미지"${i === 0 ? ' aria-current="true"' : ''}></button>`,
    )
    .join('');

  return `
    <div class="viewer">
      <div class="viewer-frame">
        <div class="viewer-track">${slides}</div>
        <button type="button" class="viewer-nav prev" aria-label="이전 이미지">${chevron('prev')}</button>
        <button type="button" class="viewer-nav next" aria-label="다음 이미지">${chevron('next')}</button>
      </div>
      <div class="viewer-dots" role="group" aria-label="이미지 선택">${dots}</div>
      <p class="sr-only" aria-live="polite" data-viewer-status></p>
    </div>`;
};

// 프로젝트 하나 → 모달 본문 HTML (내용 순서: 뷰어 → 제목 → 소개 → 주요 기능 → 내 역할 → 기술 → 안내)
const createModalContent = (project) => `
  ${createViewer(project)}
  <h3 class="modal-title" id="modal-title">${escapeHtml(project.title)}</h3>
  <p class="modal-lede">${escapeHtml(project.summary)}</p>
  <div class="modal-intro">
    ${project.intro.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}
  </div>
  <h4 class="modal-label">주요 기능</h4>
  <ul class="modal-features">
    ${project.features.map((feature) => `<li>${escapeHtml(feature)}</li>`).join('')}
  </ul>
  <h4 class="modal-label">내 역할</h4>
  <p class="modal-role">${escapeHtml(project.role)}</p>
  <h4 class="modal-label">기술</h4>
  <ul class="tech-tags">
    ${project.tech.map((tech) => `<li class="tag">${escapeHtml(tech)}</li>`).join('')}
  </ul>
  <div class="modal-note">
    <span class="modal-note-text">
      <svg class="modal-note-yarn" viewBox="0 0 38 22" width="26" height="15" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
        <circle cx="10.2" cy="11" r="8.6" fill="currentColor"/>
        <path d="M 16.5 16.8 C 20.0 18.0, 24.4 16.4, 25.4 12.6 C 26.0 10.1, 23.0 9.6, 22.4 12.1 C 21.7 14.9, 26.4 17.8, 33.8 16.0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/>
      </svg>
      <span>${escapeHtml(project.note)}</span>
    </span>
    <a class="modal-contact" href="#contact">연락하기 →</a>
  </div>`;

// 모달 상태: 지금 열린 프로젝트와 이미지 번호, 닫은 뒤 돌아갈 카드
const modalState = { projectIndex: null, slide: 0, lastFocused: null };
let closeTimer = null;
let swipe = null; // 터치 스와이프 추적

const updateViewer = () => {
  const project = PROJECTS[modalState.projectIndex];
  if (!project) return;
  const total = project.images.length;

  modalBody.querySelector('.viewer-track').style.transform = `translateX(-${modalState.slide * 100}%)`;
  modalBody.querySelectorAll('.viewer-dot').forEach((dot, i) => {
    if (i === modalState.slide) dot.setAttribute('aria-current', 'true');
    else dot.removeAttribute('aria-current');
  });
  modalBody.querySelector('.viewer-nav.prev').disabled = modalState.slide === 0;
  modalBody.querySelector('.viewer-nav.next').disabled = modalState.slide === total - 1;
  modalBody.querySelector('[data-viewer-status]').textContent =
    `${project.title} 이미지 ${modalState.slide + 1} / ${total}`;
};

const goToSlide = (index) => {
  const project = PROJECTS[modalState.projectIndex];
  if (!project) return;
  const nextSlide = Math.min(Math.max(index, 0), project.images.length - 1);
  if (nextSlide === modalState.slide) return;
  modalState.slide = nextSlide;
  updateViewer();
};

const openModal = (index, trigger) => {
  clearTimeout(closeTimer); // 닫히는 중에 다시 열었으면 그 예약을 취소
  modalState.projectIndex = index;
  modalState.slide = 0;
  modalState.lastFocused = trigger;

  modalBody.innerHTML = createModalContent(PROJECTS[index]);
  modalBackdrop.hidden = false;
  modalBody.scrollTop = 0; // 화면에 붙은 뒤에 되돌려야 맨 위부터 보인다
  document.body.classList.add('modal-open'); // 뒷배경 스크롤 잠금
  updateViewer();
  modal.focus({ preventScroll: true }); // 모달로 포커스 이동

  // display가 바뀐 다음 프레임에 open을 붙여야 200ms 전환이 재생된다
  requestAnimationFrame(() => requestAnimationFrame(() => modalBackdrop.classList.add('open')));
};

const closeModal = () => {
  if (modalBackdrop.hidden || !modalBackdrop.classList.contains('open')) return;
  modalBackdrop.classList.remove('open');
  document.body.classList.remove('modal-open');

  const trigger = modalState.lastFocused;
  modalState.projectIndex = null;
  modalState.lastFocused = null;

  const finish = () => {
    if (modalBackdrop.classList.contains('open')) return; // 그사이 다시 열렸으면 그대로 둔다
    modalBody.innerHTML = '';
    modalBody.scrollTop = 0;
    modalBackdrop.hidden = true;
    if (trigger) trigger.focus({ preventScroll: true }); // 눌렀던 카드로 포커스 복귀
  };

  if (reducedMotion.matches) finish();
  else closeTimer = setTimeout(finish, MODAL_MOTION_MS);
};

// 카드 클릭 → 모달 열기 (카드는 나중에 생기므로 부모에 맡긴다)
projectList.addEventListener('click', (event) => {
  const card = event.target.closest('.project-card');
  if (!card) return;
  openModal(Number(card.dataset.index), card);
});

modalClose.addEventListener('click', closeModal);

// 배경(스크림)을 누르면 닫기
modalBackdrop.addEventListener('click', (event) => {
  if (event.target === modalBackdrop) closeModal();
});

// 모달 안의 버튼: 이전·다음 이미지, 인디케이터 점, 연락하기
modalBody.addEventListener('click', (event) => {
  const navPrev = event.target.closest('.viewer-nav.prev');
  const navNext = event.target.closest('.viewer-nav.next');
  const dot = event.target.closest('.viewer-dot');
  const contact = event.target.closest('.modal-contact');

  if (navPrev) goToSlide(modalState.slide - 1);
  else if (navNext) goToSlide(modalState.slide + 1);
  else if (dot) goToSlide(Number(dot.dataset.slide));
  else if (contact) {
    event.preventDefault();
    const target = document.querySelector('#contact');
    closeModal();
    // 모달이 닫히며 스크롤 잠금이 풀린 뒤에 이동한다
    setTimeout(() => {
      target.scrollIntoView({ behavior: getScrollBehavior() });
    }, MODAL_MOTION_MS + 20);
  }
});

// 터치 스와이프: 가로로 40px 이상 밀면 이전·다음 이미지
modalBody.addEventListener('touchstart', (event) => {
  if (!event.target.closest('.viewer-frame')) return;
  const touch = event.touches[0];
  swipe = { x: touch.clientX, y: touch.clientY, axis: null };
}, { passive: true });

modalBody.addEventListener('touchmove', (event) => {
  if (!swipe) return;
  const touch = event.touches[0];
  const dx = touch.clientX - swipe.x;
  const dy = touch.clientY - swipe.y;
  if (!swipe.axis && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
    swipe.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; // 세로 스크롤인지 가로 스와이프인지 한 번만 정한다
  }
}, { passive: true });

modalBody.addEventListener('touchend', (event) => {
  if (!swipe) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - swipe.x;
  if (swipe.axis === 'x' && Math.abs(dx) >= SWIPE_MIN) {
    goToSlide(modalState.slide + (dx < 0 ? 1 : -1));
  }
  swipe = null;
}, { passive: true });

modalBody.addEventListener('touchcancel', () => { swipe = null; }, { passive: true });

// 키보드: Esc 닫기, 좌우 화살표 이미지 넘기기, Tab은 모달 안에서만 돌게
const getFocusable = () => [...modal.querySelectorAll('button:not([disabled]), a[href]')];

document.addEventListener('keydown', (event) => {
  if (modalBackdrop.hidden || !modalBackdrop.classList.contains('open')) return;

  if (event.key === 'Escape') {
    event.preventDefault();
    closeModal();
  } else if (event.key === 'ArrowLeft') {
    goToSlide(modalState.slide - 1);
  } else if (event.key === 'ArrowRight') {
    goToSlide(modalState.slide + 1);
  } else if (event.key === 'Tab') {
    const items = getFocusable();
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];

    if (event.shiftKey && (document.activeElement === first || document.activeElement === modal)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});

// ========== 10. GitHub 저장소 불러오기 ==========
const fetchRepos = async () => {
  setState('repos', { status: 'loading', errorCode: null });

  try {
    const url = `https://api.github.com/users/${GITHUB_USER}/repos?sort=updated&per_page=100`;
    const response = await fetch(url);

    // fetch는 403, 404를 실패로 치지 않으므로 직접 확인한다
    if (!response.ok) {
      setState('repos', { errorCode: response.status });
      throw new Error(`요청 실패: ${response.status}`);
    }

    const data = await response.json();
    const items = data.filter((repo) => !repo.fork); // 포크한 저장소 제외
    setState('repos', { status: items.length === 0 ? 'empty' : 'success', items, filter: '전체' });
  } catch (error) {
    console.error(error);
    setState('repos', { status: 'error' });
  }
};

// 버튼은 나중에 생기므로 항상 있는 부모에 이벤트를 건다(이벤트 위임)
repoList.addEventListener('click', ({ target }) => {
  if (target.closest('.retry-btn')) fetchRepos();
});

filters.addEventListener('click', ({ target }) => {
  const button = target.closest('.filter-btn');
  if (!button) return;
  const { language } = button.dataset;
  setState('repos', { filter: language });
  filters.querySelector('.selected').focus(); // 다시 그려도 키보드 위치 유지
});

// ========== 11. 첫 실행 ==========
renderTheme();
handleScroll();
if (!reducedMotion.matches) typeText(typing.textContent);
renderProjects();
fetchRepos();
