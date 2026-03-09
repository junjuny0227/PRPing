const { EmbedBuilder } = require('discord.js');
const { getOpenPRsWithReviews, checkIfStale } = require('./github');
const storage = require('./storage');
const { config } = require('./config');

/**
 * GitHub 유저네임을 Discord 멘션 또는 텍스트로 변환
 * @param {string} githubUsername
 * @returns {string}
 */
function resolveDiscordMention(githubUsername) {
  // 1) 파일 저장 매핑 우선
  const discordId = storage.getDiscordId(githubUsername);
  if (discordId) return `<@${discordId}>`;

  // 2) .env에 설정된 매핑
  const envMapping = config.userMapping;
  if (envMapping[githubUsername]) return `<@${envMapping[githubUsername]}>`;

  // 3) 매핑 없으면 GitHub 유저네임 그대로
  return `\`${githubUsername}\``;
}

/**
 * PR 경과 시간을 사람이 읽기 좋은 형식으로 반환
 * @param {Date} since
 * @returns {string}
 */
function formatElapsed(since) {
  const ms = Date.now() - new Date(since).getTime();
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;

  if (days > 0) {
    return remainingHours > 0 ? `${days}일 ${remainingHours}시간` : `${days}일`;
  }
  return `${hours}시간`;
}

/**
 * PR 크기 레이블 계산 (변경 라인수 기준)
 * @param {object} pr
 * @returns {{ label: string, emoji: string }}
 */
function getPRSizeLabel(pr) {
  const total = (pr.additions || 0) + (pr.deletions || 0);
  if (total <= 10) return { label: 'XS', emoji: '🟢' };
  if (total <= 50) return { label: 'S', emoji: '🟩' };
  if (total <= 200) return { label: 'M', emoji: '🟡' };
  if (total <= 500) return { label: 'L', emoji: '🟠' };
  return { label: 'XL', emoji: '🔴' };
}

/**
 * Stale PR 하나에 대한 Discord Embed 메시지 생성
 * @param {object} pr
 * @param {object} staleInfo
 * @param {number} reminderCount 이전 알림 횟수
 * @returns {EmbedBuilder}
 */
function buildPREmbed(pr, staleInfo, reminderCount) {
  const sizeInfo = getPRSizeLabel(pr);
  const elapsed = formatElapsed(staleInfo.staleSince);
  const authorMention = resolveDiscordMention(pr.author);

  const requestedMentions =
    pr.requestedReviewers.map((r) => resolveDiscordMention(r)).join(', ') ||
    '없음';

  const reviewsSummary =
    pr.reviews.length > 0
      ? pr.reviews
          .map((r) => {
            const stateEmoji =
              {
                APPROVED: '✅',
                CHANGES_REQUESTED: '🔄',
                COMMENTED: '💬',
                DISMISSED: '❌',
              }[r.state] || '❓';
            return `${stateEmoji} ${r.reviewer} (${r.state})`;
          })
          .join('\n')
      : '아직 리뷰 없음';

  const urgencyColor =
    reminderCount === 0
      ? 0xf59e0b // 첫 알림: 노랑
      : reminderCount === 1
        ? 0xf97316 // 두 번째: 주황
        : 0xef4444; // 세 번째 이상: 빨강

  return new EmbedBuilder()
    .setColor(urgencyColor)
    .setTitle(`${sizeInfo.emoji} [${sizeInfo.label}] #${pr.number} ${pr.title}`)
    .setURL(pr.url)
    .setDescription(
      `> **${staleInfo.reason}** — **${elapsed}** 동안 대기 중\n` +
        (reminderCount > 0 ? `> ⚠️ ${reminderCount + 1}번째 리마인더` : ''),
    )
    .addFields(
      { name: '👤 작성자', value: authorMention, inline: true },
      { name: '📁 저장소', value: `\`${pr.owner}/${pr.repo}\``, inline: true },
      {
        name: '📊 변경사항',
        value: `+${pr.additions} / -${pr.deletions} (파일 ${pr.changedFiles}개)`,
        inline: true,
      },
      {
        name: '🔍 리뷰 요청된 리뷰어',
        value: requestedMentions,
        inline: false,
      },
      { name: '📝 현재 리뷰 상태', value: reviewsSummary, inline: false },
    )
    .setFooter({
      text: `PRPing • PR 생성: ${new Date(pr.createdAt).toLocaleString('ko-KR')}`,
    })
    .setTimestamp();
}

/**
 * 전체 리마인더 실행
 * - 모든 길드의 레포를 체크하여 stale PR 발견 시 레포별 지정 채널에 알림 전송
 * @param {import('discord.js').Client} client
 */
async function runReminders(client) {
  const { staleHours, remindAgainHours } = config.reminder;

  console.log(`[Reminder] 리마인더 체크 시작 (stale 기준: ${staleHours}시간)`);

  const guildConfigs = storage.getAllGuildConfigs();
  const guildIds = Object.keys(guildConfigs);

  if (guildIds.length === 0) {
    console.log(
      '[Reminder] 등록된 레포지토리가 없습니다. /add-repo로 추가하세요.',
    );
    return { staleCount: 0, remindedCount: 0, staleList: [] };
  }

  // 중복 API 호출 방지: "owner/name" 기준으로 PR을 한 번만 가져옴
  const repoMap = new Map(); // "owner/name" → {owner, name}
  for (const guildConfig of Object.values(guildConfigs)) {
    for (const repo of guildConfig.repos) {
      repoMap.set(`${repo.owner}/${repo.name}`, repo);
    }
  }

  const prsByRepo = new Map(); // "owner/name" → PR[]
  for (const [key, repo] of repoMap) {
    try {
      const prs = await getOpenPRsWithReviews(repo.owner, repo.name);
      prsByRepo.set(key, prs);
    } catch (err) {
      console.error(`[Reminder] ${key} PR 조회 실패:`, err.message);
      prsByRepo.set(key, []);
    }
  }

  // 닫힌 PR 기록 정리
  const allOpenKeys = [];
  for (const prs of prsByRepo.values()) {
    for (const pr of prs) {
      allOpenKeys.push(`${pr.owner}/${pr.repo}#${pr.number}`);
    }
  }
  storage.pruneClosedPRs(allOpenKeys);

  let remindedCount = 0;
  const staleList = [];

  // 길드별로 각 레포의 지정 채널에 알림 전송
  for (const [guildId, guildConfig] of Object.entries(guildConfigs)) {
    for (const repoConfig of guildConfig.repos) {
      const repoKey = `${repoConfig.owner}/${repoConfig.name}`;
      const prs = prsByRepo.get(repoKey) || [];

      let channel;
      try {
        channel = await client.channels.fetch(repoConfig.channelId);
      } catch (err) {
        console.error(
          `[Reminder] 채널 조회 실패 (guild: ${guildId}, channel: ${repoConfig.channelId}):`,
          err.message,
        );
        continue;
      }

      for (const pr of prs) {
        const staleInfo = checkIfStale(pr, staleHours);
        if (!staleInfo.isStale) continue;

        staleList.push({ pr, staleInfo });

        const reminderInfo = storage.getReminderInfo(
          pr.owner,
          pr.repo,
          pr.number,
        );
        if (reminderInfo) {
          const hoursSinceLastReminder =
            (Date.now() - new Date(reminderInfo.lastRemindedAt).getTime()) /
            (1000 * 60 * 60);
          if (hoursSinceLastReminder < remindAgainHours) {
            console.log(
              `[Reminder] #${pr.number} 스킵 (마지막 알림: ${Math.floor(hoursSinceLastReminder)}시간 전)`,
            );
            continue;
          }
        }

        const reminderCount = reminderInfo ? reminderInfo.reminderCount : 0;
        const embed = buildPREmbed(pr, staleInfo, reminderCount);

        const mentionSet = new Set();
        const authorDiscordId =
          storage.getDiscordId(pr.author) || config.userMapping[pr.author];
        if (authorDiscordId) mentionSet.add(`<@${authorDiscordId}>`);
        for (const reviewer of pr.requestedReviewers) {
          const reviewerDiscordId =
            storage.getDiscordId(reviewer) || config.userMapping[reviewer];
          if (reviewerDiscordId) mentionSet.add(`<@${reviewerDiscordId}>`);
        }

        const mentionText =
          mentionSet.size > 0
            ? `${[...mentionSet].join(' ')} PR 리뷰가 필요합니다! 👇`
            : `📌 **${pr.owner}/${pr.repo}** — 리뷰 대기 중인 PR이 있어요!`;

        try {
          await channel.send({ content: mentionText, embeds: [embed] });
          storage.setReminderInfo(pr.owner, pr.repo, pr.number);
          remindedCount++;
          console.log(
            `[Reminder] 알림 전송: ${pr.owner}/${pr.repo}#${pr.number} → #${channel.name}`,
          );
        } catch (err) {
          console.error(
            `[Reminder] 알림 전송 실패 (${pr.owner}/${pr.repo}#${pr.number}):`,
            err.message,
          );
        }
      }
    }
  }

  if (staleList.length === 0) {
    console.log(
      '[Reminder] Stale PR 없음. 모든 PR이 활발히 리뷰되고 있습니다! 🎉',
    );
  } else {
    console.log(
      `[Reminder] 체크 완료 — Stale PR: ${staleList.length}개, 새 알림: ${remindedCount}개`,
    );
  }

  return { staleCount: staleList.length, remindedCount, staleList };
}

module.exports = {
  runReminders,
  buildPREmbed,
  resolveDiscordMention,
  getPRSizeLabel,
  formatElapsed,
};
