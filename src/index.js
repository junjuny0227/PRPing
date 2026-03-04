const { validateConfig, config } = require('./config');
const { createBot } = require('./bot');
const { startScheduler } = require('./scheduler');

async function main() {
  console.log('='.repeat(50));
  console.log('  PRPing — PR Review Reminder Bot');
  console.log('='.repeat(50));

  // 1. 환경변수 유효성 검사
  try {
    validateConfig();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  // 2. Discord 봇 클라이언트 생성 및 커맨드 로드
  const client = createBot();

  // 3. 봇이 Ready 상태가 되면 스케줄러 시작
  client.once('ready', () => {
    // 봇 시작 직후 즉시 한 번 체크 (선택사항)
    const { runReminders } = require('./reminder');
    console.log('[Main] 초기 PR 체크를 실행합니다...');
    runReminders(client).catch((err) =>
      console.error('[Main] 초기 체크 실패:', err.message),
    );

    // 스케줄러 시작
    startScheduler(client);
  });

  // 4. Discord 로그인
  console.log('[Main] Discord 로그인 중...');
  await client.login(config.discord.token);
}

// 예상치 못한 오류 처리
process.on('unhandledRejection', (err) => {
  console.error('[Main] 처리되지 않은 Promise 오류:', err);
});

process.on('uncaughtException', (err) => {
  console.error('[Main] 처리되지 않은 예외:', err);
  process.exit(1);
});

// 종료 시그널 처리
process.on('SIGINT', () => {
  console.log('\n[Main] 봇을 종료합니다...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n[Main] 봇을 종료합니다...');
  process.exit(0);
});

main().catch((err) => {
  console.error('[Main] 봇 시작 실패:', err);
  process.exit(1);
});
