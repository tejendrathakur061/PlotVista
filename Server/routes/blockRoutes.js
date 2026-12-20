import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { blockUser, unblockUser, getMyBlocks } from '../controllers/blockController.js';

const router = express.Router();

// POST /api/blocks/:userId
router.post('/:userId', authenticate, blockUser);
// DELETE /api/blocks/:userId
router.delete('/:userId', authenticate, unblockUser);
// GET /api/blocks/me
router.get('/me', authenticate, getMyBlocks);

export default router;