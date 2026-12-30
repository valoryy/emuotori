import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, MessageFlags } from 'discord.js';
import { getEconomyData, setEconomyData, formatPyon, formatCooldown, PYON_EMOJI } from '../../utils/economy.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';

const KIRA_COOLDOWN = 10 * 60 * 1000;
const STAR_COUNT = 10;
const CELL_COUNT = 9;
const STAR_TIME_MS = 1500;
const GAP_MS = 600;
const GAME_TIME_MS = 60000;
const PYON_PER_STAR = 10;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default {
    data: new SlashCommandBuilder()
        .setName('kira')
        .setDescription('Catch falling kira kira stars in your basket for pyon pyons!'),

    async execute(interaction, config, client) {
        const userId = interaction.user.id;
        const displayName = interaction.user.displayName || interaction.user.username;
        const now = Date.now();
        const data = await getEconomyData(client, userId);

        const remaining = data.lastKira + KIRA_COOLDOWN - now;
        if (remaining > 0) {
            await InteractionHelper.safeReply(interaction, {
                embeds: [
                    new EmbedBuilder()
                        .setColor('#FF66BB')
                        .setTitle('ehehe, the stars are resting! ☆')
                        .setDescription(`The next star catch is ready in **${formatCooldown(remaining)}**!♡`)
                ],
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        await InteractionHelper.safeDefer(interaction, {});

        // Lock the cooldown now so the same user cannot start two games at once.
        data.lastKira = now;
        await setEconomyData(client, userId, data);

        const gameId = interaction.id.slice(-10);

        const buildEmbed = (title, description) =>
            new EmbedBuilder()
                .setColor('#FF66BB')
                .setTitle(title)
                .setDescription(description)
                .setFooter({ text: 'catch the falling stars in your basket! pyon pyon☆' });

        const buildRows = (starAt, disabled = false) => {
            const rows = [];
            for (let row = 0; row < 3; row++) {
                const actionRow = new ActionRowBuilder();
                for (let col = 0; col < 3; col++) {
                    const index = row * 3 + col;
                    const isStar = index === starAt;
                    actionRow.addComponents(
                        new ButtonBuilder()
                            .setCustomId(`kira:${gameId}:${index}`)
                            .setLabel(isStar ? '⭐' : '・')
                            .setStyle(isStar ? ButtonStyle.Primary : ButtonStyle.Secondary)
                            .setDisabled(disabled)
                    );
                }
                rows.push(actionRow);
            }
            return rows;
        };

        const startEmbed = buildEmbed(
            'kira☆kira star catch!!',
            `${displayName}, get your basket ready!! 🧺\n⭐ Stars will fall on the grid, one at a time.\nClick the ⭐ button fast to catch it!\nCatch a star = **${PYON_EMOJI} ${PYON_PER_STAR} pyon pyons**!`
        );

        let running = true;

        const edit = async (payload) => {
            try {
                await interaction.editReply(payload);
                return true;
            } catch (error) {
                running = false;
                logger.debug(`[PYON] Kira edit failed: ${error.message}`);
                return false;
            }
        };

        await edit({ embeds: [startEmbed], components: buildRows(-1) });

        let message;
        try {
            message = await interaction.fetchReply();
        } catch (error) {
            running = false;
            logger.warn(`[PYON] Kira could not fetch game message: ${error.message}`);
        }

        let starIndex = -1;
        let caught = 0;
        let round = 0;
        let collector = null;

        if (message && typeof message.createMessageComponentCollector === 'function') {
            collector = message.createMessageComponentCollector({
                componentType: ComponentType.Button,
                time: GAME_TIME_MS,
            });

            collector.on('collect', async (buttonInteraction) => {
                try {
                    if (buttonInteraction.user.id !== userId) {
                        await buttonInteraction.reply({
                            content: `⭐ this is ${displayName}'s star game! run /kira to play your own☆`,
                            flags: MessageFlags.Ephemeral,
                        });
                        return;
                    }

                    if (!buttonInteraction.deferred && !buttonInteraction.replied) {
                        await buttonInteraction.deferUpdate();
                    }

                    const clickedIndex = Number(buttonInteraction.customId.split(':')[2]);
                    if (clickedIndex === starIndex) {
                        starIndex = -1;
                        caught += 1;
                        await edit({
                            embeds: [
                                buildEmbed(
                                    'kira☆kira star catch!!',
                                    `round ${round}/${STAR_COUNT} • caught: ${caught} ⭐\nNice catch!! Emu claps for you! pyon pyon☆`
                                )
                            ],
                            components: buildRows(-1),
                        });
                    }
                } catch (error) {
                    logger.debug(`[PYON] Kira button error: ${error.message}`);
                }
            });

            collector.on('error', (error) => {
                logger.warn(`[PYON] Kira collector error: ${error.message}`);
            });
        }

        for (let roundNumber = 1; roundNumber <= STAR_COUNT && running; roundNumber++) {
            round = roundNumber;
            await sleep(GAP_MS);
            if (!running) break;

            const nextStar = Math.floor(Math.random() * CELL_COUNT);
            starIndex = nextStar;

            const shown = await edit({
                embeds: [
                    buildEmbed(
                        'kira☆kira star catch!!',
                        `round ${roundNumber}/${STAR_COUNT} • caught: ${caught} ⭐\n⭐ A star is falling!! Click it quick!!`
                    )
                ],
                components: buildRows(nextStar),
            });
            if (!shown) break;

            await sleep(STAR_TIME_MS);
            if (!running) break;

            if (starIndex === nextStar) {
                starIndex = -1;
            }

            await edit({
                embeds: [
                    buildEmbed(
                        'kira☆kira star catch!!',
                        `round ${roundNumber}/${STAR_COUNT} • caught: ${caught} ⭐\n${caught > 0 ? 'keep going!! pyon pyon☆' : 'get ready for the next star...'}`
                    )
                ],
                components: buildRows(-1),
            });
        }

        running = false;
        starIndex = -1;
        if (collector && !collector.ended) {
            collector.stop('finished');
        }

        const earned = caught * PYON_PER_STAR;
        const freshData = await getEconomyData(client, userId);
        freshData.wallet += earned;
        freshData.lastKira = Date.now();
        const saved = await setEconomyData(client, userId, freshData);

        let title;
        let description;
        if (caught === STAR_COUNT) {
            title = '🌟 PERFECT! WONDERHOY!! 🌟';
            description = `You caught ALL ${STAR_COUNT} stars!! Emu is SO proud of you!! pyon pyon☆\nYou got **${formatPyon(earned)}**!`;
        } else if (caught === 0) {
            title = 'kira☆kira star catch... ☆';
            description = `Boo... no stars this time! The stars fell too fast!♡\nYou got **0 pyon pyons**... try again later!`;
        } else {
            title = '✨ kira☆kira star catch!! ✨';
            description = `You caught **${caught}/${STAR_COUNT}** stars! Emu cheers for you!! pyon pyon☆\nYou got **${formatPyon(earned)}**!`;
        }

        const resultEmbed = new EmbedBuilder()
            .setColor('#FF66BB')
            .setTitle(title)
            .setDescription(saved ? description : `${description}\n\nUwahhh!!☆ Emu could not save your pyon pyons... please try again later!♡`)
            .setFooter({ text: 'come back later for another star catch!♡' });

        if (saved) {
            resultEmbed.addFields({ name: 'your pyon pyons now', value: `${formatPyon(freshData.wallet)} ☆`, inline: true });
        }

        try {
            await interaction.editReply({ embeds: [resultEmbed], components: buildRows(-1, true) });
        } catch (error) {
            logger.debug(`[PYON] Kira final edit failed: ${error.message}`);
        }

        logger.info(`[PYON] Kira game by ${userId}: caught ${caught}/${STAR_COUNT}, earned ${earned}`);
    },
};
