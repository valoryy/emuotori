import { getAFKKey } from '../utils/database.js';

const DEFAULT_AFK_REASON = 'I am away right now.';

export function formatAfkDuration(setAt, now = Date.now()) {
  if (setAt == null || setAt === '') {
    return 'an unknown amount of time';
  }

  const startedAt = new Date(setAt).getTime();
  if (!Number.isFinite(startedAt)) {
    return 'an unknown amount of time';
  }

  const elapsedSeconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  if (elapsedSeconds < 60) {
    return `${elapsedSeconds} second${elapsedSeconds === 1 ? '' : 's'}`;
  }

  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  const hours = Math.floor(elapsedMinutes / 60);
  const minutes = elapsedMinutes % 60;
  const parts = [];

  if (hours > 0) {
    parts.push(`${hours} hour${hours === 1 ? '' : 's'}`);
  }
  if (minutes > 0) {
    parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`);
  }

  return parts.join(' and ');
}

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
        `Welcome back, ${message.author}! You were away for ${formatAfkDuration(authorStatus.setAt)}. Your AFK status is cleared!☆♡`,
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
      content: `${user} is AFK: ${status.reason} · Away for ${formatAfkDuration(status.setAt)}♡`,
      allowedMentions: { parse: [] },
    });
  }
}
