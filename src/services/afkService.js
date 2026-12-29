import { getAFKKey } from '../utils/database.js';

const DEFAULT_AFK_REASON = 'I am away right now.';

export async function getAfkStatus(client, guildId, userId) {
  const status = await client.db.get(getAFKKey(guildId, userId), null);
  if (!status || typeof status !== 'object') {
    return null;
  }

  const expiresAt = status.expiresAt ? new Date(status.expiresAt).getTime() : null;
  if (expiresAt && expiresAt <= Date.now()) {
    await client.db.delete(getAFKKey(guildId, userId));
    return null;
  }

  return {
    reason: String(status.reason || DEFAULT_AFK_REASON),
    setAt: status.setAt ? new Date(status.setAt) : null,
  };
}

export async function setAfkStatus(client, guildId, userId, reason = '') {
  const normalizedReason = String(reason || '').trim() || DEFAULT_AFK_REASON;
  await client.db.set(getAFKKey(guildId, userId), {
    reason: normalizedReason,
    setAt: new Date().toISOString(),
  });
  return normalizedReason;
}

export async function clearAfkStatus(client, guildId, userId) {
  const status = await getAfkStatus(client, guildId, userId);
  if (!status) {
    return null;
  }

  await client.db.delete(getAFKKey(guildId, userId));
  return status;
}

export async function handleAfkMessage(message, client, { skipAuthorClear = false } = {}) {
  if (!skipAuthorClear) {
    const authorStatus = await clearAfkStatus(client, message.guild.id, message.author.id);
    if (authorStatus) {
      await message.channel.send(
        `Welcome back, ${message.author}! Your AFK status is cleared!☆♡`,
      );
    }
  }

  for (const user of message.mentions.users.values()) {
    if (user.bot || user.id === message.author.id) {
      continue;
    }

    const status = await getAfkStatus(client, message.guild.id, user.id);
    if (!status) {
      continue;
    }

    await message.channel.send({
      content: `${user} is AFK: ${status.reason}♡`,
      allowedMentions: { parse: [] },
    });
  }
}
