const { SlashCommandBuilder, ChannelType } = require('discord.js');
const storage = require('../storage');
const { config } = require('../config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('add-repo')
    .setDescription('모니터링할 GitHub 레포지토리와 알림 채널을 추가합니다.')
    .addStringOption((opt) =>
      opt
        .setName('owner')
        .setDescription('GitHub 조직명 또는 유저명 (예: themoment-team)')
        .setRequired(true),
    )
    .addStringOption((opt) =>
      opt
        .setName('repo')
        .setDescription('레포지토리 이름 (예: datagsm-front)')
        .setRequired(true),
    )
    .addChannelOption((opt) =>
      opt
        .setName('channel')
        .setDescription('PR 알림을 받을 Discord 채널')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true),
    ),

  async execute(interaction) {
    const owner = interaction.options.getString('owner');
    const repo = interaction.options.getString('repo');
    const channel = interaction.options.getChannel('channel');

    const existing = storage
      .getGuildRepos(interaction.guildId)
      .find((r) => r.owner === owner && r.name === repo);

    storage.addGuildRepo(interaction.guildId, owner, repo, channel.id);

    const action = existing ? '채널이 업데이트되었습니다' : '추가되었습니다';
    return interaction.reply({
      content:
        `✅ **\`${owner}/${repo}\`** 레포지토리가 ${action}!\n` +
        `- 알림 채널: ${channel}\n` +
        `- Stale 기준: **${config.reminder.staleHours}시간** 이상 리뷰 없을 시`,
      ephemeral: true,
    });
  },
};
