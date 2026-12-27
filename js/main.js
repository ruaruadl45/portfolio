// ========== 0. 설정값과 요소 ==========
const GITHUB_USER = 'ruaruadl45';
const FORMSPREE_ENDPOINT = 'https://formspree.io/f/myejlayy'; // 비우면 데모 모드
const SCROLL_TOP_POINT = 300; // 맨 위로 버튼이 나타나는 스크롤 위치(px)
const NAV_CHANGE_POINT = 60; // 헤더 배경이 바뀌는 스크롤 위치(px)
const REVEAL_THRESHOLD = 0.2; // 요소가 20% 보이면 나타난다
const TYPING_DELAY = 90; // 타이핑 한 글자 간격(ms)
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const root = document.documentElement;
const header = document.querySelector('.header');
const hamburger = document.querySelector('.hamburger');
const navMenu = document.querySelector('.nav-menu');
const anchorLinks = document.querySelectorAll('a[href^="#"]');
const themeToggle = document.querySelector('.theme-toggle');
const scrollTopBtn = document.querySelector('.scroll-top');
const typing = document.querySelector('.typing');
const filters = document.querySelector('.filters');
const projectList = document.querySelector('.project-list');
const form = document.querySelector('.contact-form');
const submitBtn = form.querySelector('button[type="submit"]');
const formStatus = form.querySelector('.form-status');

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

root.classList.add('js');

// ========== 1. 상태(state) ==========
// 화면을 바꾸는 값은 모두 여기에 모은다. 바꿀 때는 setState를 쓴다.
const state = {
  theme: localStorage.getItem('theme') || (systemDark.matches ? 'dark' : 'light'),
  menuOpen: false,
  scroll: { pastNav: false, pastTop: false },
  projects: { status: 'loading', repos: [], filter: '전체', errorCode: null },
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

// API에서 온 글자를 innerHTML에 넣기 전에 태그로 해석되지 않게 바꾼다
const escapeHtml = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const getLanguage = ({ language }) => language ?? '기타';

// 저장소 객체 하나 → 카드 HTML
const createCard = (repo) => {
  const { name, description, html_url: url, stargazers_count: stars, pushed_at: pushedAt } = repo;
  const [date] = pushedAt.split('T');

  return `
    <article class="card reveal">
      <h3>${escapeHtml(name)}</h3>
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
  const { status, repos, filter } = state.projects;

  if (status !== 'success') {
    filters.innerHTML = '';
    return;
  }

  const languages = ['전체', ...new Set(repos.map(getLanguage))];
  filters.innerHTML = languages
    .map((language) => `
      <button type="button" class="filter-btn ${language === filter ? 'selected' : ''}"
        data-language="${escapeHtml(language)}" aria-pressed="${language === filter}">
        ${escapeHtml(language)}
      </button>`)
    .join('');
};

const renderProjects = () => {
  const { status, repos, filter, errorCode } = state.projects;
  renderFilters();

  if (status === 'loading') {
    projectList.innerHTML = createStatus(
      'badger-walk.webp',
      '손을 흔들며 걸어오는 벌꿀오소리',
      '<div class="spinner" aria-hidden="true"></div><p>로딩 중... 저장소를 가지러 가고 있어요.</p>',
    );
  } else if (status === 'error') {
    const hint = errorCode === 403 ? '<p>요청 한도(시간당 60회)를 넘었을 수 있어요. 잠시 뒤에 다시 시도해 주세요.</p>' : '';
    projectList.innerHTML = createStatus(
      'badger-rope.webp',
      '밧줄을 물고 버티는 벌꿀오소리',
      `<p>프로젝트를 불러올 수 없습니다.</p>${hint}<button type="button" class="btn retry-btn">다시 시도</button>`,
    );
  } else if (status === 'empty') {
    projectList.innerHTML = createStatus(
      'badger-back.webp',
      '시큰둥하게 뒤돌아보는 벌꿀오소리',
      '<p>표시할 프로젝트가 없습니다.</p>',
    );
  } else {
    projectList.innerHTML = repos
      .filter((repo) => filter === '전체' || getLanguage(repo) === filter)
      .map(createCard)
      .join('');
    projectList.querySelectorAll('.reveal').forEach((card) => observer.observe(card));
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
  projects: renderProjects,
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
    target.scrollIntoView({ behavior: 'smooth' });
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
  window.scrollTo({ top: 0, behavior: 'smooth' });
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

// ========== 9. GitHub 저장소 불러오기 ==========
const fetchProjects = async () => {
  setState('projects', { status: 'loading', errorCode: null });

  try {
    const url = `https://api.github.com/users/${GITHUB_USER}/repos?sort=updated&per_page=100`;
    const response = await fetch(url);

    // fetch는 403, 404를 실패로 치지 않으므로 직접 확인한다
    if (!response.ok) {
      setState('projects', { errorCode: response.status });
      throw new Error(`요청 실패: ${response.status}`);
    }

    const data = await response.json();
    const repos = data.filter((repo) => !repo.fork); // 포크한 저장소 제외
    setState('projects', { status: repos.length === 0 ? 'empty' : 'success', repos, filter: '전체' });
  } catch (error) {
    console.error(error);
    setState('projects', { status: 'error' });
  }
};

// 버튼은 나중에 생기므로 항상 있는 부모에 이벤트를 건다(이벤트 위임)
projectList.addEventListener('click', ({ target }) => {
  if (target.closest('.retry-btn')) fetchProjects();
});

filters.addEventListener('click', ({ target }) => {
  const button = target.closest('.filter-btn');
  if (!button) return;
  const { language } = button.dataset;
  setState('projects', { filter: language });
  filters.querySelector('.selected').focus(); // 다시 그려도 키보드 위치 유지
});

// ========== 10. 첫 실행 ==========
renderTheme();
handleScroll();
if (!reducedMotion.matches) typeText(typing.textContent);
fetchProjects();
