import { MEDIA_LIMITS } from '../config/mediaLimits.js';

const PROVIDERS = ['matterport', 'kuula', 'youtube', 'custom'];

const getAllowedPatterns = (provider) =>
  MEDIA_LIMITS.allowedTourProviders?.[provider] || [];

const isValidTourUrl = (embedUrl, provider) => {
  let url;
  try {
    url = new URL(embedUrl);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;
  const patterns = getAllowedPatterns(provider);
  return patterns.some((pattern) => pattern.test(embedUrl));
};

export const saveMyPropertyTour360 = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage 360 tours.',
    });
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({
      success: false,
      message: 'A valid tour payload is required.',
    });
  }

  const embedUrl =
    typeof body.embedUrl === 'string' ? body.embedUrl.trim() : '';
  const provider = body.provider;
  const caption =
    body.caption === undefined || body.caption === null
      ? null
      : typeof body.caption === 'string'
        ? body.caption.trim()
        : null;

  if (!embedUrl) {
    return res.status(400).json({
      success: false,
      message: 'An embed URL is required.',
    });
  }
  if (typeof body.caption === 'string' && body.caption.trim().length > 300) {
    return res.status(400).json({
      success: false,
      message: 'Caption must be 300 characters or fewer.',
    });
  }
  if (!PROVIDERS.includes(provider)) {
    return res.status(400).json({
      success: false,
      message: 'Provider must be matterport, kuula, youtube, or custom.',
    });
  }
  if (!isValidTourUrl(embedUrl, provider)) {
    return res.status(400).json({
      success: false,
      message: 'Embed URL must be an allowed 360 provider URL.',
    });
  }

  const property = req.property;
  property.tour360 = {
    embedUrl,
    provider,
    caption,
    createdAt: new Date(),
  };

  try {
    await property.save();
  } catch (error) {
    property.tour360 = null;
    console.error('Save 360 tour failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to save 360 tour.',
    });
  }

  return res.status(200).json({
    success: true,
    tour360: property.tour360,
  });
};

export const deleteMyPropertyTour360 = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage 360 tours.',
    });
  }

  const property = req.property;
  property.tour360 = null;

  try {
    await property.save();
  } catch (error) {
    console.error('Delete 360 tour failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to remove 360 tour.',
    });
  }

  return res.status(200).json({
    success: true,
    tour360: null,
  });
};