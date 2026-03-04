const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const storage = require('../storage');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('map-user')
    .setDescription('GitHub 유저네임과 Discord 유저를 연결합니다.')
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('GitHub-Discord 유저 매핑 추가')
        .addStringOption((opt) =>
          opt
            .setName('github')
            .setDescription('GitHub 유저네임')
            .setRequired(true),
        )
        .addUserOption((opt) =>
          opt
            .setName('discord')
            .setDescription('Discord 유저')
            .setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('remove')
        .setDescription('GitHub-Discord 유저 매핑 삭제')
        .addStringOption((opt) =>
          opt
            .setName('github')
            .setDescription('GitHub 유저네임')
            .setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('list')
        .setDescription('현재 등록된 모든 유저 매핑 목록 조회'),
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'add') {
      const github = interaction.options.getString('github');
      const discordUser = interaction.options.getUser('discord');
      storage.setUserMapping(github, discordUser.id);
      return interaction.reply({
        content: `✅ 매핑 추가 완료!\n- GitHub: \`${github}\`\n- Discord: ${discordUser}`,
        ephemeral: true,
      });
    }

    if (sub === 'remove') {
      const github = interaction.options.getString('github');
      const existing = storage.getDiscordId(github);
      if (!existing) {
        return interaction.reply({
          content: `⚠️ \`${github}\` 에 대한 매핑이 없습니다.`,
          ephemeral: true,
        });
      }
      storage.deleteUserMapping(github);
      return interaction.reply({
        content: `🗑️ \`${github}\` 매핑이 삭제되었습니다.`,
        ephemeral: true,
      });
    }

    if (sub === 'list') {
      const mappings = storage.getAllUserMappings();
      const entries = Object.entries(mappings);

      if (entries.length === 0) {
        return interaction.reply({
          content:
            '📋 등록된 유저 매핑이 없습니다.\n`/map-user add` 로 추가하세요.',
          ephemeral: true,
        });
      }

      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle('👥 GitHub-Discord 유저 매핑 목록')
        .setDescription(
          entries.map(([gh, did]) => `\`${gh}\` → <@${did}>`).join('\n'),
        )
        .setFooter({ text: `총 ${entries.length}개` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
  },
};
