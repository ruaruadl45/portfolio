# Lazy Untangler 포트폴리오

엉킨 걸 푸는 게으른 벌꿀오소리의 자기소개 페이지입니다.
외부 라이브러리 없이 HTML, CSS, JavaScript만으로 만들었습니다. (웹 폰트는 Google Fonts)

## 배포 주소

https://ruaruadl45.github.io/portfolio/

## 페이지 구성

| 섹션 | 내용 |
|---|---|
| 01 Hero | 큰 제목 `LAZY UNTANGLER`, 타이핑되는 부제, "프로젝트 보기" · "말 걸기" 버튼, 카펫에 앉아 코딩하다 뒤돌아보는 벌꿀오소리 |
| 02 About | 소개문 "하품은 하지만 물면 안 놓습니다. / 엉킨 실타래는 제가 풀게요! / 제 속도대로, 차분히요 :)"와 보조 문구, 하품하는 벌꿀오소리 |
| 03 Skills | HTML · CSS · JavaScript / Git · GitHub / AI 도구 활용 / 시각화 · 구체화 |
| 04 Projects | GitHub 공개 저장소 카드와 언어별 필터 |
| 05 Contact | 이름 · 이메일 · 메시지 문의 폼, 뜨개질하는 벌꿀오소리 (768px 이상은 폼 오른쪽, 모바일은 오른쪽 위에서 이름 입력칸에 걸터앉음) |

## 주요 기능

- 반응형 레이아웃 (모바일 퍼스트, 768px · 1024px)
  - 상단 바: 768px 이상은 메뉴를 펼쳐 보여 주고, 모바일은 햄버거 메뉴
  - Hero: 768px 이상은 왼쪽 소개, 오른쪽 캐릭터 2열 / 모바일은 캐릭터가 위
  - About: 768px 이상은 글과 캐릭터를 좌우로, 모바일은 위아래로 배치
  - Skills: 설명이 있는 카드 (768px 이상 2×2, 모바일 1열)
- 다크 모드: 달 · 해 아이콘 버튼으로 전환하며, 저장된 선택이 없으면 시스템 설정을 따르고, 고른 값은 새로고침 후에도 유지
- 부드러운 스크롤, 맨 위로 버튼, 스크롤 애니메이션, 타이핑 효과
- GitHub API 저장소 카드: 로딩 · 성공 · 에러(다시 시도) · 빈 상태, 포크한 저장소는 제외
- 문의 폼: 입력값 검사 후 Formspree로 전송하고 성공 · 실패를 화면에 표시
  - 전송 주소는 `js/main.js`의 `FORMSPREE_ENDPOINT`이며, 비우면 메일을 보내지 않는 데모 모드가 됩니다.

## 사용 기술

- HTML5 (시맨틱 태그)
- CSS3 (변수, Flexbox, Grid, 미디어 쿼리)
- JavaScript ES6+ (fetch, async/await, IntersectionObserver, localStorage)
- GitHub REST API, Formspree, GitHub Pages

## 폴더 구조

```
index.html
css/style.css
js/main.js
images/          캐릭터 이미지, 파비콘, 스크린샷
README.md
```

## 실행 방법

VS Code에서 이 폴더를 열고 `index.html`을 **Open with Live Server**로 실행합니다.

## 기준값

| 항목 | 값 |
|---|---|
| 맨 위로 버튼 | 스크롤 300px 이상 |
| 헤더 배경 변경 | 스크롤 60px 이상 |
| 스크롤 애니메이션 threshold | 0.2 (섹션 전체가 아니라 제목·블록·카드 단위) |

GitHub API는 인증 없이 시간당 60회까지만 호출할 수 있습니다. 넘으면 에러 화면이 나옵니다.

## 스크린샷

### 데스크톱
![데스크톱 화면](images/screenshot-desktop.png)

### 모바일
![모바일 화면](images/screenshot-mobile.png)

### 다크 모드
![다크 모드 화면](images/screenshot-dark.png)
