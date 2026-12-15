import { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } from 'discord.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';
import { handleInteractionError, TitanBotError, ErrorTypes, replyUserError } from '../../utils/errorHandler.js';
import { buildGreetEmbed } from '../../utils/welcome.js';
import { getWelcomeConfig } from '../../utils/database.js';
import greetDashboard from './modules/greet_dashboard.js';

export default {
    slashOnly: true,
    data: new SlashCommandBuilder()
        .setName('greet')
        .setDescription('Manage welcome & goodbye settings')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(subcommand =>
            subcommand
                .setName('dashboard')
                .setDescription('Open the welcome & goodbye configuration dashboard'),
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('test')
                .setDescription('Preview the welcome or goodbye embed as if you just joined or left')
                .addStringOption(option =>
                    option.setName('type')
                        .setDescription('Which message to preview')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Welcome', value: 'welcome' },
                            { name: 'Goodbye', value: 'goodbye' },
                        )),
        ),

    async execute(interaction, config, client) {
        try {
            if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
                return await replyUserError(interaction, { type: ErrorTypes.PERMISSION, message: 'You need the **Manage Server** permission to use `/greet`.' });
            }

            const subcommand = interaction.options.getSubcommand();

            switch (subcommand) {
                case 'dashboard':
                    return await greetDashboard.execute(interaction, config, client);
                case 'test': {
                    const kind = interaction.options.getString('type', true);
                    const cfg = await getWelcomeConfig(client, interaction.guild.id);
                    const { embed } = buildGreetEmbed(kind, cfg, {
                        user: interaction.user,
                        guild: interaction.guild,
                        member: interaction.member,
                    });
                    const label = kind === 'welcome' ? 'Welcome' : 'Goodbye';
                    const enabled = kind === 'welcome' ? cfg.enabled : cfg.goodbyeEnabled;
                    return await interaction.reply({
                        content: `**${label} preview** (only you can see this).${enabled ? '' : ` ${label} is currently **disabled**, so members will not get it until you enable it in \`/greet dashboard\`.`}`,
                        embeds: [embed],
                        flags: MessageFlags.Ephemeral,
                        allowedMentions: { parse: [] },
                    });
                }
                default:
                    logger.warn(`Unknown /greet subcommand: ${subcommand}`);
            }
        } catch (error) {
            if (error instanceof TitanBotError) {
                return await replyUserError(interaction, { type: ErrorTypes.CONFIGURATION, message: error.userMessage || 'Something went wrong.' });
            }
            await handleInteractionError(interaction, error, { command: 'greet' });
        }
    },
};