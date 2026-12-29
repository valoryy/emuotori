import { MessageFlags } from 'discord.js';

const dashboardOwners = new Map();
const DEFAULT_DASHBOARD_TIMEOUT_MS = 10 * 60 * 1000;

export async function registerPublicDashboard(interaction, {
  message = null,
  timeoutMs = DEFAULT_DASHBOARD_TIMEOUT_MS,
} = {}) {
  const dashboardMessage = message || await interaction.fetchReply();
  if (!dashboardMessage?.id) {
    throw new Error('Could not find the public dashboard message to register access.');
  }

  const registration = {
    userId: interaction.user.id,
    expiresAt: Date.now() + timeoutMs,
  };
  dashboardOwners.set(dashboardMessage.id, registration);

  const timer = setTimeout(() => {
    if (dashboardOwners.get(dashboardMessage.id) === registration) {
      dashboardOwners.delete(dashboardMessage.id);
    }
  }, timeoutMs);
  timer.unref?.();

  return dashboardMessage;
}

export async function rejectPublicDashboardViewer(interaction) {
  if (!interaction.isButton() && !interaction.isAnySelectMenu()) {
    return false;
  }

  const registration = dashboardOwners.get(interaction.message?.id);
  if (!registration) {
    return false;
  }

  if (registration.expiresAt <= Date.now()) {
    dashboardOwners.delete(interaction.message.id);
    return false;
  }

  if (registration.userId === interaction.user.id) {
    return false;
  }

  await interaction.reply({
    content: 'Only the person who opened this dashboard can use its controls.♡',
    flags: MessageFlags.Ephemeral,
    allowedMentions: { parse: [] },
  });
  return true;
}
