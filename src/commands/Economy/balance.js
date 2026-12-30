import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import { getEconomyData, formatPyon } from '../../utils/economy.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

export default {
    data: new SlashCommandBuilder()
        .setName('balance')
        .setDescription('Check your or someone else\'s pyon pyons!')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('User to check pyon pyons for')
                .setRequired(false)
        ),

    async execute(interaction, config, client) {
        const targetUser = interaction.options.getUser('user') || interaction.user;

        if (targetUser.bot) {
            await InteractionHelper.safeReply(interaction, {
                embeds: [
                    new EmbedBuilder()
                        .setColor('#FF66BB')
                        .setDescription('Boo! Bots do not have pyon pyons!♡')
                ],
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        await InteractionHelper.safeDefer(interaction, {});

        const data = await getEconomyData(client, targetUser.id);
        const displayName = targetUser.displayName || targetUser.username;

        const content = targetUser.id === interaction.user.id
            ? `✨ 𓂃 Emu checks your pockets... 𓂃 ✨\n> ${displayName} has **${formatPyon(data.wallet)}**! pyon pyon☆`
            : `✨ 𓂃 Emu peeks at ${displayName}'s pockets... 𓂃 ✨\n> ${displayName} has **${formatPyon(data.wallet)}**! wonderhoy☆`;

        await InteractionHelper.safeEditReply(interaction, { content });
    },
};
