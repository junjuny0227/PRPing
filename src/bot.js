const { Client, GatewayIntentBits, Collection, Events } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { config } = require('./config');

/**
 * Discord 봇 클라이언트를 초기화하고 슬래시 커맨드를 로드합니다.
 * @returns {import('discord.js').Client}
 */
function createBot() {
  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
  });

  // 커맨드 컬렉션 세팅
  client.commands = new Collection();

  // commands 폴더에서 자동으로 커맨드 로드
  const commandsDir = path.join(__dirname, 'commands');
  const commandFiles = fs
    .readdirSync(commandsDir)
    .filter((f) => f.endsWith('.js'));

  for (const file of commandFiles) {
    const command = require(path.join(commandsDir, file));
    if (command.data && command.execute) {
      client.commands.set(command.data.name, command);
      console.log(`[Bot] 커맨드 로드: /${command.data.name}`);
    } else {
      console.warn(`[Bot] 커맨드 형식 오류 (건너뜀): ${file}`);
    }
  }

  // 봇 준비 완료 이벤트
  client.once(Events.ClientReady, (readyClient) => {
    console.log(`\n✅ PRPing 봇이 시작되었습니다!`);
    console.log(`   봇 이름: ${readyClient.user.tag}`);
    console.log(`   로드된 커맨드: ${client.commands.size}개`);
    console.log(
      `   모니터링 레포: ${config.github.repos.map((r) => `${config.github.owner}/${r}`).join(', ')}`,
    );
    console.log(`   Stale 기준: ${config.reminder.staleHours}시간`);
    console.log(`   체크 주기: ${config.reminder.checkIntervalMinutes}분\n`);

    readyClient.user.setPresence({
      activities: [{ name: `PR 리뷰 감시 중 👀` }],
      status: 'online',
    });
  });

  // 슬래시 커맨드 인터랙션 처리
  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) {
      console.warn(`[Bot] 알 수 없는 커맨드: /${interaction.commandName}`);
      return;
    }

    try {
      await command.execute(interaction);
    } catch (err) {
      console.error(`[Bot] 커맨드 오류 (/${interaction.commandName}):`, err);
      const errorReply = {
        content: `❌ 커맨드 실행 중 오류가 발생했습니다: ${err.message}`,
        ephemeral: true,
      };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(errorReply).catch(() => {});
      } else {
        await interaction.reply(errorReply).catch(() => {});
      }
    }
  });

  return client;
}

module.exports = { createBot };
