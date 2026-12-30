import { SlashCommandBuilder, AttachmentBuilder } from 'discord.js';
import { logger } from '../../utils/logger.js';
import { ErrorTypes, replyUserError } from '../../utils/errorHandler.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { getUserLevelData, getLevelingConfig, getXpNeededForNextLevel, getLeaderboard } from '../../services/leveling/leveling.js';
import {
  getProfileCardSettings,
  saveProfileCardSettings,
  deleteProfileCardSettings,
} from '../../services/leveling/profileCardService.js';
import {
  renderProfileCard,
  prepareBannerImage,
  normalizeHexColor,
  DEFAULT_BAR_COLOR,
} from '../../services/leveling/cardRenderer.js';

const MAX_BANNER_BYTES = 8 * 1024 * 1024;

export default {
  data: new SlashCommandBuilder()
    .setName('profilecard')
    .setDescription('View or customize your level profile card')
    .addAttachmentOption((option) =>
      option
        .setName('banner')
        .setDescription('Image to use as your card banner')
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName('banner_url')
        .setDescription('Image link (https://...) to use as your card banner')
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName('color')
        .setDescription('Meter bar color as hex, for example #ff66bb')
        .setRequired(false)
    )
    .addBooleanOption((option) =>
      option
        .setName('reset')
        .setDescription('Reset your banner and meter color to default')
        .setRequired(false)
    )
    .setDMPermission(false),
  category: 'Leveling',

  async execute(interaction, config, client) {
    await InteractionHelper.safeDefer(interaction);

    const levelingConfig = await getLevelingConfig(client, interaction.guildId);
    if (!levelingConfig?.enabled) {
      await InteractionHelper.safeEditReply(interaction, {
        embeds: [
          {
            color: 0xFF66BB,
            description: 'The leveling system is currently disabled on this server.',
          },
        ],
      });
      return;
    }

    const guildId = interaction.guildId;
    const userId = interaction.user.id;
    const bannerAttachment = interaction.options.getAttachment?.('banner') || null;
    const bannerUrlInput = interaction.options.getString('banner_url');
    const colorInput = interaction.options.getString('color');
    const reset = interaction.options.getBoolean('reset') === true;

    const settings = await getProfileCardSettings(client, guildId, userId);
    let changed = false;

    if (reset) {
      await deleteProfileCardSettings(client, guildId, userId);
      settings.bannerUrl = null;
      settings.barColor = DEFAULT_BAR_COLOR;
      changed = true;
    }

    if (colorInput) {
      const normalized = normalizeHexColor(colorInput);
      if (!normalized) {
        return replyUserError(interaction, {
          type: ErrorTypes.VALIDATION,
          message: 'Color must be a hex code with 6 digits, for example **#ff66bb**.',
        });
      }
      settings.barColor = normalized;
      changed = true;
    }

    if (bannerAttachment) {
      if (!bannerAttachment.contentType?.startsWith('image/')) {
        return replyUserError(interaction, {
          type: ErrorTypes.VALIDATION,
          message: 'The banner must be an image (png, jpg, gif, webp).',
        });
      }
      if (bannerAttachment.size && bannerAttachment.size > MAX_BANNER_BYTES) {
        return replyUserError(interaction, {
          type: ErrorTypes.VALIDATION,
          message: 'The banner image is too big. Use an image under **8 MB**.',
        });
      }
      try {
        const res = await fetch(bannerAttachment.url, { signal: AbortSignal.timeout(10000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buffer = Buffer.from(await res.arrayBuffer());
        settings.bannerUrl = await prepareBannerImage(buffer);
        changed = true;
      } catch (error) {
        logger.warn(`Failed to process profile banner for user ${userId}: ${error.message}`);
        return replyUserError(interaction, {
          type: ErrorTypes.USER_INPUT,
          message: 'Could not read that banner image. Try another image file.',
        });
      }
    } else if (bannerUrlInput) {
      const url = bannerUrlInput.trim();
      if (!/^https?:\/\//i.test(url)) {
        return replyUserError(interaction, {
          type: ErrorTypes.VALIDATION,
          message: 'Banner link must start with **http://** or **https://**.',
        });
      }
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.startsWith('image/')) throw new Error('Not an image');
        const buffer = Buffer.from(await res.arrayBuffer());
        if (buffer.length > MAX_BANNER_BYTES) throw new Error('Image too big');
        settings.bannerUrl = await prepareBannerImage(buffer);
        changed = true;
      } catch (error) {
        logger.warn(`Failed to fetch profile banner URL for user ${userId}: ${error.message}`);
        return replyUserError(interaction, {
          type: ErrorTypes.USER_INPUT,
          message: 'Could not load an image from that link. Check the link and try again.',
        });
      }
    }

    if (changed) {
      await saveProfileCardSettings(client, guildId, userId, settings);
    }

    const userData = await getUserLevelData(client, guildId, userId);
    const level = userData?.level ?? 0;
    const xp = userData?.xp ?? 0;
    const xpNeeded = getXpNeededForNextLevel(level);

    let rank = 0;
    try {
      const leaderboard = await getLeaderboard(client, guildId, 100);
      const index = leaderboard.findIndex((entry) => entry.userId === userId);
      if (index >= 0) rank = index + 1;
    } catch (error) {
      logger.debug(`Could not compute rank for user ${userId}: ${error.message}`);
    }

    const image = await renderProfileCard({
      displayName: interaction.member?.displayName || interaction.user.username,
      avatarUrl: interaction.user.displayAvatarURL({ extension: 'png', size: 256 }),
      bannerUrl: settings.bannerUrl,
      level,
      rank,
      xp,
      xpNeeded,
      barColor: settings.barColor,
    });

    const attachment = new AttachmentBuilder(image, { name: 'profilecard.png' });
    await InteractionHelper.safeEditReply(interaction, changed
      ? { content: 'Your profile card is updated.', files: [attachment] }
      : { files: [attachment] });
  }
};
