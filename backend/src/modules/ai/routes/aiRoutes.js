import { Router } from 'express';
import multer from 'multer';
import {
  requireAuth,
  requireAdmin,
} from '../../../middleware/auth.js';
import {
  getConversations,
  createConversation,
  updateConversationTitle,
  deleteConversation,
  getConversationMessages,
  chatMessage,
  streamChatMessage,
  getSettings,
  updateSettings,
  uploadKnowledgeDocument,
  reindexKnowledgeDocuments,
  getAIAssistantHealth,
} from '../controllers/aiController.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

router.use(requireAuth);

router.get('/conversations', getConversations);
router.post('/conversations', createConversation);
router.put('/conversations/:id', updateConversationTitle);
router.delete('/conversations/:id', deleteConversation);
router.get('/messages/:conversationId', getConversationMessages);
router.post('/chat', chatMessage);
router.post('/stream', streamChatMessage);
router.get('/health', getAIAssistantHealth);
router.get('/settings', getSettings);
router.put('/settings', updateSettings);
router.post('/upload', requireAdmin, upload.single('file'), uploadKnowledgeDocument);
router.post('/reindex', requireAdmin, reindexKnowledgeDocuments);

export default router;
