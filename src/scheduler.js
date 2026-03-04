const cron = require('node-cron');
const { config } = require('./config');
const { runReminders } = require('./reminder');

let scheduledTask = null;
let isRunning = false;

/**
 * 분 단위 간격을 cron 표현식으로 변환
 * @param {number} minutes
 * @returns {string}
 */
function minutesToCron(minutes) {
  if (minutes < 1) return '* * * * *';
  if (minutes === 60) return '0 * * * *';
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    return `0 */${hours} * * *`;
  }
  return `*/${minutes} * * * *`;
}

/**
 * 스케줄러 시작
 * @param {import('discord.js').Client} client
 */
function startScheduler(client) {
  const { checkIntervalMinutes } = config.reminder;
  const cronExpr = minutesToCron(checkIntervalMinutes);

  console.log(
    `[Scheduler] 스케줄러 시작 — 매 ${checkIntervalMinutes}분마다 체크 (cron: "${cronExpr}")`,
  );

  scheduledTask = cron.schedule(cronExpr, async () => {
    if (isRunning) {
      console.log('[Scheduler] 이전 체크가 아직 실행 중입니다. 스킵합니다.');
      return;
    }

    isRunning = true;
    try {
      await runReminders(client);
    } catch (err) {
      console.error('[Scheduler] 리마인더 실행 오류:', err.message);
    } finally {
      isRunning = false;
    }
  });

  return scheduledTask;
}

/**
 * 스케줄러 중지
 */
function stopScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
    console.log('[Scheduler] 스케줄러 중지됨.');
  }
}

/**
 * 즉시 한 번 리마인더 실행 (수동 트리거용)
 * @param {import('discord.js').Client} client
 */
async function triggerNow(client) {
  if (isRunning) {
    return { error: '이미 체크가 진행 중입니다.' };
  }
  isRunning = true;
  try {
    return await runReminders(client);
  } finally {
    isRunning = false;
  }
}

module.exports = { startScheduler, stopScheduler, triggerNow };
