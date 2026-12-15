// welcome.js

import { EmbedBuilder } from 'discord.js';
import { getColor } from '../config/bot.js';
import { logger } from './logger.js';

const DEFAULT_TEMPLATES = {
    welcome: 'Welcome {user} to {server}!',
    goodbye: '{user.tag} has left the server.'
};

function replaceAll(message, token, value) {
    if (value === undefined || value === null) {
        return message;
    }
    return message.split(token).join(String(value));
}

export function truncateForEmbedField(value, maxLength = 1024) {
    const text = String(value ?? '').trim();
    if (!text) {
        return '—';
    }
    return text.length <= maxLength ? text : `${text.slice(0, maxLength - 1)}…`;
}

// Turns :name: shortcodes into custom emojis the bot can see (this server first, then any server
// the bot is in). Full <:name:id> emojis and unknown shortcodes are left untouched.
export function resolveCustomEmojis(text, guild) {
    if (typeof text !== 'string' || !text.includes(':')) return text;
    const pools = [guild?.emojis?.cache, guild?.client?.emojis?.cache].filter(Boolean);
    if (pools.length === 0) return text;
    return text.replace(/(?<!<a?):([A-Za-z0-9_]{2,32}):(?!\d)/g, (match, name) => {
        for (const pool of pools) {
            const emoji = pool.find(e => e.name === name && e.available !== false);
            if (emoji) return emoji.toString();
        }
        return match;
    });
}

export function formatWelcomeMessage(message, data) {
    
    if (typeof message !== 'string') return '';
    if (!message) return '';
    if (!data || typeof data !== 'object') return message;

    const user = data?.user;
    const guild = data?.guild;

    if (!user || typeof user !== 'object') {
        logger.warn('Invalid user object passed to formatWelcomeMessage');
    }
    if (!guild || typeof guild !== 'object') {
        logger.warn('Invalid guild object passed to formatWelcomeMessage');
    }

    const tokens = {
        '{user}': user?.toString?.() || 'User',
        '{user.mention}': user?.toString?.() || 'User',
        '{user.tag}': user?.tag || 'Unknown#0000',
        '{user.username}': user?.username || 'Unknown',
        '{username}': user?.username || 'Unknown',
        '{user.discriminator}': user?.discriminator || '0000',
        '{user.id}': user?.id || 'unknown',
        '{user.avatar}': user?.displayAvatarURL?.({ extension: 'png', size: 512 }) || '',
        '{server.icon}': guild?.iconURL?.({ extension: 'png', size: 512 }) || '',
        '{server}': guild?.name || 'Server',
        '{server.name}': guild?.name || 'Server',
        '{guild.name}': guild?.name || 'Server',
        '{guild.id}': guild?.id || 'unknown',
        '{guild.memberCount}': guild?.memberCount?.toString?.() || '0',
        '{memberCount}': guild?.memberCount?.toString?.() || '0',
        '{membercount}': guild?.memberCount?.toString?.() || '0'
    };

    let result = message;
    for (const [token, value] of Object.entries(tokens)) {
        if (value === undefined || value === null) continue;
        result = replaceAll(result, token, String(value));
    }

    return resolveCustomEmojis(result, guild);
}

export function getDefaultWelcomeMessage() {
    return DEFAULT_TEMPLATES.welcome;
}

export function getDefaultGoodbyeMessage() {
    return DEFAULT_TEMPLATES.goodbye;
}

// Resolves an embed thumbnail/image setting to a usable http(s) URL.
// Accepts a URL or a token like {user.avatar} / {server.icon}. Returns null if unset or invalid.
export function resolveEmbedUrl(value, data) {
    if (typeof value !== 'string' || !value.trim()) return null;
    const url = formatWelcomeMessage(value.trim(), data);
    try {
        return ['http:', 'https:'].includes(new URL(url).protocol) ? url : null;
    } catch {
        return null;
    }
}


// Builds the welcome or goodbye embed from a saved config. Used by the join/leave events and by
// /greet test, so the test shows exactly what members get.
export function buildGreetEmbed(kind, cfg, data) {
    const isWelcome = kind === 'welcome';
    const { user, guild } = data;
    const embedCfg = (isWelcome ? cfg.welcomeEmbed : cfg.leaveEmbed) || {};

    const message = formatWelcomeMessage(
        isWelcome
            ? cfg.welcomeMessage || embedCfg.description || 'Welcome {user} to {server}!'
            : cfg.leaveMessage || embedCfg.description || '{user} has left the server.',
        data
    );
    const title = formatWelcomeMessage(embedCfg.title ?? (isWelcome ? '🎉 Welcome!' : '👋 Goodbye'), data);
    const footer = embedCfg.footer
        ? formatWelcomeMessage(embedCfg.footer, data)
        : (isWelcome ? `Welcome to ${guild.name}!` : `Goodbye from ${guild.name}!`);

    const embed = new EmbedBuilder()
        .setColor(embedCfg.color || getColor(isWelcome ? 'success' : 'error'))
        .setDescription(message)
        .setTimestamp()
        .setFooter({ text: footer });
    if (title) embed.setTitle(title);

    const thumb = embedCfg.thumbnail;
    const thumbnailUrl = typeof thumb === 'string' && thumb.trim()
        ? resolveEmbedUrl(thumb, data)
        : (thumb === false ? null : user.displayAvatarURL());
    if (thumbnailUrl) embed.setThumbnail(thumbnailUrl);

    const rawImage = isWelcome
        ? cfg.welcomeImage || embedCfg.image?.url
        : (typeof embedCfg.image === 'string' ? embedCfg.image : embedCfg.image?.url);
    const imageUrl = resolveEmbedUrl(rawImage, data);
    if (imageUrl) embed.setImage(imageUrl);

    return { embed, message };
}
