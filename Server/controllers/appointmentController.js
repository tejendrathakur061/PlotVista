import mongoose from 'mongoose';
import Appointment from '../models/Appointment.js';
import Inquiry from '../models/Inquiry.js';
import Property from '../models/Property.js';
import Block from '../models/Block.js';
import * as notificationService from '../services/notificationService.js';
import AgentAvailability from '../models/AgentAvailability.js';
import User from '../models/User.js';
import { DEFAULT_DURATION_MINUTES, SLOT_GRANULARITY_MINUTES, MAX_ADVANCE_DAYS, MIN_LEAD_TIME_HOURS, FREE_CANCELLATION_HOURS, LATE_CANCELLATION_ALLOWED } from '../config/appointmentScheduling.js';
import { canTransition } from '../config/appointmentTransitions.js';
import { generateVideoLink } from '../config/videoService.js';

const validId = (id, res) => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({ success: false, message: 'A valid id is required.' });
  return false;
};

export const requestAppointment = async (req, res) => {
  try {
    const buyerId = req.user._id;
    const { listingId, scheduledAt, mode, note, durationMinutes } = req.body || {};

    if (!mongoose.isValidObjectId(listingId)) {
      return res.status(400).json({ success: false, message: 'A valid listingId is required.' });
    }
    if (!scheduledAt) {
      return res.status(400).json({ success: false, message: 'scheduledAt is required.' });
    }
    const when = new Date(scheduledAt);
    if (Number.isNaN(when.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid scheduledAt.' });
    }
    if (when.getTime() <= Date.now()) {
      return res.status(400).json({ success: false, message: 'Appointment time must be in the future.' });
    }

    const listing = await Property.findById(listingId).lean();
    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }
    if (listing.stage !== 'active') {
      return res.status(409).json({ success: false, message: 'Appointments can only be requested on Active listings.' });
    }
    const agentId = listing.sellerId;
    if (!agentId) {
      return res.status(409).json({ success: false, message: 'Listing has no agent.' });
    }
    if (String(agentId) === String(buyerId)) {
      return res.status(400).json({ success: false, message: 'You cannot request an appointment on your own listing.' });
    }

    const blocked = await Block.findOne({ blockerId: agentId, blockedUserId: buyerId }).lean();
    if (blocked) {
      return res.status(403).json({ success: false, message: 'You cannot contact this agent.' });
    }

    const dur = Number.isFinite(durationMinutes) ? durationMinutes : 30;
    const end = new Date(when.getTime() + dur * 60 * 1000);

    // Agent overlap check.
    const agentAppts = await Appointment.find({
      agentId,
      status: { $nin: ['cancelled', 'declined', 'no_show'] },
    }).lean();
    const agentOverlap = agentAppts.some((a) => {
      const aStart = new Date(a.scheduledAt).getTime();
      const aEnd = aStart + (a.durationMinutes || 30) * 60 * 1000;
      return aStart < end.getTime() && aEnd > when.getTime();
    });
    if (agentOverlap) {
      return res.status(409).json({ success: false, message: 'This time slot is already booked.' });
    }

    // Buyer overlap check (same buyer, any listing).
    const buyerAppts = await Appointment.find({
      buyerId,
      status: { $nin: ['cancelled', 'declined', 'no_show'] },
    }).lean();
    const buyerOverlap = buyerAppts.some((a) => {
      const aStart = new Date(a.scheduledAt).getTime();
      const aEnd = aStart + (a.durationMinutes || 30) * 60 * 1000;
      return aStart < end.getTime() && aEnd > when.getTime();
    });
    if (buyerOverlap) {
      return res.status(409).json({ success: false, message: 'You already have an appointment at this time.' });
    }

    // Link to existing inquiry thread if present.
    const thread = await Inquiry.findOne({ listingId, buyerId }).lean();

    const appointment = await Appointment.create({
      listingId,
      buyerId,
      agentId,
      status: 'requested',
      scheduledAt: when,
      durationMinutes: dur,
      mode: mode === 'virtual' ? 'virtual' : 'in_person',
      location: mode === 'virtual' ? null : (listing.address || null),
      inquiryId: thread ? thread._id : null,
    });

    notificationService
      .notify(agentId, 'appointment_requested', {
        appointmentId: String(appointment._id),
        listingTitle: listing.title,
        buyerName: req.user?.name || 'Buyer',
        agentName: null,
        scheduledAt: when.toISOString(),
        videoLink: null,
        message: `New appointment request for ${listing.title}.`,
      })
      .catch(() => undefined);

    return res.status(201).json({ success: true, appointment });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: 'This time slot is already booked.' });
    }
    console.error('requestAppointment failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to request appointment.' });
  }
};

export const listAppointments = async (req, res) => {
  try {
    const userId = req.user._id;
    const role = req.user.role;
    const filter = role === 'seller' || role === 'admin'
      ? { agentId: userId }
      : { buyerId: userId };
    const appointments = await Appointment.find(filter)
      .sort({ scheduledAt: -1 })
      .populate('listingId', 'title')
      .populate('buyerId', 'name')
      .populate('agentId', 'name')
      .lean();
    return res.status(200).json({ success: true, appointments });
  } catch (error) {
    console.error('listAppointments failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load appointments.' });
  }
};

export const getAppointment = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const appointment = await Appointment.findById(req.params.id)
      .populate('listingId', 'title address')
      .populate('buyerId', 'name')
      .populate('agentId', 'name')
      .lean();
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }
    if (String(appointment.buyerId?._id || appointment.buyerId) !== String(req.user._id) &&
        String(appointment.agentId?._id || appointment.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    return res.status(200).json({ success: true, appointment });
  } catch (error) {
    console.error('getAppointment failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load appointment.' });
  }
};

const tzOffsetMinutes = (timeZone, date) => {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  });
  const parts = dtf.formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value || '00';
  const localStr = `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}`;
  const localMs = new Date(localStr + 'Z').getTime();
  return (localMs - date.getTime()) / 60000;
};

const toMinutes = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

export const getAvailableSlots = async (req, res) => {
  try {
    const { agentId } = req.params;
    if (!mongoose.isValidObjectId(agentId)) {
      return res.status(400).json({ success: false, message: 'Invalid agentId.' });
    }
    const fromStr = req.query?.from;
    const toStr = req.query?.to;
    if (!fromStr || !toStr) {
      return res.status(400).json({ success: false, message: 'from and to (YYYY-MM-DD) are required.' });
    }
    const fromDate = new Date(fromStr + 'T00:00:00Z');
    const toDate = new Date(toStr + 'T00:00:00Z');
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid date range.' });
    }

    const rules = await AgentAvailability.find({ agentId }).lean();
    const now = new Date();
    const minStart = new Date(now.getTime() + MIN_LEAD_TIME_HOURS * 60 * 60 * 1000);
    const maxDate = new Date(now.getTime() + MAX_ADVANCE_DAYS * 24 * 60 * 60 * 1000);

    const existing = await Appointment.find({
      agentId,
      status: { $in: ['requested', 'confirmed', 'rescheduled'] },
    }).lean();

    const slots = [];
    const cursor = new Date(fromDate);
    while (cursor <= toDate) {
      const dateStr = cursor.toISOString().slice(0, 10);
      const dayDate = new Date(cursor);
      const dayOfWeek = dayDate.getUTCDay();

      // Blackout check.
      const blackout = rules.some((r) => {
        if (r.type !== 'blackout' || !r.date) return false;
        return new Date(r.date).toISOString().slice(0, 10) === dateStr;
      });
      if (!blackout && dayDate <= maxDate) {
        // Collect applicable windows.
        const windows = [];
        for (const r of rules) {
          if (r.type === 'recurring') {
            if (r.dayOfWeek === dayOfWeek && r.startTime && r.endTime) {
              windows.push({ start: r.startTime, end: r.endTime, tz: r.timezone || 'UTC' });
            }
          } else if (r.type === 'specific') {
            if (r.date && new Date(r.date).toISOString().slice(0, 10) === dateStr && r.startTime && r.endTime) {
              windows.push({ start: r.startTime, end: r.endTime, tz: r.timezone || 'UTC' });
            }
          }
        }

        for (const w of windows) {
          const tz = w.tz;
          const offset = tzOffsetMinutes(tz, dayDate);
          const [sh, sm] = w.start.split(':').map(Number);
          const [eh, em] = w.end.split(':').map(Number);
          const windowStartLocal = sh * 60 + sm;
          const windowEndLocal = eh * 60 + em;

          let cursorMin = windowStartLocal;
          while (cursorMin + DEFAULT_DURATION_MINUTES <= windowEndLocal) {
            // local wall time -> UTC
            const slotLocalMs = Date.UTC(
              dayDate.getUTCFullYear(),
              dayDate.getUTCMonth(),
              dayDate.getUTCDate(),
              Math.floor(cursorMin / 60),
              cursorMin % 60,
              0,
            );
            const slotUtcMs = slotLocalMs - offset * 60 * 1000;
            const slotStart = new Date(slotUtcMs);
            const slotEnd = new Date(slotUtcMs + DEFAULT_DURATION_MINUTES * 60 * 1000);

            if (slotStart >= minStart) {
              // Check overlap with existing appointments.
              const overlap = existing.some((a) => {
                const aStart = new Date(a.scheduledAt).getTime();
                const aEnd = aStart + (a.durationMinutes || DEFAULT_DURATION_MINUTES) * 60 * 1000;
                return aStart < slotEnd.getTime() && aEnd > slotStart.getTime();
              });
              if (!overlap) {
                slots.push(slotStart.toISOString());
              }
            }
            cursorMin += SLOT_GRANULARITY_MINUTES;
          }
        }
      }

      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return res.status(200).json({ success: true, slots });
  } catch (error) {
    console.error('getAvailableSlots failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to compute available slots.' });
  }
};

export const confirmAppointment = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const appt = await Appointment.findById(req.params.id);
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (String(appt.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the agent can confirm.' });
    }
    if (!canTransition(appt.status, 'confirmed', 'agent')) {
      return res.status(409).json({ success: false, message: `Cannot confirm from status ${appt.status}.` });
    }
    appt.status = 'confirmed';
    appt.confirmedAt = new Date();
    if (appt.mode === 'virtual' && !appt.videoLink) {
      appt.videoLink = generateVideoLink(String(appt._id));
    }
    await appt.save();

    const listingC = await Property.findById(appt.listingId).select('title').lean();
    notificationService.notify(appt.buyerId, 'appointment_confirmed', {
      appointmentId: String(appt._id),
      listingTitle: listingC?.title || null,
      scheduledAt: appt.scheduledAt.toISOString(),
      agentName: req.user?.name || null,
      videoLink: appt.videoLink || null,
      mode: appt.mode,
      message: 'Your appointment has been confirmed.',
    }).catch(() => undefined);

    return res.status(200).json({ success: true, appointment: appt.toObject ? appt.toObject() : appt });
  } catch (error) {
    console.error('confirmAppointment failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to confirm appointment.' });
  }
};

export const declineAppointment = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const { reason } = req.body || {};
    if (!reason || typeof reason !== 'string' || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'reason is required.' });
    }
    const appt = await Appointment.findById(req.params.id);
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (String(appt.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the agent can decline.' });
    }
    if (!canTransition(appt.status, 'declined', 'agent')) {
      return res.status(409).json({ success: false, message: `Cannot decline from status ${appt.status}.` });
    }
    appt.status = 'declined';
    appt.declinedAt = new Date();
    appt.declineReason = reason.trim().slice(0, 500);
    await appt.save();

    const listingD = await Property.findById(appt.listingId).select('title').lean();
    notificationService.notify(appt.buyerId, 'appointment_declined', {
      appointmentId: String(appt._id),
      listingTitle: listingD?.title || null,
      scheduledAt: appt.scheduledAt.toISOString(),
      agentName: req.user?.name || null,
      reason: appt.declineReason,
      message: `Your appointment was declined: ${appt.declineReason}`,
    }).catch(() => undefined);

    return res.status(200).json({ success: true, appointment: appt.toObject ? appt.toObject() : appt });
  } catch (error) {
    console.error('declineAppointment failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to decline appointment.' });
  }
};

export const rescheduleAppointment = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const { newScheduledAt, note } = req.body || {};
    if (!newScheduledAt) {
      return res.status(400).json({ success: false, message: 'newScheduledAt is required.' });
    }
    const when = new Date(newScheduledAt);
    if (Number.isNaN(when.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid newScheduledAt.' });
    }
    const appt = await Appointment.findById(req.params.id);
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (String(appt.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the agent can reschedule.' });
    }
    if (!canTransition(appt.status, 'rescheduled', 'agent')) {
      return res.status(409).json({ success: false, message: `Cannot reschedule from status ${appt.status}.` });
    }

    // Overlap check for new time (agent).
    const dur = appt.durationMinutes || 30;
    const end = new Date(when.getTime() + dur * 60 * 1000);
    const agentAppts = await Appointment.find({
      agentId: appt.agentId,
      _id: { $ne: appt._id },
      status: { $nin: ['cancelled', 'declined', 'no_show'] },
    }).lean();
    const overlap = agentAppts.some((a) => {
      const aStart = new Date(a.scheduledAt).getTime();
      const aEnd = aStart + (a.durationMinutes || 30) * 60 * 1000;
      return aStart < end.getTime() && aEnd > when.getTime();
    });
    if (overlap) {
      return res.status(409).json({ success: false, message: 'This time slot is already booked.' });
    }

    const from = appt.scheduledAt;
    appt.rescheduleHistory.push({ from, to: when, by: req.user._id, at: new Date() });
    appt.scheduledAt = when;
    // stays confirmed
    if (appt.status === 'requested') appt.status = 'confirmed';
    if (appt.status === 'rescheduled') appt.status = 'confirmed';
    appt.confirmedAt = appt.confirmedAt || new Date();
    await appt.save();

    const listingR = await Property.findById(appt.listingId).select('title').lean();
    notificationService.notify(appt.buyerId, 'appointment_rescheduled', {
      appointmentId: String(appt._id),
      listingTitle: listingR?.title || null,
      scheduledAt: when.toISOString(),
      agentName: req.user?.name || null,
      videoLink: appt.videoLink || null,
      note: note || null,
      message: `Your appointment was rescheduled to ${when.toISOString()}.`,
    }).catch(() => undefined);

    return res.status(200).json({ success: true, appointment: appt.toObject ? appt.toObject() : appt });
  } catch (error) {
    console.error('rescheduleAppointment failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to reschedule appointment.' });
  }
};

export const cancelAppointment = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const { reason } = req.body || {};
    const appt = await Appointment.findById(req.params.id);
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    const isBuyer = String(appt.buyerId) === String(req.user._id);
    const isAgent = String(appt.agentId) === String(req.user._id);
    if (!isBuyer && !isAgent) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    const actorRole = isAgent ? 'agent' : 'buyer';
    if (!canTransition(appt.status, 'cancelled', actorRole)) {
      return res.status(409).json({ success: false, message: `Cannot cancel from status ${appt.status}.` });
    }
    appt.status = 'cancelled';
    appt.cancelledAt = new Date();
    appt.cancelReason = reason ? String(reason).trim().slice(0, 500) : null;
    // Cancellation policy: buyer cancelling within FREE_CANCELLATION_HOURS is late.
    if (isBuyer) {
      const cutoff = new Date(appt.scheduledAt.getTime() - FREE_CANCELLATION_HOURS * 60 * 60 * 1000);
      if (new Date() > cutoff) {
        appt.lateCancellation = true;
        if (LATE_CANCELLATION_ALLOWED) {
          await User.updateOne({ _id: appt.buyerId }, { $inc: { lateCancellationCount: 1 } });
        } else {
          // Not allowed: revert? Policy says allowed; default true.
        }
      }
    }
    await appt.save();

    const listingX = await Property.findById(appt.listingId).select('title').lean();
    const notifyTarget = isBuyer ? appt.agentId : appt.buyerId;
    const actorName = isBuyer ? (req.user?.name || 'Buyer') : (req.user?.name || 'Agent');
    notificationService.notify(notifyTarget, 'appointment_cancelled', {
      appointmentId: String(appt._id),
      listingTitle: listingX?.title || null,
      scheduledAt: appt.scheduledAt.toISOString(),
      cancelledBy: actorName,
      reason: appt.cancelReason,
      message: `An appointment was cancelled${appt.cancelReason ? ': ' + appt.cancelReason : '.'}`,
    }).catch(() => undefined);

    return res.status(200).json({ success: true, appointment: appt.toObject ? appt.toObject() : appt });
  } catch (error) {
    console.error('cancelAppointment failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to cancel appointment.' });
  }
};

export const markNoShow = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const appt = await Appointment.findById(req.params.id);
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (String(appt.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the agent can mark no-show.' });
    }
    const grace = 15 * 60 * 1000;
    if (new Date().getTime() < new Date(appt.scheduledAt).getTime() + grace) {
      return res.status(409).json({ success: false, message: 'No-show can only be marked after the grace period.' });
    }
    if (!canTransition(appt.status, 'no_show', 'agent')) {
      return res.status(409).json({ success: false, message: `Cannot mark no-show from status ${appt.status}.` });
    }
    appt.status = 'no_show';
    appt.noShowAt = new Date();
    await appt.save();
    await User.updateOne({ _id: appt.buyerId }, { $inc: { noShowCount: 1 } });

    const listing = await Property.findById(appt.listingId).select('title').lean();
    notificationService.notify(appt.buyerId, 'appointment_no_show', {
      appointmentId: String(appt._id),
      listingTitle: listing?.title || null,
      scheduledAt: appt.scheduledAt.toISOString(),
      message: 'You were marked as a no-show for your appointment.',
    }).catch(() => undefined);

    return res.status(200).json({ success: true, appointment: appt.toObject ? appt.toObject() : appt });
  } catch (error) {
    console.error('markNoShow failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to mark no-show.' });
  }
};

export const markComplete = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const appt = await Appointment.findById(req.params.id);
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (String(appt.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the agent can mark complete.' });
    }
    if (!canTransition(appt.status, 'completed', 'agent')) {
      return res.status(409).json({ success: false, message: `Cannot complete from status ${appt.status}.` });
    }
    appt.status = 'completed';
    appt.completedAt = new Date();
    await appt.save();

    const listing = await Property.findById(appt.listingId).select('title').lean();
    notificationService.notify(appt.buyerId, 'appointment_completed', {
      appointmentId: String(appt._id),
      listingTitle: listing?.title || null,
      scheduledAt: appt.scheduledAt.toISOString(),
      message: 'How was your viewing? Leave a review.',
    }).catch(() => undefined);

    notificationService.notify(appt.buyerId, 'review_prompt', {
      appointmentId: String(appt._id),
      listingId: String(appt.listingId),
      listingTitle: listing?.title || null,
      link: `/reviews/new?appointmentId=${appt._id}`,
      message: 'How was your viewing? Leave a review.',
    }).catch(() => undefined);

    return res.status(200).json({ success: true, appointment: appt.toObject ? appt.toObject() : appt });
  } catch (error) {
    console.error('markComplete failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to mark complete.' });
  }
};
