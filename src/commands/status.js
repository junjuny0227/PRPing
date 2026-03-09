const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getOpenPRsForRepos, checkIfStale } = require('../github');
const { buildPREmbed } = require('../reminder');
const { config } = require('../config');
const storage = require('../storage');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('status')
    .setDescription('현재 리뷰 대기 중인 PR 목록을 확인합니다.')
    .addIntegerOption((opt) =>
      opt
        .setName('hours')
        .setDescription('stale 기준 시간 (기본: 설정값)')
        .setRequired(false)
        .setMinValue(1)
        .setMaxValue(720),
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const staleHours =
      interaction.options.getInteger('hours') ?? config.reminder.staleHours;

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

    const stalePRs = allPRs
      .map((pr) => ({ pr, staleInfo: checkIfStale(pr, staleHours) }))
      .filter(({ staleInfo }) => staleInfo.isStale);

    if (stalePRs.length === 0) {
      return interaction.editReply(
        `✅ 현재 ${staleHours}시간 이상 방치된 PR이 없습니다. 모든 PR이 활발히 리뷰되고 있어요!`,
      );
    }

    const summary = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(`🔔 리뷰 대기 중인 PR — ${stalePRs.length}개`)
      .setDescription(`기준: **${staleHours}시간** 이상 실질적 리뷰 없음`)
      .setTimestamp()
      .setFooter({ text: 'PRPing' });

    // 최대 10개만 표시 (Discord embed 제한)
    const displayPRs = stalePRs.slice(0, 10);
    const embeds = [
      summary,
      ...displayPRs.map(({ pr, staleInfo }) => buildPREmbed(pr, staleInfo, 0)),
    ];

    const content =
      stalePRs.length > 10
        ? `⚠️ 총 ${stalePRs.length}개 중 10개만 표시됩니다.`
        : null;

    await interaction.editReply({ content, embeds });
  },
};
