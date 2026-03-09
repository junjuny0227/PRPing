const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getOpenPRsForRepos } = require('../github');
const { getPRSizeLabel } = require('../reminder');
const storage = require('../storage');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('list-prs')
    .setDescription('현재 열려있는 모든 PR 목록을 조회합니다.')
    .addStringOption((opt) =>
      opt
        .setName('repo')
        .setDescription('특정 저장소만 조회 (기본: 전체)')
        .setRequired(false),
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const repoFilter = interaction.options.getString('repo');

    const guildRepos = storage.getGuildRepos(interaction.guildId);
    if (guildRepos.length === 0) {
      return interaction.editReply(
        '⚠️ 등록된 레포지토리가 없습니다. `/add-repo`로 추가해주세요.',
      );
    }

    let allPRs;
    try {
      allPRs = await getOpenPRsForRepos(guildRepos);
    } catch (err) {
      return interaction.editReply(`❌ GitHub API 오류: ${err.message}`);
    }

    const filtered = repoFilter
      ? allPRs.filter((pr) => pr.repo === repoFilter)
      : allPRs;

    if (filtered.length === 0) {
      return interaction.editReply(
        repoFilter
          ? `📭 \`${repoFilter}\` 에 열린 PR이 없습니다.`
          : '📭 현재 열린 PR이 없습니다.',
      );
    }

    // 레포별로 그룹화
    const byRepo = filtered.reduce((acc, pr) => {
      const key = `${pr.owner}/${pr.repo}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(pr);
      return acc;
    }, {});

    const embeds = Object.entries(byRepo).map(([repoName, prs]) => {
      const embed = new EmbedBuilder()
        .setColor(0x238636)
        .setTitle(`📂 ${repoName} (${prs.length}개)`)
        .setTimestamp()
        .setFooter({ text: 'PRPing' });

      const lines = prs.map((pr) => {
        const size = getPRSizeLabel(pr);
        const reviewCount = pr.reviews.length;
        const reviewText =
          reviewCount > 0 ? `리뷰 ${reviewCount}개` : '리뷰 없음';
        const draftText = pr.draft ? ' [DRAFT]' : '';
        return `${size.emoji} [**#${pr.number}**](${pr.url}) ${pr.title}${draftText}\n   👤 ${pr.author} | ${reviewText} | +${pr.additions}/-${pr.deletions}`;
      });

      embed.setDescription(lines.join('\n\n'));
      return embed;
    });

    // Discord embed 한 번에 최대 10개
    await interaction.editReply({ embeds: embeds.slice(0, 10) });
  },
};
