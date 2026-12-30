import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { shopItems, getItemById } from '../../config/shop/items.js';
import { getEconomyData, setEconomyData, formatPyon, PYON_EMOJI } from '../../utils/economy.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('buy')
        .setDescription('Buy something cute from Emu\'s Wonder Stage Shop!')
        .addStringOption(option =>
            option
                .setName('item')
                .setDescription('Which item do you want?')
                .setRequired(true)
                .addChoices(
                    ...shopItems.map(item => ({
                        name: `${item.emoji} ${item.name} (${PYON_EMOJI} ${item.price} pyon pyons)`,
                        value: item.id,
                    }))
                )
        ),

    async execute(interaction, config, client) {
        const itemId = interaction.options.getString('item');
        const item = getItemById(itemId);

        await InteractionHelper.safeDefer(interaction);

        if (!item) {
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [
                    new EmbedBuilder()
                        .setColor('#FF66BB')
                        .setDescription('Boo! Emu cannot find that item in the shop!♡')
                ],
            });
            return;
        }

        const userId = interaction.user.id;
        const data = await getEconomyData(client, userId);

        if (data.wallet < item.price) {
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [
                    new EmbedBuilder()
                        .setColor('#FF66BB')
                        .setTitle('boo... not enough pyon pyons!')
                        .setDescription(
                            `${item.emoji} **${item.name}** costs **${formatPyon(item.price)}**.\n` +
                            `You only have **${formatPyon(data.wallet)}**! Try \`/kira\` or \`/daily\`! pyon pyon☆`
                        )
                ],
            });
            return;
        }

        data.wallet -= item.price;
        const owned = (data.inventory[item.id] || 0) + 1;
        data.inventory[item.id] = owned;

        const saved = await setEconomyData(client, userId, data);
        if (!saved) {
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [
                    new EmbedBuilder()
                        .setColor('#FF66BB')
                        .setDescription('Uwahhh!!☆ Emu could not save your item... please try again in a moment!♡')
                ],
            });
            return;
        }

        const embed = new EmbedBuilder()
            .setColor('#FF66BB')
            .setTitle('✨ shopping success! ✨')
            .setDescription(`Emu wrapped your ${item.emoji} **${item.name}** for you! pyon pyon☆\n> ${item.description}`)
            .addFields(
                { name: 'you own', value: `${item.emoji} × ${owned}`, inline: true },
                { name: 'pyon pyons left', value: `${formatPyon(data.wallet)} ☆`, inline: true }
            );

        await InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
        logger.info(`[PYON] ${userId} bought ${item.id} for ${item.price}`);
    },
};
