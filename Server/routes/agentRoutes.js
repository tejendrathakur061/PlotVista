import express from 'express';
import { optionalAuthenticate } from '../middlewares/authenticate.js';
import { getAgentProfile, listAgents } from '../controllers/agentController.js';

const router = express.Router();
router.get('/', optionalAuthenticate, listAgents);
router.get('/:id', optionalAuthenticate, getAgentProfile);
export default router;
