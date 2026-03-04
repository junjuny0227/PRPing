const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { config } = require('../config');

// 런타임 설정 오버라이드 (재시작 시 초기화됨 → 영속화하려면 storage 사용)
const runtimeOverrides = {};

/**
 * 현재 유효한 reminder 설정 반환
 */
function getEffectiveConfig() {
  return {
    staleHours: runtimeOverrides.staleHours ?? config.reminder.staleHours,
    checkIntervalMinutes:
      runtimeOverrides.checkIntervalMinutes ??
      config.reminder.checkIntervalMinutes,
    remindAgainHours:
      runtimeOverrides.remindAgainHours ?? config.reminder.remindAgainHours,
    repos: config.github.repos,
    owner: config.github.owner,
  };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('config-bot')
    .setDescription('PRPing 봇 설정을 조회하거나 변경합니다.')
    .addSubcommand((sub) =>
      sub.setName('show').setDescription('현재 봇 설정 확인'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('set-stale')
        .setDescription('PR stale 기준 시간 변경 (시간 단위)')
        .addIntegerOption((opt) =>
          opt
            .setName('hours')
            .setDescription('몇 시간 이상 리뷰 없으면 stale로 간주할지')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(720),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('set-interval')
        .setDescription('리마인더 체크 주기 변경 (분 단위)')
        .addIntegerOption((opt) =>
          opt
            .setName('minutes')
            .setDescription('몇 분마다 체크할지 (스케줄러 재시작 필요)')
            .setRequired(true)
            .setMinValue(5)
            .setMaxValue(1440),
        ),
    ),

  getEffectiveConfig,

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'show') {
      const cfg = getEffectiveConfig();
      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle('⚙️ PRPing 현재 설정')
        .addFields(
          {
            name: '⏱ Stale 기준',
            value: `**${cfg.staleHours}시간** 이상 리뷰 미확인 시`,
            inline: true,
          },
          {
            name: '🔁 체크 주기',
            value: `매 **${cfg.checkIntervalMinutes}분**`,
            inline: true,
          },
          {
            name: '🔔 재알림 간격',
            value: `**${cfg.remindAgainHours}시간**마다`,
            inline: true,
          },
          {
            name: '📁 모니터링 저장소',
            value:
              cfg.repos.map((r) => `\`${cfg.owner}/${r}\``).join('\n') ||
              '없음',
            inline: false,
          },
        )
        .setFooter({
          text: '* 런타임 변경은 봇 재시작 시 초기화됩니다. .env에서 영구 설정 가능.',
        })
        .setTimestamp();

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (sub === 'set-stale') {
      const hours = interaction.options.getInteger('hours');
      runtimeOverrides.staleHours = hours;
      // config 객체에도 적용
      config.reminder.staleHours = hours;
      return interaction.reply({
        content: `✅ Stale 기준 시간이 **${hours}시간**으로 변경되었습니다.\n(다음 체크부터 적용됩니다)`,
        ephemeral: true,
      });
    }

    if (sub === 'set-interval') {
      const minutes = interaction.options.getInteger('minutes');
      runtimeOverrides.checkIntervalMinutes = minutes;
      config.reminder.checkIntervalMinutes = minutes;
      return interaction.reply({
        content: `✅ 체크 주기가 **${minutes}분**으로 변경되었습니다.\n⚠️ 스케줄러는 봇 재시작 후 새 주기로 적용됩니다.`,
        ephemeral: true,
      });
    }
  },
};
