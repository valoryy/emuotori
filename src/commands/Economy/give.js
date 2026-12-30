import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import { getEconomyData, setEconomyData, formatPyon } from '../../utils/economy.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { TitanBotError, ErrorTypes } from '../../utils/errorHandler.js';
import { logger } from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('give')
        .setDescription('Give some of your pyon pyons to someone!')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('Who gets your pyon pyons?')
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option
                .setName('amount')
                .setDescription('How many pyon pyons do you give?')
                .setRequired(true)
                .setMinValue(1)
        ),

    async execute(interaction, config, client) {
        const sender = interaction.user;
        const receiver = interaction.options.getUser('user');
        const amount = interaction.options.getInteger('amount');

        if (receiver.bot) {
            throw new TitanBotError(
                'Cannot give pyon pyons to a bot',
                ErrorTypes.VALIDATION,
                'Boo! Emu cannot give pyon pyons to a bot!♡'
            );
        }

        if (receiver.id === sender.id) {
            throw new TitanBotError(
                'Cannot give pyon pyons to self',
                ErrorTypes.VALIDATION,
                'Ehehe! You cannot give pyon pyons to yourself!♡'
            );
        }

        await InteractionHelper.safeDefer(interaction, {});

        const senderData = await getEconomyData(client, sender.id);
        if (senderData.wallet < amount) {
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [
                    new EmbedBuilder()
                        .setColor('#FF66BB')
                        .setDescription(`Boo! Emu needs more pyon pyons for that! You only have **${formatPyon(senderData.wallet)}**!♡`)
                ],
            });
            return;
        }

        const receiverData = await getEconomyData(client, receiver.id);

        senderData.wallet -= amount;
        receiverData.wallet += amount;

        const senderSaved = await setEconomyData(client, sender.id, senderData);
        const receiverSaved = senderSaved ? await setEconomyData(client, receiver.id, receiverData) : false;

        if (!receiverSaved) {
            if (senderSaved) {
                // Put the pyon pyons back if the receiver could not be saved.
                senderData.wallet += amount;
                await setEconomyData(client, sender.id, senderData);
            }
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [
                    new EmbedBuilder()
                        .setColor('#FF66BB')
                        .setDescription('Uwahhh!!☆ Emu could not deliver your pyon pyons... please try again in a moment!♡')
                ],
            });
            return;
        }

        const senderName = sender.displayName || sender.username;
        const receiverName = receiver.displayName || receiver.username;

        const embed = new EmbedBuilder()
            .setColor('#FF66BB')
            .setTitle('✨ pyon pyon delivery! ✨')
            .setDescription(`> ${senderName} gave **${formatPyon(amount)}** to ${receiverName}! pyon pyon☆`)
            .addFields({
                name: 'your pyon pyons now',
                value: `${formatPyon(senderData.wallet)} ✨`,
                inline: true,
            });

        await InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
        logger.info(`[PYON] ${sender.id} gave ${amount} pyon pyons to ${receiver.id}`);
    },
};
