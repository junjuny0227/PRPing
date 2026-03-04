const { SlashCommandBuilder } = require('discord.js');
const { triggerNow } = require('../scheduler');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('지금 즉시 PR 리마인더 체크를 실행합니다.'),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const result = await triggerNow(interaction.client);

      if (result?.error) {
        return interaction.editReply(`⚠️ ${result.error}`);
      }

      if (!result || result.staleCount === 0) {
        return interaction.editReply(
          '✅ 체크 완료! 현재 리뷰가 필요한 stale PR이 없습니다.',
        );
      }

      await interaction.editReply(
        `✅ 체크 완료!\n` +
          `- Stale PR 발견: **${result.staleCount}개**\n` +
          `- 새로 알림 전송: **${result.remindedCount}개**`,
      );
    } catch (err) {
      await interaction.editReply(`❌ 오류 발생: ${err.message}`);
    }
  },
};
