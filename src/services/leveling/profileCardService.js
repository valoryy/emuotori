// profileCardService.js — stores per-user level profile card customization.

import { logger } from '../../utils/logger.js';
import { getUserProfileCardKey } from '../../utils/database/keys.js';
import { DEFAULT_BAR_COLOR } from './cardRenderer.js';

export async function getProfileCardSettings(client, guildId, userId) {
  const fallback = { bannerUrl: null, barColor: DEFAULT_BAR_COLOR };
  try {
    if (!guildId || !userId) return fallback;
    const key = getUserProfileCardKey(guildId, userId);
    const data = await client.db.get(key);
    if (!data || typeof data !== 'object') return fallback;

    const bannerUrl = typeof data.bannerUrl === 'string' && data.bannerUrl.length > 0
      ? data.bannerUrl
      : null;
    const barColor = typeof data.barColor === 'string' && /^#[0-9a-f]{6}$/i.test(data.barColor)
      ? data.barColor.toLowerCase()
      : DEFAULT_BAR_COLOR;

    return { bannerUrl, barColor };
  } catch (error) {
    logger.error(`Error getting profile card settings for user ${userId}:`, error);
    return fallback;
  }
}

export async function saveProfileCardSettings(client, guildId, userId, settings) {
  try {
    if (!guildId || !userId) return false;
    const key = getUserProfileCardKey(guildId, userId);
    const payload = {
      bannerUrl: typeof settings?.bannerUrl === 'string' && settings.bannerUrl ? settings.bannerUrl : null,
      barColor: typeof settings?.barColor === 'string' && /^#[0-9a-f]{6}$/i.test(settings.barColor)
        ? settings.barColor.toLowerCase()
        : DEFAULT_BAR_COLOR,
    };
    await client.db.set(key, payload);
    return true;
  } catch (error) {
    logger.error(`Error saving profile card settings for user ${userId}:`, error);
    return false;
  }
}

export async function deleteProfileCardSettings(client, guildId, userId) {
  try {
    if (!guildId || !userId) return false;
    const key = getUserProfileCardKey(guildId, userId);
    await client.db.delete(key);
    return true;
  } catch (error) {
    logger.error(`Error deleting profile card settings for user ${userId}:`, error);
    return false;
  }
}
