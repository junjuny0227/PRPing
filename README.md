# PRPing 🔔

**GitHub PR 리뷰 리마인더 Discord 봇**

GitHub PR이 일정 시간 이상 리뷰 없이 방치되면 Discord로 자동 @멘션을 보내주는 봇입니다.

---

## 주요 기능

- ✅ **자동 Stale PR 감지** — 설정한 시간(기본 24시간) 이상 실질적 리뷰가 없는 PR 감지
- 🔔 **Discord 자동 알림** — Stale PR 발견 시 작성자/리뷰 요청된 리뷰어를 @멘션
- 🔁 **주기적 체크** — node-cron 기반 스케줄러로 일정 주기(기본 30분)마다 자동 체크
- 👥 **GitHub-Discord 유저 매핑** — GitHub 유저네임 → Discord 유저 @멘션 연결
- 📊 **PR 크기 분류** — 변경 라인 수에 따라 XS/S/M/L/XL 자동 분류
- 🚫 **중복 알림 방지** — 이미 알림 보낸 PR은 재알림 간격 이후에만 다시 알림
- 💬 **슬래시 커맨드** — Discord 내에서 직접 상태 조회 및 설정 변경

---

## 슬래시 커맨드

| 커맨드                     | 설명                             |
| -------------------------- | -------------------------------- |
| `/add-repo`                | 레포지토리 + 알림 채널 매핑 추가 |
| `/remove-repo`             | 레포지토리 모니터링 제거         |
| `/list-repos`              | 등록된 레포지토리 목록 조회      |
| `/status [hours]`          | 현재 stale PR 목록 조회          |
| `/list-prs [repo]`         | 모든 열린 PR 목록 조회           |
| `/ping`                    | 즉시 리마인더 체크 실행          |
| `/map-user add`            | GitHub-Discord 유저 매핑 추가    |
| `/map-user remove`         | 유저 매핑 삭제                   |
| `/map-user list`           | 유저 매핑 목록 조회              |
| `/config-bot show`         | 현재 봇 설정 확인                |
| `/config-bot set-stale`    | stale 기준 시간 변경             |
| `/config-bot set-interval` | 체크 주기 변경                   |
| `/help`                    | 사용법 안내                      |

---

## 설치 및 실행

### 1. 사전 준비

#### Discord 봇 생성

1. [Discord 개발자 포털](https://discord.com/developers/applications) 접속
2. **New Application** 클릭 → 이름: `PRPing`
3. **Bot** 탭 → **Add Bot** → 토큰 복사 (`DISCORD_TOKEN`)
4. **Bot** 탭 → **Message Content Intent** 활성화
5. **OAuth2 > URL Generator** → `bot` + `applications.commands` 체크
6. Bot Permissions: `Send Messages`, `Embed Links`, `View Channels` 체크
7. 생성된 URL로 봇을 서버에 초대

#### GitHub Personal Access Token 발급

1. [GitHub Settings > Tokens](https://github.com/settings/tokens) 접속
2. **Generate new token (classic)** 클릭
3. `repo` 스코프 선택 → 토큰 복사 (`GITHUB_TOKEN`)

---

### 2. 설치

```bash
# 저장소 클론
git clone https://github.com/your-username/PRPing.git
cd PRPing

# 의존성 설치
pnpm install

# .env 파일 생성
cp .env.example .env
```

---

### 3. 환경변수 설정

`.env` 파일을 열어 필요한 값을 입력합니다:

```env
# Discord 봇 토큰 (개발자 포털 > Bot > Token)
DISCORD_TOKEN=your_bot_token

# 봇의 애플리케이션 ID (개발자 포털 > General Information)
DISCORD_CLIENT_ID=123456789012345678

# [선택사항] 서버 ID — 설정 시 해당 서버에만 커맨드 즉시 등록 (개발/테스트용)
# 설정하지 않으면 모든 서버에 글로벌 등록 (최대 1시간 소요)
# DISCORD_GUILD_ID=123456789012345678

# GitHub Personal Access Token (repo 권한)
GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxx

# 기준 설정 (선택사항, 기본값 사용 가능)
STALE_HOURS=24
CHECK_INTERVAL_MINUTES=30
REMIND_AGAIN_HOURS=12

# GitHub-Discord 유저 매핑 (선택사항)
USER_MAPPING={"github_user1": "discord_id1", "github_user2": "discord_id2"}
```

> 레포지토리와 알림 채널은 `.env`에서 설정하지 않습니다.
> 봇 실행 후 Discord에서 `/add-repo` 커맨드로 추가합니다.

---

### 4. 슬래시 커맨드 등록

```bash
pnpm run deploy-commands
```

> `DISCORD_GUILD_ID`가 설정되어 있으면 해당 서버에만 즉시 등록됩니다. (개발용)
> 설정하지 않으면 글로벌 등록되어 모든 서버에서 사용 가능합니다. (최대 1시간 소요)

---

### 5. 봇 실행

```bash
# 일반 실행
pnpm start

# 개발 모드 (파일 변경 시 자동 재시작, Node.js 18+ 필요)
pnpm run dev
```

---

### 6. 레포지토리 등록

봇이 실행된 후 Discord에서 `/add-repo` 커맨드로 모니터링할 레포지토리와 알림 채널을 추가합니다:

```
/add-repo owner:themoment-team repo:datagsm-front channel:#pr-알림
```

레포마다 서로 다른 채널을 지정할 수 있고, `/list-repos`로 현재 설정을 확인할 수 있습니다.

---

## 프로젝트 구조

```
PRPing/
├── src/
│   ├── index.js          # 엔트리 포인트 (봇 시작)
│   ├── bot.js            # Discord 클라이언트 및 이벤트 처리
│   ├── github.js         # GitHub API 연동 (PR/리뷰 조회)
│   ├── reminder.js       # Stale PR 감지 및 알림 전송 로직
│   ├── scheduler.js      # node-cron 기반 주기적 체크
│   ├── storage.js        # 알림 상태 및 길드별 레포 설정 영속화
│   ├── config.js         # 환경변수 로드 및 설정 관리
│   └── commands/         # 슬래시 커맨드 모음
│       ├── add-repo.js   # /add-repo
│       ├── remove-repo.js# /remove-repo
│       ├── list-repos.js # /list-repos
│       ├── status.js     # /status
│       ├── list-prs.js   # /list-prs
│       ├── ping.js       # /ping
│       ├── map-user.js   # /map-user
│       ├── config-bot.js # /config-bot
│       └── help.js       # /help
├── data/                 # 알림 상태 저장 (자동 생성, .gitignore)
│   └── state.json
├── deploy-commands.js    # 슬래시 커맨드 Discord 등록 스크립트
├── .env.example          # 환경변수 예시
├── .env                  # 실제 환경변수 (git 제외)
├── .gitignore
└── package.json
```

---

## Stale PR 판단 기준

| 상황                        | 기준 시점               | Stale 조건         |
| --------------------------- | ----------------------- | ------------------ |
| 리뷰 없음                   | PR 생성 시각            | 생성 후 N시간 경과 |
| CHANGES_REQUESTED 후 수정됨 | PR 마지막 업데이트 시각 | 수정 후 N시간 경과 |
| Draft PR                    | —                       | 알림 대상 제외     |

---

## 알림 예시

```
@alice PR 리뷰가 필요합니다! 👇

🟡 [M] #42 feat: 로그인 기능 추가
저장소: your-org/backend | 리뷰가 없음 — 26시간 동안 대기 중

  👤 작성자: @alice
  📊 변경사항: +123 / -45 (파일 8개)
  🔍 리뷰어: @bob, @carol
  📝 현재 리뷰 상태: 아직 리뷰 없음
```

---

## 라이선스

MIT
