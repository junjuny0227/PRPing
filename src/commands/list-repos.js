const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const storage = require('../storage');
const { config } = require('../config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('list-repos')
    .setDescription('이 서버에서 모니터링 중인 레포지토리 목록을 조회합니다.'),

  async execute(interaction) {
    const repos = storage.getGuildRepos(interaction.guildId);

    if (repos.length === 0) {
      return interaction.reply({
        content:
          '📭 등록된 레포지토리가 없습니다.\n`/add-repo`로 모니터링할 레포지토리와 알림 채널을 추가해주세요.',
        ephemeral: true,
      });
    }

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle('📁 모니터링 중인 레포지토리')
      .setDescription(
        repos
          .map((r) => `\`${r.owner}/${r.name}\` → <#${r.channelId}>`)
          .join('\n'),
      )
      .addFields({
        name: '⚙️ 알림 설정',
        value: [
          `Stale 기준: **${config.reminder.staleHours}시간** 이상 리뷰 없을 시`,
          `체크 주기: 매 **${config.reminder.checkIntervalMinutes}분**`,
          `재알림 간격: **${config.reminder.remindAgainHours}시간**마다`,
        ].join('\n'),
      })
      .setFooter({ text: `총 ${repos.length}개 | PRPing` })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
