const { SlashCommandBuilder } = require('discord.js');
const storage = require('../storage');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('remove-repo')
    .setDescription('모니터링 중인 GitHub 레포지토리를 제거합니다.')
    .addStringOption((opt) =>
      opt
        .setName('owner')
        .setDescription('GitHub 조직명 또는 유저명')
        .setRequired(true),
    )
    .addStringOption((opt) =>
      opt
        .setName('repo')
        .setDescription('제거할 레포지토리 이름')
        .setRequired(true),
    ),

  async execute(interaction) {
    const owner = interaction.options.getString('owner');
    const repoName = interaction.options.getString('repo');

    const guildRepos = storage.getGuildRepos(interaction.guildId);
    const exists = guildRepos.some(
      (r) => r.owner === owner && r.name === repoName,
    );

    if (!exists) {
      return interaction.reply({
        content: `⚠️ \`${owner}/${repoName}\`은(는) 등록되지 않은 레포지토리입니다.\n\`/list-repos\`로 등록된 레포지토리를 확인하세요.`,
        ephemeral: true,
      });
    }

    storage.removeGuildRepo(interaction.guildId, owner, repoName);
    return interaction.reply({
      content: `🗑️ \`${owner}/${repoName}\` 모니터링이 제거되었습니다.`,
      ephemeral: true,
    });
  },
};
