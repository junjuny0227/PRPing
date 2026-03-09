const fs = require('fs');
const path = require('path');

const STORAGE_PATH = path.join(__dirname, '..', 'data', 'state.json');

/**
 * 알림 상태를 파일에 저장/불러오기 (PR 중복 알림 방지용)
 *
 * 저장 형식:
 * {
 *   guilds: {
 *     "<guild_id>": {
 *       repos: [{ owner, name, channelId }]
 *     }
 *   },
 *   reminders: {
 *     "<owner>/<repo>#<pr_number>": {
 *       lastRemindedAt: ISO 날짜 문자열,
 *       reminderCount: 숫자
 *     }
 *   },
 *   userMapping: { "github_username": "discord_user_id" }
 * }
 */
class Storage {
  constructor() {
    this._ensureDir();
    this.state = this._load();
  }

  _ensureDir() {
    const dir = path.dirname(STORAGE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  _load() {
    try {
      if (fs.existsSync(STORAGE_PATH)) {
        const raw = fs.readFileSync(STORAGE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        // 구버전 state.json 마이그레이션
        if (!parsed.guilds) parsed.guilds = {};
        return parsed;
      }
    } catch (err) {
      console.warn(
        '[Storage] 상태 파일 로드 실패, 새로 초기화합니다:',
        err.message,
      );
    }
    return { guilds: {}, reminders: {}, userMapping: {} };
  }

  _save() {
    try {
      fs.writeFileSync(
        STORAGE_PATH,
        JSON.stringify(this.state, null, 2),
        'utf-8',
      );
    } catch (err) {
      console.error('[Storage] 상태 저장 실패:', err.message);
    }
  }

  /**
   * PR 키 생성 헬퍼
   * @param {string} owner
   * @param {string} repo
   * @param {number} prNumber
   */
  _prKey(owner, repo, prNumber) {
    return `${owner}/${repo}#${prNumber}`;
  }

  /**
   * 마지막 알림 정보 조회
   */
  getReminderInfo(owner, repo, prNumber) {
    const key = this._prKey(owner, repo, prNumber);
    return this.state.reminders[key] || null;
  }

  /**
   * 알림 정보 업데이트
   */
  setReminderInfo(owner, repo, prNumber) {
    const key = this._prKey(owner, repo, prNumber);
    const existing = this.state.reminders[key];
    this.state.reminders[key] = {
      lastRemindedAt: new Date().toISOString(),
      reminderCount: existing ? existing.reminderCount + 1 : 1,
    };
    this._save();
  }

  /**
   * PR가 닫히거나 머지되면 알림 기록 삭제
   */
  clearReminderInfo(owner, repo, prNumber) {
    const key = this._prKey(owner, repo, prNumber);
    delete this.state.reminders[key];
    this._save();
  }

  /**
   * 더 이상 open 상태가 아닌 PR의 알림 기록 정리
   * @param {string[]} openPrKeys - 현재 열려있는 PR 키 목록
   */
  pruneClosedPRs(openPrKeys) {
    const openSet = new Set(openPrKeys);
    let changed = false;
    for (const key of Object.keys(this.state.reminders)) {
      if (!openSet.has(key)) {
        delete this.state.reminders[key];
        changed = true;
      }
    }
    if (changed) this._save();
  }

  // ── 길드별 레포 설정 ─────────────────────────────────────────

  /**
   * 길드에 등록된 레포 목록 반환
   * @param {string} guildId
   * @returns {{ owner: string, name: string, channelId: string }[]}
   */
  getGuildRepos(guildId) {
    return this.state.guilds[guildId]?.repos || [];
  }

  /**
   * 길드에 레포 추가 (이미 있으면 채널 ID 업데이트)
   * @param {string} guildId
   * @param {string} owner
   * @param {string} repoName
   * @param {string} channelId
   */
  addGuildRepo(guildId, owner, repoName, channelId) {
    if (!this.state.guilds[guildId]) {
      this.state.guilds[guildId] = { repos: [] };
    }
    const repos = this.state.guilds[guildId].repos;
    const idx = repos.findIndex(
      (r) => r.owner === owner && r.name === repoName,
    );
    if (idx >= 0) {
      repos[idx].channelId = channelId;
    } else {
      repos.push({ owner, name: repoName, channelId });
    }
    this._save();
  }

  /**
   * 길드에서 레포 제거
   * @param {string} guildId
   * @param {string} owner
   * @param {string} repoName
   */
  removeGuildRepo(guildId, owner, repoName) {
    if (!this.state.guilds[guildId]) return;
    this.state.guilds[guildId].repos = this.state.guilds[guildId].repos.filter(
      (r) => !(r.owner === owner && r.name === repoName),
    );
    this._save();
  }

  /**
   * 모든 길드 설정 반환
   * @returns {{ [guildId: string]: { repos: Array } }}
   */
  getAllGuildConfigs() {
    return this.state.guilds;
  }

  // ── 유저 매핑 관리 ──────────────────────────────────────────

  /**
   * GitHub 유저네임 → Discord 유저 ID 조회
   * (파일 저장 매핑이 .env 매핑보다 우선)
   */
  getDiscordId(githubUsername) {
    return this.state.userMapping[githubUsername] || null;
  }

  /**
   * GitHub-Discord 유저 매핑 추가/수정
   */
  setUserMapping(githubUsername, discordUserId) {
    this.state.userMapping[githubUsername] = discordUserId;
    this._save();
  }

  /**
   * 유저 매핑 삭제
   */
  deleteUserMapping(githubUsername) {
    delete this.state.userMapping[githubUsername];
    this._save();
  }

  /**
   * 전체 유저 매핑 반환
   */
  getAllUserMappings() {
    return { ...this.state.userMapping };
  }
}

module.exports = new Storage();
