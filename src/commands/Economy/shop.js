import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { shopItems } from '../../config/shop/items.js';
import { formatPyon } from '../../utils/economy.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

export default {
    data: new SlashCommandBuilder()
        .setName('shop')
        .setDescription('Visit Emu\'s Wonder Stage Shop!'),

    async execute(interaction, config, client) {
        await InteractionHelper.safeDefer(interaction);

        const lines = shopItems.map(item =>
            `${item.emoji} **${item.name}** — ${formatPyon(item.price)}\n> ${item.description}\n> use \`/buy item:${item.id}\``
        );

        const embed = new EmbedBuilder()
            .setColor('#FF66BB')
            .setTitle('🎪 Wonder Stage Shop ☆')
            .setDescription(`Welcome to Emu's shop! Everything here is bought with pyon pyons! ✨\n\n${lines.join('\n\n')}`)
            .setFooter({ text: 'wonderhoy! buy something cute!♡' });

        await InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
    },
};
