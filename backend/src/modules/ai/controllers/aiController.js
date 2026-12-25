import { prisma } from '../../../index.js';
import {
  createConversation as serviceCreateConversation,
  getConversations as serviceGetConversations,
  updateConversationTitle as serviceUpdateConversationTitle,
  deleteConversation as serviceDeleteConversation,
  getConversationMessages as getConversationMessagesFromService,
  getOrCreateUserSettings,
  handleChatRequest,
  handleStreamRequest,
  handleUploadDocument,
  handleReindexDocuments,
} from '../services/aiService.js';
import { checkHealth } from '../providers/index.js';

export async function getSettings(req, res, next) {
  try {
    const settings = await getOrCreateUserSettings(req.user.id);
    res.json(settings);
  } catch (err) {
    next(err);
  }
}

export async function updateSettings(req, res, next) {
  try {
    const { model, embedding_model, temperature, memory_length, max_tokens } = req.body;
    const settings = await getOrCreateUserSettings(req.user.id);
    if (!settings) {
      return res.status(404).json({ error: 'Settings not found.' });
    }
    const saved = await prisma.aISettings.update({
      where: { user_id: req.user.id },
      data: {
        model: typeof model === 'string' ? model : settings.model,
        embedding_model: typeof embedding_model === 'string' ? embedding_model : settings.embedding_model,
        temperature: typeof temperature === 'number' ? temperature : settings.temperature,
        memory_length: typeof memory_length === 'number' ? memory_length : settings.memory_length,
        max_tokens: typeof max_tokens === 'number' ? max_tokens : settings.max_tokens,
      },
    });
    res.json(saved);
  } catch (err) {
    next(err);
  }
}

export async function getAIAssistantHealth(req, res, next) {
  try {
    await checkHealth();
    res.json({ healthy: true });
  } catch (err) {
    res.status(503).json({ healthy: false, error: err.message });
  }
}

export async function getConversations(req, res, next) {
  try {
    const conversations = await serviceGetConversations(req.user.id);
    res.json(conversations);
  } catch (err) {
    next(err);
  }
}

export async function createConversation(req, res, next) {
  try {
    const { title, model } = req.body;
    const conversation = await serviceCreateConversation(req.user.id, title, model);
    res.status(201).json(conversation);
  } catch (err) {
    next(err);
  }
}

export async function updateConversationTitle(req, res, next) {
  try {
    const { title } = req.body;
    const result = await serviceUpdateConversationTitle(req.user.id, req.params.id, title);
    if (result.count === 0) return res.status(404).json({ error: 'Conversation not found.' });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function deleteConversation(req, res, next) {
  try {
    await serviceDeleteConversation(req.user.id, req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function getConversationMessages(req, res, next) {
  try {
    const messages = await getConversationMessagesFromService(req.user.id, req.params.conversationId);
    if (!messages) return res.status(404).json({ error: 'Conversation not found.' });
    res.json(messages);
  } catch (err) {
    next(err);
  }
}

export async function chatMessage(req, res, next) {
  try {
    const { conversationId, message, conversationTitle } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message is required.' });
    }

    const result = await handleChatRequest({
      user: req.user,
      conversationId,
      message,
      conversationTitle,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function streamChatMessage(req, res, next) {
  try {
    const { conversationId, message, conversationTitle } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message is required.' });
    }

    await handleStreamRequest({
      user: req.user,
      conversationId,
      message,
      conversationTitle,
      res,
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadKnowledgeDocument(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'File upload is required.' });
    }
    const document = await handleUploadDocument(req.user, req.file);
    res.status(201).json(document);
  } catch (err) {
    next(err);
  }
}

export async function reindexKnowledgeDocuments(req, res, next) {
  try {
    const result = await handleReindexDocuments();
    res.json(result);
  } catch (err) {
    next(err);
  }
}
