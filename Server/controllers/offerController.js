import mongoose from 'mongoose';
import Offer from '../models/Offer.js';
import Property from '../models/Property.js';
import { spawnDealForOffer } from './dealController.js';
import User from '../models/User.js';
import Block from '../models/Block.js';
import * as notificationService from '../services/notificationService.js';
import {
  OFFER_INITIAL_STATUS,
  OFFER_STATUSES,
  getOfferTransition,
} from '../config/offerLifecycle.js';
import {
  SYSTEM_CURRENCY,
  MAX_OFFER_MULTIPLIER,
  MAX_CONDITIONS_LENGTH,
  MAX_REJECTION_REASON_LENGTH,
} from '../config/offerRules.js';

const OTHER_OFFER_REJECTION_REASON =
  'Another offer on this listing was accepted.';

const FRONTEND_URL = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(
  /\/$/,
  '',
);
const offerLink = (offerId) => `${FRONTEND_URL}/offers/${offerId}`;

const validId = (id, res, label = 'id') => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({
    success: false,
    message: `A valid ${label} is required.`,
  });
  return false;
};

const referencePriceFor = (listing) => {
  if (listing.listingMode === 'rent') {
    return listing.rentAmount ?? listing.price;
  }
  if (listing.listingMode === 'sale') {
    return listing.salePrice ?? listing.price;
  }
  return listing.salePrice ?? listing.rentAmount ?? listing.price;
};

const toOfferJson = (offer) => (offer?.toObject ? offer.toObject() : offer);

const loadUserName = async (userId) => {
  if (!userId) return null;
  try {
    const user = await User.findById(userId).select('name').lean();
    return user?.name || null;
  } catch {
    return null;
  }
};

const enrichOfferNames = async (offers) => {
  const ids = new Set();
  const listingIds = new Set();
  (offers || []).forEach((offer) => {
    if (offer?.buyerId) ids.add(String(offer.buyerId));
    if (offer?.agentId) ids.add(String(offer.agentId));
    if (offer?.listingId && mongoose.isValidObjectId(offer.listingId)) {
      listingIds.add(String(offer.listingId));
    }
  });
  const [users, listings] = await Promise.all([
    ids.size
      ? User.find({ _id: { $in: [...ids] } }).select('name').lean()
      : [],
    listingIds.size
      ? Property.find({ _id: { $in: [...listingIds] } }).select('title').lean()
      : [],
  ]);
  const nameMap = new Map(users.map((u) => [String(u._id), u.name]));
  const titleMap = new Map(listings.map((l) => [String(l._id), l.title]));
  return (offers || []).map((offer) => {
    const plain = toOfferJson(offer);
    return {
      ...plain,
      buyerName: nameMap.get(String(offer?.buyerId)) || 'Buyer',
      agentName: nameMap.get(String(offer?.agentId)) || 'Agent',
      listingTitle: titleMap.get(String(offer?.listingId)) || null,
    };
  });
};

const loadListing = async (listingId) => {
  try {
    return await Property.findById(listingId).lean();
  } catch {
    return null;
  }
};

const parseAmount = (raw, label) => {
  if (
    raw === null ||
    raw === undefined ||
    raw === '' ||
    typeof raw === 'boolean'
  ) {
    return { error: `${label} must be a number greater than 0.` };
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    return { error: `${label} must be a number greater than 0.` };
  }
  return { value };
};

const parseFutureDate = (raw, label) => {
  if (!raw) return { error: `${label} is required.` };
  const value = new Date(raw);
  if (Number.isNaN(value.getTime())) {
    return { error: `${label} must be a valid date.` };
  }
  if (value.getTime() <= Date.now()) {
    return { error: `${label} must be in the future.` };
  }
  return { value };
};

const parseConditions = (raw) => {
  if (raw === undefined || raw === null) return { value: null };
  if (typeof raw !== 'string') {
    return { error: 'conditions must be a string.' };
  }
  const value = raw.trim();
  if (value.length > MAX_CONDITIONS_LENGTH) {
    return {
      error: `conditions must be ${MAX_CONDITIONS_LENGTH} characters or fewer.`,
    };
  }
  return { value: value || null };
};

const findAgentOffer = async (req, res) => {
  if (!validId(req.params.id, res)) return null;

  const offer = await Offer.findById(req.params.id);
  if (!offer) {
    res.status(404).json({
      success: false,
      message: 'Offer not found.',
    });
    return null;
  }

  const isListingAgent =
    req.user?.role === 'seller' &&
    String(offer.agentId) === String(req.user._id);
  if (!isListingAgent) {
    res.status(403).json({
      success: false,
      message: "Only the listing's agent can respond to this offer.",
    });
    return null;
  }

  return offer;
};

const ACTION_PAST_TENSE = Object.freeze({
  accept: 'accepted',
  reject: 'rejected',
  counter: 'countered',
  withdraw: 'withdrawn',
  expire: 'expired',
});

const requireTransition = (offer, toStatus, actorRole, action, res) => {
  const transition = getOfferTransition(
    offer.status,
    toStatus,
    actorRole,
    action,
  );
  if (!transition) {
    const label = ACTION_PAST_TENSE[action] || `${action}ed`;
    res.status(400).json({
      success: false,
      message: `Offer cannot be ${label} from status '${offer.status}'.`,
    });
    return null;
  }
  return transition;
};

const requireAgentTransition = (offer, toStatus, action, res) =>
  requireTransition(offer, toStatus, 'agent', action, res);

const requireBuyerTransition = (offer, toStatus, action, res) =>
  requireTransition(offer, toStatus, 'buyer', action, res);

const findBuyerOffer = async (req, res) => {
  if (!validId(req.params.id, res)) return null;

  const offer = await Offer.findById(req.params.id);
  if (!offer) {
    res.status(404).json({
      success: false,
      message: 'Offer not found.',
    });
    return null;
  }

  const isOfferBuyer =
    req.user?.role === 'buyer' &&
    String(offer.buyerId) === String(req.user._id);
  if (!isOfferBuyer) {
    res.status(403).json({
      success: false,
      message: "Only the offer's buyer can perform this action.",
    });
    return null;
  }

  return offer;
};

const parseRejectionReason = (raw) => {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { error: 'reason is required.' };
  }
  const value = raw.trim();
  if (value.length > MAX_REJECTION_REASON_LENGTH) {
    return {
      error: `reason must be ${MAX_REJECTION_REASON_LENGTH} characters or fewer.`,
    };
  }
  return { value };
};

const notifySafely = (userId, eventType, payload) =>
  notificationService.notify(userId, eventType, payload).catch(() => undefined);

/**
 * POST /api/offers
 * Buyer submits a pending offer on an Active listing.
 */
export const createOffer = async (req, res) => {
  try {
    const buyerId = req.user._id;

    if (req.user.role !== 'buyer') {
      return res.status(403).json({
        success: false,
        message: 'Only buyers can submit offers.',
      });
    }

    const { listingId, offerAmount, conditions, validityUntil } = req.body || {};

    if (!validId(listingId, res, 'listingId')) return undefined;

    if (
      offerAmount === null ||
      offerAmount === undefined ||
      offerAmount === '' ||
      typeof offerAmount === 'boolean'
    ) {
      return res.status(400).json({
        success: false,
        message: 'offerAmount must be a number greater than 0.',
      });
    }
    const amount = Number(offerAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'offerAmount must be a number greater than 0.',
      });
    }

    if (!validityUntil) {
      return res.status(400).json({
        success: false,
        message: 'validityUntil is required.',
      });
    }
    const validUntil = new Date(validityUntil);
    if (Number.isNaN(validUntil.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'validityUntil must be a valid date.',
      });
    }
    if (validUntil.getTime() <= Date.now()) {
      return res.status(400).json({
        success: false,
        message: 'validityUntil must be in the future.',
      });
    }

    let cleanConditions = null;
    if (conditions !== undefined && conditions !== null) {
      if (typeof conditions !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'conditions must be a string.',
        });
      }
      const trimmed = conditions.trim();
      if (trimmed.length > MAX_CONDITIONS_LENGTH) {
        return res.status(400).json({
          success: false,
          message: `conditions must be ${MAX_CONDITIONS_LENGTH} characters or fewer.`,
        });
      }
      cleanConditions = trimmed || null;
    }

    const listing = await Property.findById(listingId).lean();
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }

    if (listing.stage !== 'active') {
      return res.status(409).json({
        success: false,
        message: 'Offers can only be submitted on Active listings.',
      });
    }

    const agentId = listing.sellerId?._id || listing.sellerId;
    if (!agentId) {
      return res.status(409).json({
        success: false,
        message: 'Listing has no agent.',
      });
    }

    if (String(agentId) === String(buyerId)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot submit an offer on your own listing.',
      });
    }

    // Stage 2 block list: an agent can block a buyer from contacting them.
    const blocked = await Block.findOne({
      blockerId: agentId,
      blockedUserId: buyerId,
    }).lean();
    if (blocked) {
      return res.status(403).json({
        success: false,
        message: 'You cannot contact this agent.',
      });
    }

    const referencePrice = referencePriceFor(listing);
    if (!Number.isFinite(referencePrice) || referencePrice <= 0) {
      return res.status(409).json({
        success: false,
        message: 'Listing has no valid asking price.',
      });
    }
    const maxAmount = referencePrice * MAX_OFFER_MULTIPLIER;
    if (amount > maxAmount) {
      return res.status(400).json({
        success: false,
        message: `Offer amount is too high. It must be no more than ${MAX_OFFER_MULTIPLIER} times the listing asking price (${maxAmount}).`,
      });
    }

    const listingCurrency =
      typeof listing.currency === 'string' && listing.currency.trim()
        ? listing.currency.trim().toUpperCase()
        : SYSTEM_CURRENCY;

    const offer = await Offer.create({
      listingId: listing._id,
      buyerId,
      agentId,
      offerAmount: amount,
      currency: listingCurrency,
      conditions: cleanConditions,
      validityUntil: validUntil,
      status: OFFER_INITIAL_STATUS,
      parentOfferId: null,
      respondedAt: null,
      counterCount: 0,
      rejectionReason: null,
      buyerRejectionReason: null,
    });

    notificationService
      .notify(agentId, 'offer_received', {
        offerId: String(offer._id),
        listingId: String(listing._id),
        listingTitle: listing.title || null,
        buyerName: req.user?.name || 'Buyer',
        offerAmount: amount,
        currency: listingCurrency,
        validityUntil: validUntil.toISOString(),
        link: offerLink(String(offer._id)),
        message: `${req.user?.name || 'A buyer'} made an offer of ${listingCurrency} ${amount} on ${listing.title || 'your listing'}.`,
      })
      .catch(() => undefined);

    return res.status(201).json({
      success: true,
      offer: offer.toObject ? offer.toObject() : offer,
    });
  } catch (error) {
    console.error('createOffer failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to submit offer.',
    });
  }
};

/**
 * GET /api/offers
 * Buyer sees their own offers. Agent sees offers on their listings.
 * Supports filters: status, listingId, and sorting by createdAt (asc/desc).
 */
export const listOffers = async (req, res) => {
  try {
    const userId = req.user._id;
    const role = req.user.role;

    let filter;
    if (role === 'buyer') {
      filter = { buyerId: userId };
    } else if (role === 'seller') {
      filter = { agentId: userId };
    } else if (role === 'admin') {
      filter = {};
    } else {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    const { status, listingId, sort, order } = req.query || {};

    if (status !== undefined && status !== '') {
      const statusValue = String(status);
      if (!OFFER_STATUSES.includes(statusValue)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status. Must be one of: ${OFFER_STATUSES.join(', ')}.`,
        });
      }
      filter.status = statusValue;
    }

    if (listingId !== undefined && listingId !== '') {
      if (!mongoose.isValidObjectId(listingId)) {
        return res.status(400).json({
          success: false,
          message: 'A valid listingId is required.',
        });
      }
      filter.listingId = listingId;
    }

    const sortValue = String(sort || '').toLowerCase();
    const orderValue = String(order || '').toLowerCase();
    let direction = -1;
    if (
      orderValue === 'asc' ||
      orderValue === 'ascending' ||
      ['oldest', 'asc', 'createdat_asc', 'created_at_asc'].includes(sortValue)
    ) {
      direction = 1;
    } else if (
      orderValue === 'desc' ||
      orderValue === 'descending' ||
      ['newest', 'desc', '-createdat', 'createdat_desc'].includes(sortValue)
    ) {
      direction = -1;
    }

    const offers = await Offer.find(filter)
      .sort({ createdAt: direction })
      .lean();

    const enrichedOffers = await enrichOfferNames(offers);

    return res.status(200).json({
      success: true,
      offers: enrichedOffers,
      total: enrichedOffers.length,
    });
  } catch (error) {
    console.error('listOffers failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load offers.',
    });
  }
};

/**
 * GET /api/offers/:id
 * Only the buyer or the agent of that offer may read it.
 */
export const getOffer = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return undefined;

    const offer = await Offer.findById(req.params.id);
    if (!offer) {
      return res.status(404).json({
        success: false,
        message: 'Offer not found.',
      });
    }

    const isBuyer = String(offer.buyerId) === String(req.user._id);
    const isAgent = String(offer.agentId) === String(req.user._id);
    if (!isBuyer && !isAgent) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    const enrichedOffer = {
      ...toOfferJson(offer),
      buyerName: (await loadUserName(offer.buyerId)) || 'Buyer',
      agentName: (await loadUserName(offer.agentId)) || 'Agent',
    };

    return res.status(200).json({
      success: true,
      offer: enrichedOffer,
    });
  } catch (error) {
    console.error('getOffer failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load offer.',
    });
  }
};

/**
 * POST /api/offers/:id/accept
 * Agent accepts one pending offer. Uses pending -> accepted from the central table.
 *
 * Decision: other pending offers on the same listing lose to the accepted offer.
 * They are marked rejected through the central pending -> rejected (agent) row
 * with reason "Another offer on this listing was accepted." Each other buyer
 * (one notice per buyer, excluding the accepted buyer) gets offer_rejected_by_sale.
 */
export const acceptOffer = async (req, res) => {
  try {
    const offer = await findAgentOffer(req, res);
    if (!offer) return undefined;

    const transition = requireAgentTransition(offer, 'accepted', 'accept', res);
    if (!transition) return undefined;

    const now = new Date();
    const listing = await loadListing(offer.listingId);
    const listingTitle = listing?.title || null;
    const currency =
      offer.currency ||
      (typeof listing?.currency === 'string' && listing.currency.trim()
        ? listing.currency.trim().toUpperCase()
        : SYSTEM_CURRENCY);

    offer.status = transition.toStatus;
    offer.respondedAt = now;
    offer.rejectionReason = null;
    await offer.save();

    notifySafely(offer.buyerId, 'offer_accepted', {
      offerId: String(offer._id),
      listingId: String(offer.listingId),
      listingTitle,
      agentName: req.user?.name || 'Agent',
      offerAmount: offer.offerAmount,
      currency,
      validityUntil: offer.validityUntil
        ? new Date(offer.validityUntil).toISOString()
        : null,
      link: offerLink(String(offer._id)),
      message: `Your offer of ${currency} ${offer.offerAmount} was accepted.`,
    });

    await spawnDealForOffer(offer, listing).catch(() => undefined);

    const otherPending = await Offer.find({
      listingId: offer.listingId,
      status: OFFER_INITIAL_STATUS,
      _id: { $ne: offer._id },
    }).lean();

    const otherTransition = getOfferTransition(
      OFFER_INITIAL_STATUS,
      'rejected',
      'agent',
      'reject',
    );
    if (otherTransition) {
      const notifiedBuyers = new Set();
      for (const other of otherPending) {
        const rowTransition = getOfferTransition(
          other.status,
          'rejected',
          'agent',
          'reject',
        );
        if (!rowTransition) continue;

        await Offer.updateOne(
          { _id: other._id },
          {
            $set: {
              status: rowTransition.toStatus,
              respondedAt: now,
              rejectionReason: OTHER_OFFER_REJECTION_REASON,
            },
          },
        );

        const buyerKey = String(other.buyerId);
        if (
          buyerKey === String(offer.buyerId) ||
          notifiedBuyers.has(buyerKey)
        ) {
          continue;
        }
        notifiedBuyers.add(buyerKey);
        notifySafely(other.buyerId, 'offer_rejected_by_sale', {
          offerId: String(other._id),
          listingId: String(other.listingId),
          listingTitle,
          acceptedOfferId: String(offer._id),
          agentName: req.user?.name || 'Agent',
          offerAmount: other.offerAmount,
          currency: other.currency || SYSTEM_CURRENCY,
          validityUntil: other.validityUntil
            ? new Date(other.validityUntil).toISOString()
            : null,
          reason: OTHER_OFFER_REJECTION_REASON,
          link: offerLink(String(other._id)),
          message:
            'Another offer on this listing was accepted. Your offer was rejected.',
        });
      }
    }

    return res.status(200).json({
      success: true,
      offer: toOfferJson(offer),
      otherOffersRejected: otherPending.length,
    });
  } catch (error) {
    console.error('acceptOffer failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to accept offer.',
    });
  }
};

/**
 * POST /api/offers/:id/reject
 * Agent rejects a pending offer with a required reason.
 * Uses pending -> rejected from the central table.
 */
export const rejectOffer = async (req, res) => {
  try {
    const offer = await findAgentOffer(req, res);
    if (!offer) return undefined;

    const transition = requireAgentTransition(offer, 'rejected', 'reject', res);
    if (!transition) return undefined;

    const reasonResult = parseRejectionReason(req.body?.reason);
    if (reasonResult.error) {
      return res.status(400).json({
        success: false,
        message: reasonResult.error,
      });
    }
    const reason = reasonResult.value;

    const now = new Date();
    const listing = await loadListing(offer.listingId);
    const listingTitle = listing?.title || null;
    const currency = offer.currency || SYSTEM_CURRENCY;

    offer.status = transition.toStatus;
    offer.rejectionReason = reason;
    offer.respondedAt = now;
    await offer.save();

    notifySafely(offer.buyerId, 'offer_rejected', {
      offerId: String(offer._id),
      listingId: String(offer.listingId),
      listingTitle,
      agentName: req.user?.name || 'Agent',
      offerAmount: offer.offerAmount,
      currency,
      validityUntil: offer.validityUntil
        ? new Date(offer.validityUntil).toISOString()
        : null,
      rejectionReason: reason,
      link: offerLink(String(offer._id)),
      reason,
      message: `Your offer of ${currency} ${offer.offerAmount} was rejected.`,
    });

    return res.status(200).json({
      success: true,
      offer: toOfferJson(offer),
    });
  } catch (error) {
    console.error('rejectOffer failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to reject offer.',
    });
  }
};

/**
 * POST /api/offers/:id/counter
 * Agent counters a pending offer. The original keeps its amount and conditions
 * and moves to countered via the central table. A NEW pending Offer row is
 * created with parentOfferId set to the original offer. counterCount is raised
 * on both rows to the same chain depth.
 */
export const counterOffer = async (req, res) => {
  try {
    const offer = await findAgentOffer(req, res);
    if (!offer) return undefined;

    const transition = requireAgentTransition(
      offer,
      'countered',
      'counter',
      res,
    );
    if (!transition) return undefined;

    const amountResult = parseAmount(req.body?.counterAmount, 'counterAmount');
    if (amountResult.error) {
      return res.status(400).json({
        success: false,
        message: amountResult.error,
      });
    }
    const validityResult = parseFutureDate(
      req.body?.validityUntil,
      'validityUntil',
    );
    if (validityResult.error) {
      return res.status(400).json({
        success: false,
        message: validityResult.error,
      });
    }
    const conditionsResult = parseConditions(req.body?.conditions);
    if (conditionsResult.error) {
      return res.status(400).json({
        success: false,
        message: conditionsResult.error,
      });
    }

    const listing = await loadListing(offer.listingId);
    if (listing) {
      const referencePrice = referencePriceFor(listing);
      if (Number.isFinite(referencePrice) && referencePrice > 0) {
        const maxAmount = referencePrice * MAX_OFFER_MULTIPLIER;
        if (amountResult.value > maxAmount) {
          return res.status(400).json({
            success: false,
            message: `Counter amount is too high. It must be no more than ${MAX_OFFER_MULTIPLIER} times the listing asking price (${maxAmount}).`,
          });
        }
      }
    }

    const currency =
      (typeof listing?.currency === 'string' && listing.currency.trim()
        ? listing.currency.trim().toUpperCase()
        : null) ||
      offer.currency ||
      SYSTEM_CURRENCY;
    const listingTitle = listing?.title || null;
    const now = new Date();
    const nextCounterCount = (Number(offer.counterCount) || 0) + 1;

    offer.status = transition.toStatus;
    offer.respondedAt = now;
    offer.counterCount = nextCounterCount;
    await offer.save();

    const counterOfferDoc = await Offer.create({
      listingId: offer.listingId,
      buyerId: offer.buyerId,
      agentId: offer.agentId,
      offerAmount: amountResult.value,
      currency,
      conditions: conditionsResult.value,
      validityUntil: validityResult.value,
      status: OFFER_INITIAL_STATUS,
      parentOfferId: offer._id,
      respondedAt: null,
      counterCount: nextCounterCount,
      rejectionReason: null,
      buyerRejectionReason: null,
    });

    notifySafely(offer.buyerId, 'offer_countered', {
      offerId: String(counterOfferDoc._id),
      parentOfferId: String(offer._id),
      listingId: String(offer.listingId),
      listingTitle,
      agentName: req.user?.name || 'Agent',
      offerAmount: amountResult.value,
      counterAmount: amountResult.value,
      currency,
      conditions: conditionsResult.value,
      validityUntil: validityResult.value.toISOString(),
      counterCount: nextCounterCount,
      link: offerLink(String(counterOfferDoc._id)),
      message: `The agent made a counter-offer of ${currency} ${amountResult.value}.`,
    });

    return res.status(201).json({
      success: true,
      offer: toOfferJson(counterOfferDoc),
      counterOffer: toOfferJson(counterOfferDoc),
      originalOffer: toOfferJson(offer),
    });
  } catch (error) {
    console.error('counterOffer failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to submit counter-offer.',
    });
  }
};

/**
 * POST /api/offers/:id/withdraw
 * Buyer withdraws a pending or countered offer.
 * Uses pending -> withdrawn or countered -> withdrawn (buyer, withdraw).
 */
export const withdrawOffer = async (req, res) => {
  try {
    const offer = await findBuyerOffer(req, res);
    if (!offer) return undefined;

    const transition = requireBuyerTransition(
      offer,
      'withdrawn',
      'withdraw',
      res,
    );
    if (!transition) return undefined;

    const now = new Date();
    const listing = await loadListing(offer.listingId);
    const listingTitle = listing?.title || null;
    const buyerName = req.user?.name || 'The buyer';
    const currency = offer.currency || SYSTEM_CURRENCY;

    offer.status = transition.toStatus;
    offer.respondedAt = now;
    await offer.save();

    notifySafely(offer.agentId, 'offer_withdrawn', {
      offerId: String(offer._id),
      listingId: String(offer.listingId),
      listingTitle,
      buyerName,
      offerAmount: offer.offerAmount,
      currency,
      validityUntil: offer.validityUntil
        ? new Date(offer.validityUntil).toISOString()
        : null,
      link: offerLink(String(offer._id)),
      message: `${buyerName} withdrew an offer of ${currency} ${offer.offerAmount}.`,
    });

    return res.status(200).json({
      success: true,
      offer: toOfferJson(offer),
    });
  } catch (error) {
    console.error('withdrawOffer failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to withdraw offer.',
    });
  }
};

/**
 * POST /api/offers/:id/accept-counter
 * Buyer accepts the agent's counter on a countered offer.
 * Uses countered -> accepted (buyer, accept).
 *
 * Decision: the countered offer (:id) becomes accepted, as the prompt asks.
 * The buyer does not create another counter. The counter offer row stays in
 * the chain as history.
 */
export const acceptCounterOffer = async (req, res) => {
  try {
    const offer = await findBuyerOffer(req, res);
    if (!offer) return undefined;

    const transition = requireBuyerTransition(offer, 'accepted', 'accept', res);
    if (!transition) return undefined;

    if (offer.validityUntil && new Date(offer.validityUntil).getTime() < Date.now()) {
      return res.status(400).json({
        success: false,
        message: 'This counter offer has expired.',
      });
    }

    if (req.user?.accountStatus && req.user.accountStatus !== 'active') {
      return res.status(403).json({
        success: false,
        message: `Your account is ${req.user.accountStatus}.`,
      });
    }

    const now = new Date();
    const listing = await loadListing(offer.listingId);
    const listingTitle = listing?.title || null;
    const currency = offer.currency || SYSTEM_CURRENCY;

    const counterQuery = Offer.find({ parentOfferId: offer._id });
    const sortedCounterQuery =
      typeof counterQuery?.sort === 'function'
        ? counterQuery.sort({ createdAt: -1 })
        : counterQuery;
    const counterOffers = await (typeof sortedCounterQuery?.lean === 'function'
      ? sortedCounterQuery.lean()
      : sortedCounterQuery);
    const counterAmount = Array.isArray(counterOffers) && counterOffers.length
      ? counterOffers[0].offerAmount
      : undefined;

    offer.status = transition.toStatus;
    offer.respondedAt = now;
    offer.buyerRejectionReason = null;
    await offer.save();

    notifySafely(offer.agentId, 'offer_accepted', {
      offerId: String(offer._id),
      listingId: String(offer.listingId),
      listingTitle,
      buyerName: req.user?.name || 'Buyer',
      offerAmount: offer.offerAmount,
      counterAmount,
      currency,
      counter: true,
      validityUntil: offer.validityUntil
        ? new Date(offer.validityUntil).toISOString()
        : null,
      link: offerLink(String(offer._id)),
      message: 'The buyer accepted your counter-offer.',
    });

    await spawnDealForOffer(offer, listing).catch(() => undefined);

    return res.status(200).json({
      success: true,
      offer: toOfferJson(offer),
    });
  } catch (error) {
    console.error('acceptCounterOffer failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to accept counter-offer.',
    });
  }
};

/**
 * POST /api/offers/:id/reject-counter
 * Buyer rejects the agent's counter with a required reason.
 * Uses countered -> rejected (buyer, reject) and stores buyerRejectionReason.
 *
 * Decision: buyers can only accept or reject a counter. To offer a different
 * amount, the buyer withdraws and submits a new offer (no buyer counter here).
 */
export const rejectCounterOffer = async (req, res) => {
  try {
    const offer = await findBuyerOffer(req, res);
    if (!offer) return undefined;

    const transition = requireBuyerTransition(offer, 'rejected', 'reject', res);
    if (!transition) return undefined;

    const reasonResult = parseRejectionReason(req.body?.reason);
    if (reasonResult.error) {
      return res.status(400).json({
        success: false,
        message: reasonResult.error,
      });
    }
    const reason = reasonResult.value;

    const now = new Date();
    const listing = await loadListing(offer.listingId);
    const listingTitle = listing?.title || null;
    const currency = offer.currency || SYSTEM_CURRENCY;

    const counterQuery = Offer.find({ parentOfferId: offer._id });
    const sortedCounterQuery =
      typeof counterQuery?.sort === 'function'
        ? counterQuery.sort({ createdAt: -1 })
        : counterQuery;
    const counterOffers = await (typeof sortedCounterQuery?.lean === 'function'
      ? sortedCounterQuery.lean()
      : sortedCounterQuery);
    const counterAmount = Array.isArray(counterOffers) && counterOffers.length
      ? counterOffers[0].offerAmount
      : undefined;

    offer.status = transition.toStatus;
    offer.buyerRejectionReason = reason;
    offer.respondedAt = now;
    await offer.save();

    notifySafely(offer.agentId, 'offer_rejected', {
      offerId: String(offer._id),
      listingId: String(offer.listingId),
      listingTitle,
      buyerName: req.user?.name || 'Buyer',
      offerAmount: offer.offerAmount,
      counterAmount,
      currency,
      counter: true,
      validityUntil: offer.validityUntil
        ? new Date(offer.validityUntil).toISOString()
        : null,
      reason,
      buyerRejectionReason: reason,
      link: offerLink(String(offer._id)),
      message: 'The buyer rejected your counter-offer.',
    });

    return res.status(200).json({
      success: true,
      offer: toOfferJson(offer),
    });
  } catch (error) {
    console.error('rejectCounterOffer failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to reject counter-offer.',
    });
  }
};

/**
 * GET /api/offers/:id/chain
 * Returns the full chain (original offer and all counters) sorted by createdAt.
 * Only the buyer or the agent of that chain may view it.
 */
export const getOfferChain = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return undefined;

    const target = await Offer.findById(req.params.id);
    if (!target) {
      return res.status(404).json({
        success: false,
        message: 'Offer not found.',
      });
    }

    const isBuyer = String(target.buyerId) === String(req.user._id);
    const isAgent = String(target.agentId) === String(req.user._id);
    if (!isBuyer && !isAgent) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    const candidates = await Offer.find({
      listingId: target.listingId,
      buyerId: target.buyerId,
      agentId: target.agentId,
    }).lean();

    const docsById = new Map();
    for (const doc of [...(candidates || []), toOfferJson(target)]) {
      if (doc?._id) docsById.set(String(doc._id), doc);
    }

    let root = docsById.get(String(target._id)) || toOfferJson(target);
    const seenParents = new Set();
    while (
      root?.parentOfferId &&
      docsById.has(String(root.parentOfferId)) &&
      !seenParents.has(String(root._id))
    ) {
      seenParents.add(String(root._id));
      root = docsById.get(String(root.parentOfferId));
    }

    const childrenByParent = new Map();
    for (const doc of docsById.values()) {
      const parentKey = doc.parentOfferId ? String(doc.parentOfferId) : null;
      if (!parentKey) continue;
      if (!childrenByParent.has(parentKey)) {
        childrenByParent.set(parentKey, []);
      }
      childrenByParent.get(parentKey).push(doc);
    }

    const chain = [];
    const queue = [root];
    const visited = new Set();
    while (queue.length > 0) {
      const current = queue.shift();
      const key = String(current._id);
      if (visited.has(key)) continue;
      visited.add(key);
      chain.push(current);
      const children = childrenByParent.get(key) || [];
      children.forEach((child) => queue.push(child));
    }

    chain.sort((a, b) => {
      const diff =
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (diff !== 0) return diff;
      return String(a._id).localeCompare(String(b._id));
    });

    const enrichedChain = await enrichOfferNames(chain);

    return res.status(200).json({
      success: true,
      chain: enrichedChain,
      offers: enrichedChain,
      total: enrichedChain.length,
    });
  } catch (error) {
    console.error('getOfferChain failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load offer chain.',
    });
  }
};
