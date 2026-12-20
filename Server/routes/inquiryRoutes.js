import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireActiveAccount } from '../middlewares/accountStatus.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { processMessageAttachments } from '../middlewares/messageAttachmentUpload.js';
import {
  createInquiry,
  listInquiries,
  getInquiry,
  sendMessage,
  sendTyping,
  editMessage,
  deleteMessage,
  markRead,
  getUnreadCount,
  streamInquiries,
  getMessageContext,
  closeInquiry,
  updateLeadStatus,
  getLeadHistory,
  createNote,
  listNotes,
  updateNote,
  deleteNote,
  createReminder,
  listReminders,
  deleteReminder,
} from '../controllers/inquiryController.js';

const router = express.Router();

router.get('/admin/message-context/:messageId', authenticate, requireAdmin, getMessageContext);
router.get('/stream', authenticate, streamInquiries);
router.get('/unread-count', authenticate, getUnreadCount);
router.get('/', authenticate, listInquiries);
router.post('/', authenticate, requireActiveAccount, rateLimit('contact_agent'), processMessageAttachments, createInquiry);
router.get('/:id', authenticate, getInquiry);
router.post('/:id/messages', authenticate, requireActiveAccount, rateLimit('send_message'), processMessageAttachments, sendMessage);
router.post('/:id/typing', authenticate, requireActiveAccount, sendTyping);
router.patch('/:id/messages/:messageId', authenticate, requireActiveAccount, editMessage);
router.delete('/:id/messages/:messageId', authenticate, requireActiveAccount, deleteMessage);
router.post('/:id/mark-read', authenticate, markRead);
router.post('/:id/close', authenticate, closeInquiry);
router.patch('/:id/lead-status', authenticate, updateLeadStatus);
router.get('/:id/lead-history', authenticate, getLeadHistory);
router.get('/:id/notes', authenticate, listNotes);
router.post('/:id/notes', authenticate, createNote);
router.patch('/:id/notes/:noteId', authenticate, updateNote);
router.delete('/:id/notes/:noteId', authenticate, deleteNote);
router.get('/:id/reminders', authenticate, listReminders);
router.post('/:id/reminders', authenticate, createReminder);
router.delete('/:id/reminders/:reminderId', authenticate, deleteReminder);

export default router;
