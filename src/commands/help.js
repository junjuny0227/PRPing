const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('PRPing 봇 사용법을 안내합니다.'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle('🤖 PRPing — PR 리뷰 리마인더 봇')
      .setDescription(
        'GitHub PR이 일정 시간 이상 리뷰 없이 방치되면 Discord로 자동 알림을 보내는 봇입니다.',
      )
      .addFields(
        {
          name: '📋 커맨드 목록',
          value: [
            '**`/add-repo`** — 레포지토리 + 알림 채널 추가',
            '**`/remove-repo`** — 레포지토리 모니터링 제거',
            '**`/list-repos`** — 등록된 레포지토리 목록 조회',
            '**`/status [hours]`** — 현재 stale PR 목록 조회',
            '**`/list-prs [repo]`** — 열려있는 모든 PR 조회',
            '**`/ping`** — 즉시 리마인더 체크 실행',
            '**`/map-user add`** — GitHub-Discord 유저 매핑 추가',
            '**`/map-user remove`** — 유저 매핑 삭제',
            '**`/map-user list`** — 유저 매핑 목록 조회',
            '**`/config-bot show`** — 현재 봇 설정 확인',
            '**`/config-bot set-stale`** — stale 기준 시간 변경',
            '**`/config-bot set-interval`** — 체크 주기 변경',
            '**`/help`** — 이 도움말 표시',
          ].join('\n'),
        },
        {
          name: '🚀 처음 시작하기',
          value:
            '1. 봇을 서버에 초대합니다.\n2. `/add-repo`로 모니터링할 레포지토리와 알림 채널을 추가합니다.\n3. 자동으로 stale PR이 감지되면 지정한 채널에 알림이 전송됩니다!',
        },
        {
          name: '⚙️ Stale PR이란?',
          value:
            '설정된 시간(기본 24시간) 동안 실질적인 리뷰(APPROVED 또는 CHANGES_REQUESTED)가 없는 PR을 말합니다.\nDraft PR은 알림 대상에서 제외됩니다.',
        },
        {
          name: '👤 유저 매핑',
          value:
            'GitHub 유저네임을 Discord 유저 ID와 연결하면, 알림 메시지에서 해당 유저를 @멘션할 수 있습니다.\n`/map-user add github:<유저명> discord:<@유저>` 로 추가하세요.',
        },
        {
          name: '🔔 자동 알림',
          value: `봇이 주기적으로(기본 30분마다) PR을 체크하여 stale PR을 발견하면 \`/add-repo\`에서 지정한 채널에 자동 알림을 보냅니다.`,
        },
      )
      .setFooter({ text: 'PRPing v1.0.0' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
