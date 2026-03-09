require('dotenv').config();

/**
 * 환경변수 로드 및 유효성 검사
 */
const REQUIRED_VARS = ['DISCORD_TOKEN', 'DISCORD_CLIENT_ID', 'GITHUB_TOKEN'];

function validateConfig() {
  const missing = REQUIRED_VARS.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(
      `[Config] 필수 환경변수가 설정되지 않았습니다: ${missing.join(', ')}\n.env 파일을 확인하세요.`,
    );
  }
}

let userMapping = {};
try {
  userMapping = JSON.parse(process.env.USER_MAPPING || '{}');
} catch {
  console.warn('[Config] USER_MAPPING 파싱 실패. 빈 값으로 초기화합니다.');
}

const config = {
  discord: {
    token: process.env.DISCORD_TOKEN,
    clientId: process.env.DISCORD_CLIENT_ID,
    // 선택사항: 설정 시 해당 길드에만 커맨드 등록 (즉시 적용, 개발용)
    guildId: process.env.DISCORD_GUILD_ID,
  },
  github: {
    token: process.env.GITHUB_TOKEN,
  },
  reminder: {
    staleHours: parseInt(process.env.STALE_HOURS || '24', 10),
    checkIntervalMinutes: parseInt(
      process.env.CHECK_INTERVAL_MINUTES || '30',
      10,
    ),
    remindAgainHours: parseInt(process.env.REMIND_AGAIN_HOURS || '12', 10),
  },
  userMapping,
};

module.exports = { config, validateConfig };
