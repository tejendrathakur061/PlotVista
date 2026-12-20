import mongoose from 'mongoose';
import AgentAvailability from '../models/AgentAvailability.js';

const validId = (id, res) => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({ success: false, message: 'A valid id is required.' });
  return false;
};

const isTime = (v) => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v);

const toMinutes = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

export const createAvailability = async (req, res) => {
  try {
    const agentId = req.user._id;
    const { type, dayOfWeek, date, startTime, endTime, timezone, allDay } = req.body || {};

    if (!['recurring', 'specific', 'blackout'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Invalid type.' });
    }

    if (type === 'recurring') {
      if (typeof dayOfWeek !== 'number' || dayOfWeek < 0 || dayOfWeek > 6) {
        return res.status(400).json({ success: false, message: 'dayOfWeek must be 0-6.' });
      }
      if (!timezone || typeof timezone !== 'string') {
        return res.status(400).json({ success: false, message: 'timezone is required for recurring rules.' });
      }
      if (!isTime(startTime) || !isTime(endTime)) {
        return res.status(400).json({ success: false, message: 'startTime and endTime (HH:MM) are required.' });
      }
      if (toMinutes(startTime) >= toMinutes(endTime)) {
        return res.status(400).json({ success: false, message: 'startTime must be before endTime.' });
      }
    }

    if (type === 'specific') {
      if (!date) {
        return res.status(400).json({ success: false, message: 'date is required.' });
      }
      if (!allDay) {
        if (!isTime(startTime) || !isTime(endTime)) {
          return res.status(400).json({ success: false, message: 'startTime and endTime (HH:MM) are required.' });
        }
        if (toMinutes(startTime) >= toMinutes(endTime)) {
          return res.status(400).json({ success: false, message: 'startTime must be before endTime.' });
        }
      }
    }

    if (type === 'blackout') {
      if (!date) {
        return res.status(400).json({ success: false, message: 'date is required.' });
      }
    }

    // Reject exact duplicate rules for this agent.
    const dupQuery = { agentId, type, dayOfWeek: dayOfWeek ?? null, date: date ? new Date(date) : null, startTime: startTime ?? null, endTime: endTime ?? null };
    const existing = await AgentAvailability.findOne(dupQuery).lean();
    if (existing) {
      return res.status(409).json({ success: false, message: 'An identical availability rule already exists.' });
    }

    const rule = await AgentAvailability.create({
      agentId,
      type,
      dayOfWeek: type === 'recurring' ? dayOfWeek : null,
      date: (type === 'specific' || type === 'blackout') ? new Date(date) : null,
      startTime: allDay ? null : (startTime ?? null),
      endTime: allDay ? null : (endTime ?? null),
      timezone: type === 'recurring' ? timezone : (timezone || null),
      allDay: Boolean(allDay),
    });

    return res.status(201).json({ success: true, availability: rule });
  } catch (error) {
    console.error('createAvailability failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to create availability.' });
  }
};

export const listAvailability = async (req, res) => {
  try {
    const rules = await AgentAvailability.find({ agentId: req.user._id }).sort({ type: 1, dayOfWeek: 1, date: 1 }).lean();
    return res.status(200).json({ success: true, availability: rules });
  } catch (error) {
    console.error('listAvailability failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load availability.' });
  }
};

export const updateAvailability = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const rule = await AgentAvailability.findById(req.params.id);
    if (!rule) {
      return res.status(404).json({ success: false, message: 'Availability not found.' });
    }
    if (String(rule.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You can only modify your own availability.' });
    }

    const { type, dayOfWeek, date, startTime, endTime, timezone, allDay } = req.body || {};
    if (type && !['recurring', 'specific', 'blackout'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Invalid type.' });
    }
    const nextType = type || rule.type;

    // Validate time ordering if times provided.
    const nextStart = startTime !== undefined ? startTime : rule.startTime;
    const nextEnd = endTime !== undefined ? endTime : rule.endTime;
    if (nextStart && nextEnd && isTime(nextStart) && isTime(nextEnd)) {
      if (toMinutes(nextStart) >= toMinutes(nextEnd)) {
        return res.status(400).json({ success: false, message: 'startTime must be before endTime.' });
      }
    }

    if (type === 'recurring' || (rule.type === 'recurring' && type === undefined)) {
      const tz = timezone !== undefined ? timezone : rule.timezone;
      if (!tz) {
        return res.status(400).json({ success: false, message: 'timezone is required for recurring rules.' });
      }
    }

    if (dayOfWeek !== undefined) rule.dayOfWeek = dayOfWeek;
    if (date !== undefined) rule.date = date ? new Date(date) : null;
    if (startTime !== undefined) rule.startTime = startTime;
    if (endTime !== undefined) rule.endTime = endTime;
    if (timezone !== undefined) rule.timezone = timezone;
    if (type !== undefined) rule.type = type;
    if (allDay !== undefined) rule.allDay = Boolean(allDay);
    if (allDay) { rule.startTime = null; rule.endTime = null; }

    await rule.save();
    return res.status(200).json({ success: true, availability: rule.toObject ? rule.toObject() : rule });
  } catch (error) {
    console.error('updateAvailability failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to update availability.' });
  }
};

export const deleteAvailability = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const rule = await AgentAvailability.findById(req.params.id);
    if (!rule) {
      return res.status(404).json({ success: false, message: 'Availability not found.' });
    }
    if (String(rule.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You can only modify your own availability.' });
    }
    await AgentAvailability.deleteOne({ _id: rule._id });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('deleteAvailability failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to delete availability.' });
  }
};
