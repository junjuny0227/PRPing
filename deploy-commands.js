/**
 * Discord 슬래시 커맨드 등록 스크립트
 *
 * 사용법: node deploy-commands.js
 *
 * - 길드(서버) 단위로 등록하므로 즉시 적용됩니다.
 * - 전체 Discord에 글로벌 등록하려면 guildId 없이 applicationCommands()를 사용하세요.
 *   (글로벌 등록은 최대 1시간 소요)
 */

require('dotenv').config();

const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');

const { DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID } = process.env;

if (!DISCORD_TOKEN || !DISCORD_CLIENT_ID) {
  console.error(
    '❌ 필수 환경변수가 없습니다: DISCORD_TOKEN, DISCORD_CLIENT_ID\n.env 파일을 확인하세요.\n(DISCORD_GUILD_ID가 없으면 글로벌 등록됩니다)',
  );
  process.exit(1);
}

// commands 폴더에서 모든 커맨드 로드
const commandsDir = path.join(__dirname, 'src', 'commands');
const commandFiles = fs
  .readdirSync(commandsDir)
  .filter((f) => f.endsWith('.js'));

const commands = [];
for (const file of commandFiles) {
  const command = require(path.join(commandsDir, file));
  if (command.data) {
    commands.push(command.data.toJSON());
    console.log(`  로드: /${command.data.name}`);
  }
}

const rest = new REST().setToken(DISCORD_TOKEN);

(async () => {
  try {
    console.log(
      `\n🔄 ${commands.length}개 슬래시 커맨드를 Discord에 등록 중...`,
    );

    let data;
    if (DISCORD_GUILD_ID) {
      // 길드 등록: 즉시 적용 (개발/테스트용)
      console.log(`📌 길드 등록 모드 (guild: ${DISCORD_GUILD_ID})`);
      data = await rest.put(
        Routes.applicationGuildCommands(DISCORD_CLIENT_ID, DISCORD_GUILD_ID),
        { body: commands },
      );
    } else {
      // 글로벌 등록: 모든 서버에 적용 (최대 1시간 소요)
      console.log(
        '🌐 글로벌 등록 모드 — 모든 서버에 적용됩니다. (최대 1시간 소요)',
      );
      data = await rest.put(Routes.applicationCommands(DISCORD_CLIENT_ID), {
        body: commands,
      });
    }

    console.log(`✅ ${data.length}개 커맨드가 성공적으로 등록되었습니다!\n`);
    data.forEach((cmd) => console.log(`  ✓ /${cmd.name}`));
  } catch (err) {
    console.error('❌ 커맨드 등록 실패:', err.message);
    if (err.rawError) {
      console.error('  상세:', JSON.stringify(err.rawError, null, 2));
    }
    process.exit(1);
  }
})();
