import mongoose from 'mongoose';
import Inquiry from '../models/Inquiry.js';
import Message from '../models/Message.js';
import LeadStatusChange from '../models/LeadStatusChange.js';
import LeadNote from '../models/LeadNote.js';
import LeadReminder from '../models/LeadReminder.js';
import Property from '../models/Property.js';
import Block from '../models/Block.js';
import cloudinary, { uploadBufferToCloudinary } from '../config/cloudinary.js';
import * as messageStream from '../services/messageStream.js';

const typingThrottle = new Map();
import * as notificationService from '../services/notificationService.js';
import { MESSAGE_EDIT_WINDOW_MS } from '../config/messagingLimits.js';

const validId = (id, res) => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({ success: false, message: 'A valid id is required.' });
  return false;
};

const isParticipant = (thread, userId) =>
  String(thread.buyerId) === String(userId) ||
  String(thread.agentId) === String(userId);

const loadThread = async (id, res) => {
  if (!validId(id, res)) return null;
  const thread = await Inquiry.findById(id).lean();
  if (!thread) {
    res.status(404).json({ success: false, message: 'Thread not found.' });
    return null;
  }
  return thread;
};

export const createInquiry = async (req, res) => {
  try {
    const buyerId = req.user._id;
    const { listingId, body } = req.body || {};

    if (!mongoose.isValidObjectId(listingId)) {
      return res.status(400).json({ success: false, message: 'A valid listingId is required.' });
    }
    if (typeof body !== 'string' || !body.trim()) {
      return res.status(400).json({ success: false, message: 'Message body is required.' });
    }
    const trimmed = body.trim();
    if (trimmed.length > 5000) {
      return res.status(400).json({ success: false, message: 'Message body must be 5000 characters or fewer.' });
    }

    const listing = await Property.findById(listingId).lean();
    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }
    if (listing.stage !== 'active') {
      return res.status(409).json({ success: false, message: 'Inquiries can only be started on Active listings.' });
    }
    const agentId = listing.sellerId;
    if (!agentId) {
      return res.status(409).json({ success: false, message: 'Listing has no agent.' });
    }
    if (String(agentId) === String(buyerId)) {
      return res.status(400).json({ success: false, message: 'You cannot inquire on your own listing.' });
    }

    // Block enforcement: buyer must not be blocked by the agent.
    const blocked = await Block.findOne({ blockerId: agentId, blockedUserId: buyerId }).lean();
    if (blocked) {
      return res.status(403).json({ success: false, message: 'You cannot contact this agent.' });
    }

    // Find or create thread.
    let thread = await Inquiry.findOne({ listingId, buyerId });
    if (thread && (thread.leadStatus == null)) {
      thread.leadStatus = 'new';
      thread.leadStatusChangedAt = thread.leadStatusChangedAt || new Date();
      await thread.save();
    }
    if (thread && thread.status === 'closed') {
      return res.status(409).json({ success: false, message: 'This lead is closed.' });
    }
    if (!thread) {
      thread = await Inquiry.create({
        listingId,
        buyerId,
        agentId,
        status: 'open',
        lastMessageAt: new Date(),
        leadStatus: 'new',
        leadStatusChangedAt: new Date(),
        leadStatusChangedBy: null,
      });
    }

    const files = Array.isArray(req.files) ? req.files : [];
    const attachments = [];
    const uploadedPublicIds = [];
    try {
      for (const file of files) {
        const result = await uploadBufferToCloudinary(file.buffer, {
          folder: 'plotvista/messages',
          resource_type: 'auto',
        });
        if (!result.secure_url || !result.public_id) {
          throw new Error('Cloudinary returned an invalid upload response.');
        }
        uploadedPublicIds.push(result.public_id);
        attachments.push({
          url: result.secure_url,
          publicId: result.public_id,
          filename: file.originalname || null,
          mimeType: file.mimetype || null,
          size: Number.isFinite(file.size) ? file.size : null,
        });
      }
    } catch (error) {
      console.error('Inquiry attachment upload failed:', error.message);
      await Promise.all(
        uploadedPublicIds.map((id) =>
          cloudinary.uploader.destroy(id).catch(() => undefined),
        ),
      );
      return res.status(502).json({
        success: false,
        message: 'Failed to upload one or more attachments.',
      });
    }

    const message = await Message.create({
      threadId: thread._id,
      senderId: buyerId,
      body: trimmed,
      attachments,
    });
    thread.lastMessageAt = message.createdAt;
    await thread.save();

    // Real-time delivery + notification to the agent.
    messageStream.pushToUser(agentId, 'message', {
      threadId: String(thread._id),
      message,
    });
    notificationService
      .notify(agentId, 'new_message', {
        threadId: String(thread._id),
        senderName: req.user?.name || 'Buyer',
        preview: trimmed.slice(0, 120),
      })
      .catch(() => undefined);

    return res.status(201).json({
      success: true,
      thread: thread.toObject ? thread.toObject() : thread,
      message,
    });
  } catch (error) {
    if (error?.code === 11000) {
      // Race: thread created concurrently; reload and append.
      try {
        const thread = await Inquiry.findOne({ listingId: req.body?.listingId, buyerId: req.user._id });
        if (thread) {
          const message = await Message.create({
            threadId: thread._id,
            senderId: req.user._id,
            body: String(req.body?.body || '').trim(),
          });
          thread.lastMessageAt = message.createdAt;
          await thread.save();
          return res.status(201).json({ success: true, thread: thread.toObject ? thread.toObject() : thread, message });
        }
      } catch (inner) {
        console.error('createInquiry race recovery failed:', inner?.message || inner);
      }
    }
    console.error('createInquiry failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to start inquiry.' });
  }
};

export const listInquiries = async (req, res) => {
  try {
    const userId = req.user._id;
    const role = req.user.role;
    const isAgent = role === 'seller' || role === 'admin';
    const filter = isAgent ? { agentId: userId } : { buyerId: userId };

    const VALID_LEAD_STATUSES = ['new', 'contacted', 'viewing', 'negotiating', 'closed', 'lost'];
    const rawLeadStatus = req.query?.leadStatus;
    if (rawLeadStatus && isAgent) {
      const values = String(rawLeadStatus)
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      if (values.some((v) => !VALID_LEAD_STATUSES.includes(v))) {
        return res.status(400).json({ success: false, message: 'Invalid leadStatus value.' });
      }
      if (values.length > 0) {
        filter.leadStatus = { $in: values };
      }
    }
    if (isAgent && req.query?.listingId) {
      if (!mongoose.isValidObjectId(req.query.listingId)) {
        return res.status(400).json({ success: false, message: 'Invalid listingId.' });
      }
      filter.listingId = req.query.listingId;
    }

    // Admins with no agent threads see nothing here; keep simple: agents see their listings' threads.
    const threads = await Inquiry.find(filter)
      .sort({ lastMessageAt: -1 })
      .populate('listingId', 'title coverPhotoUrl photos')
      .populate('agentId', 'name deleted')
      .populate('buyerId', 'name')
      .lean();

    // Agents do not see threads for buyers they have blocked.
    if (role === 'seller' || role === 'admin') {
      const buyerIds = threads.map((t) => t.buyerId?._id || t.buyerId);
      const blocks = await Block.find({
        blockerId: userId,
        blockedUserId: { $in: buyerIds },
      })
        .select('blockedUserId')
        .lean();
      const blockedSet = new Set(blocks.map((b) => String(b.blockedUserId)));
      // filter in place
      for (let i = threads.length - 1; i >= 0; i--) {
        const bid = threads[i].buyerId?._id || threads[i].buyerId;
        if (blockedSet.has(String(bid))) threads.splice(i, 1);
      }
    }

    const threadIds = threads.map((t) => t._id);
    const lastMessages = threadIds.length
      ? await Message.aggregate([
          { $match: { threadId: { $in: threadIds } } },
          { $sort: { createdAt: -1 } },
          { $group: { _id: '$threadId', body: { $first: '$body' } } },
        ])
      : [];
    const unreadCounts = threadIds.length
      ? await Message.aggregate([
          { $match: { threadId: { $in: threadIds }, senderId: { $ne: userId }, readAt: null } },
          { $group: { _id: '$threadId', count: { $sum: 1 } } },
        ])
      : [];
    const lastByThread = new Map(lastMessages.map((m) => [String(m._id), m.body]));
    const unreadByThread = new Map(unreadCounts.map((m) => [String(m._id), m.count]));
    const withUnread = threads.map((thread) => ({
      ...thread,
      unreadCount: unreadByThread.get(String(thread._id)) || 0,
      lastMessagePreview: (lastByThread.get(String(thread._id)) || '').slice(0, 80),
    }));
    let resultThreads = withUnread;
    // Buyers do not see the agent's lead status.
    if (!isAgent) {
      resultThreads = resultThreads.map((t) => {
        const { leadStatus, leadStatusChangedAt, leadStatusChangedBy, ...rest } = t;
        return rest;
      });
    }
    if (isAgent) {
      if (req.query?.unread === '1' || req.query?.unread === 'true') {
        resultThreads = resultThreads.filter((t) => (t.unreadCount || 0) > 0);
      }
      const q = (req.query?.q || '').trim().toLowerCase();
      if (q) {
        resultThreads = resultThreads.filter((t) =>
          String(t.buyerId?.name || '').toLowerCase().includes(q),
        );
      }
    }
    return res.status(200).json({ success: true, threads: resultThreads });
  } catch (error) {
    console.error('listInquiries failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load inquiries.' });
  }
};

export const getInquiry = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (!isParticipant(thread, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    const populatedThread = await Inquiry.findById(thread._id)
      .populate('listingId', 'title stage coverPhotoUrl')
      .populate('buyerId', 'name')
      .populate('agentId', 'name deleted')
      .lean();
    const messages = await Message.find({ threadId: thread._id })
      .sort({ createdAt: 1 })
      .lean();
    const visibleMessages = messages.map((message) => {
      if (!message.deletedAt) return message;
      return {
        ...message,
        body: 'This message was deleted.',
        attachments: [],
      };
    });
    let threadOut = populatedThread || thread;
    if (req.user.role !== 'seller' && req.user.role !== 'admin') {
      if (threadOut) {
        const { leadStatus, leadStatusChangedAt, leadStatusChangedBy, ...rest } = threadOut;
        threadOut = rest;
      }
    }
    return res.status(200).json({ success: true, thread: threadOut, messages: visibleMessages });
  } catch (error) {
    console.error('getInquiry failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load inquiry.' });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (!isParticipant(thread, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (thread.status === 'closed') {
      return res.status(409).json({ success: false, message: 'This lead is closed.' });
    }
    const isAgent = String(thread.agentId) === String(req.user._id);
    if (isAgent) {
      const blockedByBuyer = await Block.findOne({
        blockerId: thread.buyerId,
        blockedUserId: req.user._id,
      }).lean();
      if (blockedByBuyer) {
        return res.status(403).json({
          success: false,
          message: 'This buyer has blocked you. You cannot send messages.',
        });
      }
    }
    const { body } = req.body || {};
    const files = Array.isArray(req.files) ? req.files : [];
    const trimmed = typeof body === 'string' ? body.trim() : '';
    if (!trimmed && files.length === 0) {
      return res.status(400).json({ success: false, message: 'Message body or attachment is required.' });
    }
    if (trimmed.length > 5000) {
      return res.status(400).json({ success: false, message: 'Message body must be 5000 characters or fewer.' });
    }

    const attachments = [];
    const uploadedPublicIds = [];
    try {
      for (const file of files) {
        const result = await uploadBufferToCloudinary(file.buffer, {
          folder: 'plotvista/messages',
          resource_type: 'auto',
        });
        if (!result.secure_url || !result.public_id) {
          throw new Error('Cloudinary returned an invalid upload response.');
        }
        uploadedPublicIds.push(result.public_id);
        attachments.push({
          url: result.secure_url,
          publicId: result.public_id,
          filename: file.originalname || null,
          mimeType: file.mimetype || null,
          size: Number.isFinite(file.size) ? file.size : null,
        });
      }
    } catch (error) {
      console.error('Message attachment upload failed:', error.message);
      await Promise.all(
        uploadedPublicIds.map((id) =>
          cloudinary.uploader.destroy(id).catch(() => undefined),
        ),
      );
      return res.status(502).json({
        success: false,
        message: 'Failed to upload one or more attachments.',
      });
    }

    const message = await Message.create({
      threadId: thread._id,
      senderId: req.user._id,
      body: trimmed,
      attachments,
    });
    await Inquiry.updateOne({ _id: thread._id }, { $set: { lastMessageAt: message.createdAt } });

    const recipientId =
      String(thread.buyerId) === String(req.user._id)
        ? thread.agentId
        : thread.buyerId;
    messageStream.pushToUser(recipientId, 'message', {
      threadId: String(thread._id),
      message,
    });
    notificationService
      .notify(recipientId, 'new_message', {
        threadId: String(thread._id),
        senderName: req.user?.name || 'User',
        preview: (trimmed || 'Attachment').slice(0, 120),
      })
      .catch(() => undefined);

    return res.status(201).json({ success: true, message });
  } catch (error) {
    console.error('sendMessage failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to send message.' });
  }
};

export const markRead = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (!isParticipant(thread, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const now = new Date();
    const isBuyer = String(thread.buyerId) === String(req.user._id);
    const update = isBuyer
      ? { buyerLastReadAt: now }
      : { agentLastReadAt: now };
    await Inquiry.updateOne({ _id: thread._id }, { $set: update });

    await Message.updateMany(
      { threadId: thread._id, senderId: { $ne: req.user._id }, readAt: null },
      { $set: { readAt: now } },
    );

    return res.status(200).json({ success: true, lastReadAt: now });
  } catch (error) {
    console.error('markRead failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to mark read.' });
  }
};

export const getUnreadCount = async (req, res) => {
  try {
    const userId = req.user._id;
    const role = req.user.role;
    const filter =
      role === 'seller' || role === 'admin'
        ? { agentId: userId }
        : { buyerId: userId };

    const threads = await Inquiry.find(filter).select('_id').lean();
    const threadIds = threads.map((t) => t._id);

    const count = await Message.countDocuments({
      threadId: { $in: threadIds },
      senderId: { $ne: userId },
      readAt: null,
    });

    return res.status(200).json({ success: true, unreadCount: count });
  } catch (error) {
    console.error('getUnreadCount failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load unread count.' });
  }
};

export const streamInquiries = (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const userId = String(req.user._id);
  messageStream.addClient(userId, res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch (error) {
      // ignore
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    messageStream.removeClient(userId, res);
  });
};

export const getMessageContext = async (req, res) => {
  try {
    if (!validId(req.params.messageId, res)) return;
    const message = await Message.findById(req.params.messageId).lean();
    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found.' });
    }
    const thread = await Inquiry.findById(message.threadId)
      .populate('listingId', 'title')
      .lean();
    if (!thread) {
      return res.status(404).json({ success: false, message: 'Thread not found.' });
    }
    const messages = await Message.find({ threadId: thread._id })
      .sort({ createdAt: 1 })
      .lean();
    return res.status(200).json({ success: true, message, thread, messages });
  } catch (error) {
    console.error('getMessageContext failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load message context.' });
  }
};

const VALID_LEAD_STATUSES = ['new', 'contacted', 'viewing', 'negotiating', 'closed', 'lost'];

export const updateLeadStatus = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (String(thread.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the listing agent can update lead status.' });
    }
    const { status, note } = req.body || {};
    if (typeof status !== 'string' || !VALID_LEAD_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid lead status.' });
    }
    const fromStatus = thread.leadStatus || 'new';
    await LeadStatusChange.create({
      inquiryId: thread._id,
      fromStatus,
      toStatus: status,
      changedBy: req.user._id,
      note: typeof note === 'string' ? note.trim().slice(0, 1000) : null,
    });
    await Inquiry.updateOne(
      { _id: thread._id },
      { $set: { leadStatus: status, leadStatusChangedAt: new Date(), leadStatusChangedBy: req.user._id } },
    );
    return res.status(200).json({ success: true, leadStatus: status });
  } catch (error) {
    console.error('updateLeadStatus failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to update lead status.' });
  }
};

export const getLeadHistory = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (String(thread.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the listing agent can view lead history.' });
    }
    const records = await LeadStatusChange.find({ inquiryId: thread._id })
      .sort({ createdAt: 1 })
      .populate('changedBy', 'name')
      .lean();
    return res.status(200).json({ success: true, history: records });
  } catch (error) {
    console.error('getLeadHistory failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load lead history.' });
  }
};

export const createNote = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (String(thread.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the listing agent can create notes.' });
    }
    const { body } = req.body || {};
    if (typeof body !== 'string' || !body.trim()) {
      return res.status(400).json({ success: false, message: 'Note body is required.' });
    }
    const trimmed = body.trim();
    if (trimmed.length > 5000) {
      return res.status(400).json({ success: false, message: 'Note body must be 5000 characters or fewer.' });
    }
    const note = await LeadNote.create({
      inquiryId: thread._id,
      authorId: req.user._id,
      body: trimmed,
    });
    return res.status(201).json({ success: true, note });
  } catch (error) {
    console.error('createNote failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to create note.' });
  }
};

export const listNotes = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (String(thread.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the listing agent can view notes.' });
    }
    const notes = await LeadNote.find({ inquiryId: thread._id })
      .sort({ createdAt: -1 })
      .populate('authorId', 'name')
      .lean();
    return res.status(200).json({ success: true, notes });
  } catch (error) {
    console.error('listNotes failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load notes.' });
  }
};

export const updateNote = async (req, res) => {
  try {
    if (!validId(req.params.noteId, res)) return;
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (String(thread.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the listing agent can edit notes.' });
    }
    const note = await LeadNote.findById(req.params.noteId);
    if (!note || String(note.inquiryId) !== String(thread._id)) {
      return res.status(404).json({ success: false, message: 'Note not found.' });
    }
    if (String(note.authorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the author can edit this note.' });
    }
    const { body } = req.body || {};
    if (typeof body !== 'string' || !body.trim()) {
      return res.status(400).json({ success: false, message: 'Note body is required.' });
    }
    const trimmed = body.trim();
    if (trimmed.length > 5000) {
      return res.status(400).json({ success: false, message: 'Note body must be 5000 characters or fewer.' });
    }
    note.body = trimmed;
    await note.save();
    return res.status(200).json({ success: true, note: note.toObject ? note.toObject() : note });
  } catch (error) {
    console.error('updateNote failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to update note.' });
  }
};

export const deleteNote = async (req, res) => {
  try {
    if (!validId(req.params.noteId, res)) return;
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (String(thread.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the listing agent can delete notes.' });
    }
    const note = await LeadNote.findById(req.params.noteId);
    if (!note || String(note.inquiryId) !== String(thread._id)) {
      return res.status(404).json({ success: false, message: 'Note not found.' });
    }
    if (String(note.authorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the author can delete this note.' });
    }
    await LeadNote.deleteOne({ _id: note._id });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('deleteNote failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to delete note.' });
  }
};

export const createReminder = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (String(thread.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the listing agent can create reminders.' });
    }
    const { remindAt, note } = req.body || {};
    if (!remindAt) {
      return res.status(400).json({ success: false, message: 'remindAt is required.' });
    }
    const when = new Date(remindAt);
    if (Number.isNaN(when.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid remindAt.' });
    }
    if (when.getTime() <= Date.now()) {
      return res.status(400).json({ success: false, message: 'remindAt must be in the future.' });
    }
    const reminder = await LeadReminder.create({
      inquiryId: thread._id,
      agentId: req.user._id,
      remindAt: when,
      note: typeof note === 'string' ? note.trim().slice(0, 1000) : null,
      status: 'pending',
    });
    return res.status(201).json({ success: true, reminder });
  } catch (error) {
    console.error('createReminder failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to create reminder.' });
  }
};

export const listReminders = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (String(thread.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the listing agent can view reminders.' });
    }
    const reminders = await LeadReminder.find({ inquiryId: thread._id })
      .sort({ remindAt: 1 })
      .lean();
    return res.status(200).json({ success: true, reminders });
  } catch (error) {
    console.error('listReminders failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load reminders.' });
  }
};

export const deleteReminder = async (req, res) => {
  try {
    if (!validId(req.params.reminderId, res)) return;
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (String(thread.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the listing agent can delete reminders.' });
    }
    const reminder = await LeadReminder.findById(req.params.reminderId);
    if (!reminder || String(reminder.inquiryId) !== String(thread._id)) {
      return res.status(404).json({ success: false, message: 'Reminder not found.' });
    }
    await LeadReminder.deleteOne({ _id: reminder._id });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('deleteReminder failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to delete reminder.' });
  }
};

const LEAD_STATUSES = ['new', 'contacted', 'viewing', 'negotiating', 'closed', 'lost'];

export const getLeadPipeline = async (req, res) => {
  try {
    if (req.user.role !== 'seller' && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Agent access required.' });
    }
    const userId = req.user._id;
    const filter = { agentId: userId };
    if (req.query?.listingId) {
      if (!mongoose.isValidObjectId(req.query.listingId)) {
        return res.status(400).json({ success: false, message: 'Invalid listingId.' });
      }
      filter.listingId = req.query.listingId;
    }
    const sinceRaw = req.query?.since;
    if (sinceRaw) {
      const match = String(sinceRaw).trim().match(/^(\d+)d$/);
      if (!match) {
        return res.status(400).json({ success: false, message: 'since must be like 7d.' });
      }
      const days = parseInt(match[1], 10);
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      filter.lastMessageAt = { $gte: cutoff };
    }

    const threads = await Inquiry.find(filter)
      .sort({ lastMessageAt: -1 })
      .populate('listingId', 'title stage')
      .populate('buyerId', 'name')
      .lean();

    const threadIds2 = threads.map((t) => t._id);
    const lastMessages2 = threadIds2.length
      ? await Message.aggregate([
          { $match: { threadId: { $in: threadIds2 } } },
          { $sort: { createdAt: -1 } },
          { $group: { _id: '$threadId', body: { $first: '$body' } } },
        ])
      : [];
    const unreadCounts2 = threadIds2.length
      ? await Message.aggregate([
          { $match: { threadId: { $in: threadIds2 }, senderId: { $ne: userId }, readAt: null } },
          { $group: { _id: '$threadId', count: { $sum: 1 } } },
        ])
      : [];
    const lastByThread2 = new Map(lastMessages2.map((m) => [String(m._id), m.body]));
    const unreadByThread2 = new Map(unreadCounts2.map((m) => [String(m._id), m.count]));
    const withUnread = threads.map((thread) => ({
      inquiryId: String(thread._id),
      buyerName: thread.buyerId?.name || 'Buyer',
      listingTitle: thread.listingId?.title || 'Listing',
      listingStage: thread.listingId?.stage || null,
      lastMessageAt: thread.lastMessageAt,
      lastMessagePreview: (lastByThread2.get(String(thread._id)) || '').slice(0, 80),
      unreadCount: unreadByThread2.get(String(thread._id)) || 0,
      leadStatus: thread.leadStatus || 'new',
    }));

    const stages = LEAD_STATUSES.map((status) => {
      const leads = withUnread
        .filter((l) => l.leadStatus === status)
        .sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt))
        .slice(0, 20);
      return { status, count: withUnread.filter((l) => l.leadStatus === status).length, leads };
    });

    return res.status(200).json({
      success: true,
      stages,
      total: withUnread.length,
    });
  } catch (error) {
    console.error('getLeadPipeline failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load pipeline.' });
  }
};

export const closeInquiry = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (String(thread.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the agent can close this thread.' });
    }
    await Inquiry.updateOne({ _id: thread._id }, { $set: { status: 'closed' } });
    return res.status(200).json({ success: true, status: 'closed' });
  } catch (error) {
    console.error('closeInquiry failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to close thread.' });
  }
};

export const sendTyping = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (!isParticipant(thread, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (thread.status !== 'open') {
      return res.status(409).json({ success: false, message: 'This lead is closed.' });
    }

    const userId = String(req.user._id);
    const threadId = String(thread._id);
    const throttleKey = `${userId}:${threadId}`;
    const now = Date.now();
    const lastSent = typingThrottle.get(throttleKey) || 0;
    if (now - lastSent < 2000) {
      return res.status(204).send();
    }
    typingThrottle.set(throttleKey, now);

    const recipientId =
      String(thread.buyerId) === userId ? thread.agentId : thread.buyerId;
    const timestamp = new Date(now).toISOString();
    messageStream.pushToUser(recipientId, 'typing', {
      threadId,
      userId,
      timestamp,
    });

    return res.status(204).send();
  } catch (error) {
    console.error('sendTyping failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to send typing indicator.' });
  }
};

export const editMessage = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (!isParticipant(thread, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (!mongoose.isValidObjectId(req.params.messageId)) {
      return res.status(400).json({ success: false, message: 'A valid messageId is required.' });
    }
    const message = await Message.findById(req.params.messageId);
    if (!message || String(message.threadId) !== String(thread._id)) {
      return res.status(404).json({ success: false, message: 'Message not found.' });
    }
    if (String(message.senderId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You can only edit your own messages.' });
    }
    if (message.deletedAt) {
      return res.status(409).json({ success: false, message: 'This message was deleted.' });
    }

    const ageMs = Date.now() - new Date(message.createdAt).getTime();
    if (ageMs > MESSAGE_EDIT_WINDOW_MS) {
      return res.status(400).json({ success: false, message: 'Message can no longer be edited.' });
    }

    const { body } = req.body || {};
    if (typeof body !== 'string' || !body.trim()) {
      return res.status(400).json({ success: false, message: 'Message body is required.' });
    }
    const trimmed = body.trim();
    if (trimmed.length > 5000) {
      return res.status(400).json({ success: false, message: 'Message body must be 5000 characters or fewer.' });
    }

    message.body = trimmed;
    message.editedAt = new Date();
    await message.save();

    const recipientId =
      String(thread.buyerId) === String(req.user._id)
        ? thread.agentId
        : thread.buyerId;
    messageStream.pushToUser(recipientId, 'message_edited', {
      threadId: String(thread._id),
      messageId: String(message._id),
      body: trimmed,
      editedAt: message.editedAt,
    });

    return res.status(200).json({ success: true, message });
  } catch (error) {
    console.error('editMessage failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to edit message.' });
  }
};

export const deleteMessage = async (req, res) => {
  try {
    const thread = await loadThread(req.params.id, res);
    if (!thread) return;
    if (!isParticipant(thread, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (!mongoose.isValidObjectId(req.params.messageId)) {
      return res.status(400).json({ success: false, message: 'A valid messageId is required.' });
    }
    const message = await Message.findById(req.params.messageId);
    if (!message || String(message.threadId) !== String(thread._id)) {
      return res.status(404).json({ success: false, message: 'Message not found.' });
    }
    if (String(message.senderId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You can only delete your own messages.' });
    }
    if (message.deletedAt) {
      return res.status(409).json({ success: false, message: 'This message was already deleted.' });
    }

    const ageMs = Date.now() - new Date(message.createdAt).getTime();
    if (ageMs > MESSAGE_EDIT_WINDOW_MS) {
      return res.status(400).json({ success: false, message: 'Message can no longer be deleted.' });
    }

    message.deletedAt = new Date();
    message.deletedBy = req.user._id;
    await message.save();

    const recipientId =
      String(thread.buyerId) === String(req.user._id)
        ? thread.agentId
        : thread.buyerId;
    messageStream.pushToUser(recipientId, 'message_deleted', {
      threadId: String(thread._id),
      messageId: String(message._id),
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('deleteMessage failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to delete message.' });
  }
};
