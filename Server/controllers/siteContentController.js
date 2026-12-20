import SiteContent from '../models/SiteContent.js';
import AdminDecision from '../models/AdminDecision.js';

const CACHE_TTL_MS = 60 * 1000;
let cache = { data: null, expiresAt: 0 };

const invalidateCache = () => {
  cache = { data: null, expiresAt: 0 };
};

export const getPublicSiteContent = async (req, res) => {
  try {
    if (cache.data && cache.expiresAt > Date.now()) {
      return res.json({ content: cache.data });
    }
    const docs = await SiteContent.find().lean();
    const map = {};
    docs.forEach((doc) => {
      map[doc.key] = doc.value;
    });
    cache = { data: map, expiresAt: Date.now() + CACHE_TTL_MS };
    return res.json({ content: map });
  } catch (error) {
    console.error('getPublicSiteContent error:', error);
    return res.status(500).json({ message: 'Unable to load site content.' });
  }
};

export const listSiteContent = async (req, res) => {
  try {
    const docs = await SiteContent.find().sort({ key: 1 }).lean();
    return res.json({ content: docs });
  } catch (error) {
    console.error('listSiteContent error:', error);
    return res.status(500).json({ message: 'Unable to list site content.' });
  }
};

export const createSiteContent = async (req, res) => {
  try {
    const { key, value, description } = req.body || {};
    const doc = await SiteContent.create({ key, value, description, updatedBy: req.user._id });
    invalidateCache();
    await AdminDecision.create({
      actorId: req.user._id,
      action: 'site_content_updated',
      targetType: 'SiteContent',
      targetId: doc._id,
      meta: { key: doc.key, oldValue: null, newValue: doc.value },
    });
    return res.status(201).json({ content: doc });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'Content key already exists.' });
    }
    if (error?.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    console.error('createSiteContent error:', error);
    return res.status(500).json({ message: 'Unable to create site content.' });
  }
};

export const updateSiteContent = async (req, res) => {
  try {
    const { key } = req.params;
    const { value, description } = req.body || {};
    let existing = await SiteContent.findOne({ key });
    if (!existing) {
      // Content defaults live in code; allow creating a DB override on first edit.
      existing = new SiteContent({ key, value: value ?? '', description, updatedBy: req.user._id });
      const oldValue = null;
      await existing.save();
      invalidateCache();
      await AdminDecision.create({
        actorId: req.user._id,
        action: 'site_content_updated',
        targetType: 'SiteContent',
        targetId: existing._id,
        meta: { key: existing.key, oldValue, newValue: existing.value },
      });
      return res.json({ content: existing });
    }
    const oldValue = existing.value;
    if (value !== undefined) existing.value = value;
    if (description !== undefined) existing.description = description;
    existing.updatedBy = req.user._id;
    await existing.save();
    invalidateCache();
    await AdminDecision.create({
      actorId: req.user._id,
      action: 'site_content_updated',
      targetType: 'SiteContent',
      targetId: existing._id,
      meta: { key: existing.key, oldValue, newValue: existing.value },
    });
    return res.json({ content: existing });
  } catch (error) {
    if (error?.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    console.error('updateSiteContent error:', error);
    return res.status(500).json({ message: 'Unable to update site content.' });
  }
};

export const invalidateSiteContentCache = invalidateCache;
