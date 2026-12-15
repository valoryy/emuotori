import { EmbedBuilder, MessageFlags } from 'discord.js';
import { InteractionHelper } from '../../../utils/interactionHelper.js';
import { logger } from '../../../utils/logger.js';
import { handleInteractionError, createError, ErrorTypes } from '../../../utils/errorHandler.js';
import { getColor } from '../../../config/bot.js';
import { logEvent, EVENT_TYPES } from '../../../services/loggingService.js';
import { getReactionRoleMessage } from '../../../services/reactionRoleService.js';

const DANGEROUS = ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'ManageWebhooks', 'BanMembers', 'KickMembers', 'MentionEveryone'];

function reply(interaction, text, color = 'error') {
    return interaction.editReply({ embeds: [new EmbedBuilder().setDescription(text).setColor(getColor(color))] });
}

export async function execute(interaction, client, args = []) {
    try {
        if (!(await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral }))) return;

        if (!interaction.inGuild() || !interaction.guild || !interaction.member) {
            throw createError('Reaction role button used outside a guild', ErrorTypes.VALIDATION,
                'This reaction role button can only be used inside a server.', { userId: interaction.user.id });
        }

        const roleId = args[0];
        const data = await getReactionRoleMessage(client, interaction.guildId, interaction.message.id);
        if (!data) return reply(interaction, '❌ This reaction role message is no longer active.');

        const available = Array.isArray(data.roles) ? data.roles : Object.values(data.roles || {});
        if (!roleId || !available.includes(roleId)) return reply(interaction, '❌ This role is no longer part of this panel.');

        const role = interaction.guild.roles.cache.get(roleId);
        if (!role) return reply(interaction, '❌ That role no longer exists.');

        const me = interaction.guild.members.me ?? await interaction.guild.members.fetchMe().catch(() => null);
        if (!me) throw createError('Unable to fetch bot member', ErrorTypes.PERMISSION, 'I could not verify my server permissions. Please try again.', { guildId: interaction.guildId });
        if (!me.permissions.has('ManageRoles')) throw createError('Bot missing ManageRoles', ErrorTypes.PERMISSION, 'I do not have permission to manage roles in this server.', { guildId: interaction.guildId });

        if (role.managed || role.permissions.has(DANGEROUS) || role.position >= me.roles.highest.position) {
            logger.warn(`Blocked reaction role toggle for protected role ${role.name} (${roleId})`);
            return reply(interaction, `⚠️ I can't assign **${role.name}** (permission issue).`);
        }

        const member = interaction.member;
        const has = member.roles.cache.has(roleId);
        if (has) await member.roles.remove(role); else await member.roles.add(role);

        await reply(interaction, has ? `❌ Removed **${role.name}**.` : `✅ Added **${role.name}**.`, 'success');

        await logEvent({
            client,
            guildId: interaction.guildId,
            eventType: EVENT_TYPES.REACTION_ROLE_UPDATE,
            data: {
                description: `Reaction roles updated for ${member.user.tag}`,
                userId: member.user.id,
                channelId: interaction.channelId,
                fields: [
                    { name: '👤 Member', value: `${member.user.tag} (${member.user.id})`, inline: false },
                    { name: has ? '❌ Role Removed' : '✅ Role Added', value: role.name, inline: false }
                ]
            }
        }).catch(e => logger.warn('Failed to log reaction role update:', e));
    } catch (error) {
        await handleInteractionError(interaction, error, { type: 'button', customId: 'reaction_roles' });
    }
}

export default { name: 'reaction_roles', execute };
