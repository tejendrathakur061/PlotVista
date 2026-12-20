import mongoose from 'mongoose';
import Deal from '../models/Deal.js';
import DealDocument from '../models/DealDocument.js';
import DealMilestone from '../models/DealMilestone.js';
import DealStatusChange from '../models/DealStatusChange.js';
import User from '../models/User.js';

const validId = (id, res, label = 'id') => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({ success: false, message: `A valid ${label} is required.` });
  return false;
};

const requireAdmin = (req, res) => {
  if (req.user?.role === 'admin') return true;
  res.status(403).json({ success: false, message: 'Admin access required.' });
  return false;
};

const enrichNames = async (deal) => {
  if (!deal) return deal;
  const plain = deal?.toObject ? deal.toObject() : deal;
  const loadName = async (id) => {
    if (!id) return null;
    try {
      const u = await User.findById(id).select('name').lean();
      return u?.name || null;
    } catch {
      return null;
    }
  };
  return {
    ...plain,
    buyerName: (await loadName(deal.buyerId)) || 'Buyer',
    agentName: (await loadName(deal.agentId)) || 'Agent',
    disputedByName: (await loadName(deal.disputedBy)) || null,
  };
};

export const listDisputedDeals = async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const deals = await Deal.find({ status: 'disputed' })
      .sort({ disputedAt: -1, createdAt: -1 })
      .lean();
    const enriched = await Promise.all(deals.map((d) => enrichNames(d)));
    return res.status(200).json({
      success: true,
      deals: enriched,
      total: enriched.length,
    });
  } catch (error) {
    console.error('listDisputedDeals failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load disputed deals.' });
  }
};

export const getAdminDealDetail = async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    if (!validId(req.params.id, res)) return undefined;
    const deal = await Deal.findById(req.params.id);
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }
    const enriched = await enrichNames(deal);
    enriched.missingDocuments = null;

    const [documents, milestones, statusChanges] = await Promise.all([
      DealDocument.find({ dealId: deal._id }).sort({ createdAt: 1 }).lean(),
      DealMilestone.find({ dealId: deal._id }).sort({ occurredAt: 1 }).lean(),
      DealStatusChange.find({ dealId: deal._id }).sort({ createdAt: 1 }).lean(),
    ]);

    enriched.documents = documents || [];
    enriched.timeline = milestones || [];
    enriched.statusHistory = statusChanges || [];
    enriched.latestDispute = {
      reason: deal.disputeReason || null,
      disputedAt: deal.disputedAt || null,
      disputedBy: deal.disputedBy || null,
      resolutionNote: deal.resolutionNote || null,
    };

    return res.status(200).json({ success: true, deal: enriched });
  } catch (error) {
    console.error('getAdminDealDetail failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load deal.' });
  }
};
