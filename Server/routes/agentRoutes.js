import express from 'express';
import { optionalAuthenticate } from '../middlewares/authenticate.js';
import { getAgentProfile } from '../controllers/agentController.js';

const router = express.Router();
router.get('/:id', optionalAuthenticate, getAgentProfile);
export default router;
