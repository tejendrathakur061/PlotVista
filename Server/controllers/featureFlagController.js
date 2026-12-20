import mongoose from 'mongoose';
import FeatureFlag from '../models/FeatureFlag.js';
import AdminDecision from '../models/AdminDecision.js';

let publicFlagsCache = { value: null, expiresAt: 0 };
const CACHE_TTL_MS = 60 * 1000;

export const invalidateFeatureFlagCache = () => {
  publicFlagsCache = { value: null, expiresAt: 0 };
};

const requireAdmin = (req, res) => {
  if (req.user?.role === 'admin') return true;
  res.status(403).json({ success: false, message: 'Only admins can manage feature flags.' });
  return false;
};

const flagSnapshot = (flag) => ({
  enabled: Boolean(flag?.enabled),
  scope: flag?.scope || 'all',
  rolloutPercentage: Number(flag?.rolloutPercentage || 0),
  description: flag?.description || null,
});

export const listFeatureFlags = async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const flags = await FeatureFlag.find().sort({ key: 1 }).lean();
    return res.status(200).json({ success: true, flags });
  } catch (error) {
    console.error('List feature flags failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load feature flags.' });
  }
};

export const createFeatureFlag = async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const { key, enabled, description, scope, rolloutPercentage } = req.body || {};
    const cleanKey = typeof key === 'string' ? key.trim() : '';
    if (!cleanKey) {
      return res.status(400).json({ success: false, message: 'A feature flag key is required.' });
    }

    const existing = await FeatureFlag.findOne({ key: cleanKey });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Feature flag already exists.' });
    }

    const flag = await FeatureFlag.create({
      key: cleanKey,
      enabled: Boolean(enabled),
      description: typeof description === 'string' ? description.trim() || null : null,
      scope: ['all', 'admins_only', 'percentage'].includes(scope) ? scope : 'all',
      rolloutPercentage: Number.isFinite(Number(rolloutPercentage)) ? Number(rolloutPercentage) : 0,
      updatedBy: req.user._id,
    });

    invalidateFeatureFlagCache();

    await AdminDecision.create({
      actorId: req.user._id,
      action: 'feature_flag_changed',
      targetType: 'feature_flag',
      targetId: flag._id,
      note: `Created feature flag ${cleanKey}.`,
      meta: {
        key: cleanKey,
        oldValue: null,
        newValue: flagSnapshot(flag),
      },
    });

    return res.status(201).json({ success: true, flag });
  } catch (error) {
    console.error('Create feature flag failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to create feature flag.' });
  }
};

export const updateFeatureFlag = async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const flag = await FeatureFlag.findOne({ key: req.params.key });
    if (!flag) {
      return res.status(404).json({ success: false, message: 'Feature flag not found.' });
    }

    const oldValue = flagSnapshot(flag);
    const { enabled, description, scope, rolloutPercentage } = req.body || {};

    if (enabled !== undefined) flag.enabled = Boolean(enabled);
    if (description !== undefined) {
      flag.description = typeof description === 'string' ? description.trim() || null : flag.description;
    }
    if (scope !== undefined && ['all', 'admins_only', 'percentage'].includes(scope)) {
      flag.scope = scope;
    }
    if (rolloutPercentage !== undefined && Number.isFinite(Number(rolloutPercentage))) {
      flag.rolloutPercentage = Number(rolloutPercentage);
    }
    flag.updatedBy = req.user._id;
    await flag.save();

    invalidateFeatureFlagCache();

    await AdminDecision.create({
      actorId: req.user._id,
      action: 'feature_flag_changed',
      targetType: 'feature_flag',
      targetId: flag._id,
      note: `Updated feature flag ${flag.key}.`,
      meta: {
        key: flag.key,
        oldValue,
        newValue: flagSnapshot(flag),
      },
    });

    return res.status(200).json({ success: true, flag });
  } catch (error) {
    console.error('Update feature flag failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to update feature flag.' });
  }
};

export const deleteFeatureFlag = async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const flag = await FeatureFlag.findOneAndDelete({ key: req.params.key });
    if (!flag) {
      return res.status(404).json({ success: false, message: 'Feature flag not found.' });
    }

    invalidateFeatureFlagCache();

    await AdminDecision.create({
      actorId: req.user._id,
      action: 'feature_flag_changed',
      targetType: 'feature_flag',
      targetId: flag._id,
      note: `Deleted feature flag ${flag.key}.`,
      meta: {
        key: flag.key,
        oldValue: flagSnapshot(flag),
        newValue: null,
      },
    });

    return res.status(200).json({ success: true, message: 'Feature flag deleted.' });
  } catch (error) {
    console.error('Delete feature flag failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to delete feature flag.' });
  }
};

export const getPublicFeatureFlags = async (req, res) => {
  try {
    const now = Date.now();
    if (publicFlagsCache.value && now < publicFlagsCache.expiresAt) {
      return res.status(200).json({ success: true, flags: publicFlagsCache.value });
    }

    const flags = await FeatureFlag.find().select('key enabled').lean();
    const publicFlags = flags.map((flag) => ({
      key: flag.key,
      enabled: Boolean(flag.enabled),
    }));

    publicFlagsCache = {
      value: publicFlags,
      expiresAt: now + CACHE_TTL_MS,
    };

    return res.status(200).json({ success: true, flags: publicFlags });
  } catch (error) {
    console.error('Get public feature flags failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load feature flags.' });
  }
};
