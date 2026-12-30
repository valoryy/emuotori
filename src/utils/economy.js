// economy.js — shared pyon pyon economy helpers (one balance per user, across all servers).

import { getPyonKey } from './database/keys.js';
import { logger } from './logger.js';

export const PYON_NAME = 'pyon pyons';
export const PYON_EMOJI = '🍭🐰';

function defaultData() {
    return {
        wallet: 0,
        lastDaily: 0,
        lastKira: 0,
        inventory: {},
    };
}

export function sanitizeAmount(value) {
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0) {
        return 0;
    }
    return Math.floor(number);
}

function sanitizeData(raw) {
    const base = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const inventory = base.inventory && typeof base.inventory === 'object' && !Array.isArray(base.inventory)
        ? base.inventory
        : {};

    return {
        ...base,
        wallet: sanitizeAmount(base.wallet),
        lastDaily: sanitizeAmount(base.lastDaily),
        lastKira: sanitizeAmount(base.lastKira),
        inventory,
    };
}

export function formatPyon(amount) {
    return `${PYON_EMOJI} ${sanitizeAmount(amount).toLocaleString('en-US')} ${PYON_NAME}`;
}

export function formatCooldown(ms) {
    if (!Number.isFinite(ms) || ms <= 0) {
        return 'now';
    }

    const totalSeconds = Math.ceil(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
}

export async function getEconomyData(client, userId) {
    try {
        if (!client?.db || typeof client.db.get !== 'function') {
            return defaultData();
        }

        const raw = await client.db.get(getPyonKey(userId), {});
        return sanitizeData({ ...defaultData(), ...(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) });
    } catch (error) {
        logger.error(`Error getting pyon pyon data for user ${userId}`, error);
        return defaultData();
    }
}

export async function setEconomyData(client, userId, data) {
    try {
        if (!client?.db || typeof client.db.set !== 'function') {
            return false;
        }

        await client.db.set(getPyonKey(userId), sanitizeData(data));
        return true;
    } catch (error) {
        logger.error(`Error saving pyon pyon data for user ${userId}`, error);
        return false;
    }
}

export async function addPyon(client, userId, amount) {
    const data = await getEconomyData(client, userId);
    data.wallet = sanitizeAmount(data.wallet + sanitizeAmount(amount));
    const saved = await setEconomyData(client, userId, data);
    return saved ? data : null;
}
