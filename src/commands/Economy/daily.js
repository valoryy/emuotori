import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import { getEconomyData, setEconomyData, formatPyon, formatCooldown } from '../../utils/economy.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';

const DAILY_COOLDOWN = 24 * 60 * 60 * 1000;

// 100 to 1000 pyon pyons. Higher amounts are rarer. Weights add up to 1000.
const DAILY_POOL = [
    { amount: 100, weight: 380 },
    { amount: 200, weight: 240 },
    { amount: 300, weight: 150 },
    { amount: 400, weight: 90 },
    { amount: 500, weight: 55 },
    { amount: 600, weight: 35 },
    { amount: 700, weight: 25 },
    { amount: 800, weight: 15 },
    { amount: 900, weight: 8 },
    { amount: 1000, weight: 2 },
];

function rollDailyAmount() {
    const totalWeight = DAILY_POOL.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.floor(Math.random() * totalWeight);

    for (const entry of DAILY_POOL) {
        roll -= entry.weight;
        if (roll < 0) {
            return entry.amount;
        }
    }

    return DAILY_POOL[0].amount;
}

export default {
    data: new SlashCommandBuilder()
        .setName('daily')
        .setDescription('Open your daily Wonder Gift! 100 to 1000 pyon pyons!'),

    async execute(interaction, config, client) {
        const userId = interaction.user.id;
        const now = Date.now();
        const data = await getEconomyData(client, userId);

        const remaining = data.lastDaily + DAILY_COOLDOWN - now;
        if (remaining > 0) {
            await InteractionHelper.safeReply(interaction, {
                embeds: [
                    new EmbedBuilder()
                        .setColor('#FF66BB')
                        .setTitle('ehehe, one moment please! ☆')
                        .setDescription(`Your next Wonder Gift is ready in **${formatCooldown(remaining)}**!♡`)
                ],
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        await InteractionHelper.safeDefer(interaction, {});

        const earned = rollDailyAmount();
        data.wallet += earned;
        data.lastDaily = now;
        const saved = await setEconomyData(client, userId, data);

        if (!saved) {
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [
                    new EmbedBuilder()
                        .setColor('#FF66BB')
                        .setDescription('Uwahhh!!☆ Emu could not save your gift... please try again in a moment!♡')
                ],
            });
            return;
        }

        const displayName = interaction.user.displayName || interaction.user.username;
        const isJackpot = earned === 1000;

        const embed = new EmbedBuilder()
            .setColor('#FF66BB')
            .setTitle(isJackpot ? '🌟 WONDERHOY!! 1000 PYON PYONS!! 🌟' : '✨ wonder gift opened! ✨')
            .setDescription(
                isJackpot
                    ? `${displayName} opened the Wonder Gift and got **${formatPyon(earned)}**!! 🌟🌟\nYou are SO lucky today!! Emu is super duper happy for you!! pyon pyon☆`
                    : `${displayName} opened the Wonder Gift and got **${formatPyon(earned)}**! pyon pyon☆`
            )
            .addFields({
                name: 'your pyon pyons now',
                value: `${formatPyon(data.wallet)} ✨`,
                inline: true,
            })
            .setFooter({ text: 'come back tomorrow for another Wonder Gift!♡' });

        await InteractionHelper.safeEditReply(interaction, { embeds: [embed] });

        logger.info(`[PYON] Daily claimed by ${userId}: ${earned} (wallet: ${data.wallet})`);
    },
};
