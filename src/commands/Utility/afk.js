import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { successEmbed } from '../../utils/embeds.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { setAfkStatus } from '../../services/afkService.js';

const MAX_AFK_REASON_LENGTH = 500;

export default {
  data: new SlashCommandBuilder()
    .setName('afk')
    .setDescription('Set an AFK status so the server knows you are away!☆')
    .addStringOption((option) =>
      option
        .setName('reason')
        .setDescription('Why are you away? (optional)')
        .setMaxLength(MAX_AFK_REASON_LENGTH)
        .setRequired(false),
    ),

  async execute(interaction, guildConfig, client) {
    const reason = await setAfkStatus(
      client,
      interaction.guildId,
      interaction.user.id,
      interaction.options.getString('reason'),
    );

    await interaction.channel.send({
      content: `${interaction.user} is now AFK: ${reason}♡`,
      allowedMentions: { parse: [] },
    });

    await InteractionHelper.safeReply(interaction, {
      embeds: [successEmbed('AFK status set!☆', `I’ll let everyone know you’re away: ${reason}♡`)],
      flags: MessageFlags.Ephemeral,
    });
  },
};
