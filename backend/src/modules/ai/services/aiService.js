import { prisma } from '../../../index.js';
import { buildSystemPrompt } from '../prompts/systemPrompt.js';
import { getToolDefinitions, executeTool } from './toolService.js';
import { buildRetrievalContext } from './ragService.js';
import {
  generateChat,
  streamChat,
  embedText,
} from '../providers/index.js';
import {
  removeDocumentEmbeddings,
  indexDocumentEmbeddings,
} from './embeddingService.js';
import { parseUploadedText } from '../utils/documentParser.js';

// Lightweight models optimized for CPU-only hardware
// qwen3:4b is ~4GB RAM, faster inference than qwen3:8b
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || 'qwen3:4b';
const DEFAULT_EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || 'nomic-embed-text';
const LEGACY_DEFAULT_MODELS = ['qwen3:8b', 'phi3:mini'];

// Handle migration from legacy large models
function isLegacyModel(model) {
  return LEGACY_DEFAULT_MODELS.includes(model);
}

export async function getOrCreateUserSettings(userId) {
  let settings = await prisma.aISettings.findUnique({ where: { user_id: userId } });
  
  // Migrate users from legacy large models to smaller CPU-friendly model
  if (settings && isLegacyModel(settings.model) && !isLegacyModel(DEFAULT_MODEL)) {
    settings = await prisma.aISettings.update({
      where: { user_id: userId },
      data: { model: DEFAULT_MODEL },
    });
  }

  if (!settings) {
    settings = await prisma.aISettings.create({
      data: {
        user_id: userId,
        model: DEFAULT_MODEL,
        embedding_model: DEFAULT_EMBEDDING_MODEL,
        temperature: 0.7,
        memory_length: 8,
        max_tokens: 256,
      },
    });
  }
  return settings;
}

export async function getConversations(userId) {
  return prisma.conversation.findMany({
    where: { user_id: userId },
    orderBy: { updated_at: 'desc' },
    select: {
      id: true,
      title: true,
      model: true,
      token_usage: true,
      response_time_ms: true,
      created_at: true,
      updated_at: true,
    },
  });
}

export async function createConversation(userId, title, model) {
  const settings = await getOrCreateUserSettings(userId);
  return prisma.conversation.create({
    data: {
      user_id: userId,
      title: title?.trim() || 'New Conversation',
      model: model || settings.model,
    },
  });
}

export async function updateConversationTitle(userId, conversationId, title) {
  return prisma.conversation.updateMany({
    where: { id: conversationId, user_id: userId },
    data: { title: title?.trim() || 'Conversation' },
  });
}

export async function deleteConversation(userId, conversationId) {
  return prisma.conversation.deleteMany({
    where: { id: conversationId, user_id: userId },
  });
}

export async function getConversationMessages(userId, conversationId) {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, user_id: userId },
  });
  if (!conversation) {
    return null;
  }

  return prisma.message.findMany({
    where: { conversation_id: conversationId },
    orderBy: { created_at: 'asc' },
    select: {
      id: true,
      role: true,
      content: true,
      tool_name: true,
      tool_input: true,
      tool_output: true,
      created_at: true,
    },
  });
}

export async function saveMessage(conversationId, role, content, extra = {}) {
  return prisma.message.create({
    data: {
      conversation_id: conversationId,
      role,
      content,
      ...extra,
    },
  });
}

function createOfflineFallbackResponse({ context }) {
  const ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
  const fallbackMessage = [
    `I could not connect to the local Ollama assistant at ${ollamaUrl}.`,
    'Start Ollama and verify the `OLLAMA_URL` setting in `backend/.env` to enable full AI-powered responses.',
  ];

  if (context) {
    fallbackMessage.push('', 'Relevant context available from the system:', context);
  } else {
    fallbackMessage.push('', 'No additional system context is available at the moment.');
  }

  fallbackMessage.push('', 'The assistant can still answer once Ollama is running.');
  return fallbackMessage.join('\n');
}

export async function buildHistoryMessages(conversationId, memoryLength) {
  const messages = await prisma.message.findMany({
    where: { conversation_id: conversationId },
    orderBy: { created_at: 'asc' },
  });

  const raw = messages.slice(-memoryLength).map((message) => {
    const item = { role: message.role, content: message.content };
    if (message.role === 'tool' && message.tool_name) {
      item.name = message.tool_name;
    }
    return item;
  });
  return raw;
}

function parseToolArguments(rawArguments) {
  if (!rawArguments) return {};
  if (typeof rawArguments === 'object') return rawArguments;
  try {
    return JSON.parse(rawArguments);
  } catch {
    return {};
  }
}

async function generateChatWithFallback(messages, options) {
  try {
    return await generateChat(messages, options);
  } catch (err) {
    if (options.tools && options.tools.length) {
      console.warn('Ollama chat with tools failed, retrying without tools:', err.message);
      const fallbackOptions = { ...options, tools: undefined };
      return await generateChat(messages, fallbackOptions);
    }
    throw err;
  }
}

export async function handleChatRequest({
  user,
  conversationId,
  message,
  conversationTitle,
}) {
  const settings = await getOrCreateUserSettings(user.id);
  const currentUser = await prisma.user.findUnique({ where: { id: user.id } });
  const conversation = conversationId
    ? await prisma.conversation.findFirst({ where: { id: conversationId, user_id: user.id } })
    : await createConversation(user.id, conversationTitle, settings.model);

  if (!conversation) {
    throw new Error('Conversation not found');
  }

  const updatedConversation = await prisma.conversation.update({
    where: { id: conversation.id },
    data: {
      title: conversation.title || 'New Conversation',
      model: settings.model,
      updated_at: new Date(),
    },
  });

  await saveMessage(conversation.id, 'user', message);

  const historyMessages = await buildHistoryMessages(conversation.id, settings.memory_length);
  const toolDefinitions = getToolDefinitions(user);
  let context = '';
  try {
    context = await buildRetrievalContext(user, message);
  } catch (err) {
    console.warn('RAG context could not be built:', err?.message || err);
    context = 'Relevant system and user data are temporarily unavailable.';
  }
  const systemPrompt = buildSystemPrompt({
    user: currentUser || user,
    context,
    settings,
  });

  const chatMessages = [
    { role: 'system', content: systemPrompt },
    ...historyMessages,
    { role: 'user', content: message },
  ];

  const start = Date.now();
  let assistantContent = '';
  let responseTimeMs = 0;

  try {
    const response = await generateChatWithFallback(chatMessages, {
      model: conversation.model || settings.model,
      temperature: settings.temperature,
      max_tokens: settings.max_tokens,
      tools: toolDefinitions,
      stream: false,
    });

    responseTimeMs = Date.now() - start;
    assistantContent = response.message?.content?.trim() || '';
    let toolCall = response.message?.tool_calls?.[0];

    if (toolCall && toolCall.function?.name) {
      const toolName = toolCall.function.name;
      const toolArgs = parseToolArguments(toolCall.function.arguments);
      const toolResult = await executeTool(toolName, toolArgs, user);

      await saveMessage(conversation.id, 'tool', JSON.stringify(toolResult, null, 2), {
        tool_name: toolName,
        tool_input: JSON.stringify(toolArgs),
        tool_output: JSON.stringify(toolResult),
      });

      const followUpMessages = [
        { role: 'system', content: systemPrompt },
        ...historyMessages,
        { role: 'user', content: message },
        {
          role: 'tool',
          name: toolName,
          content: JSON.stringify(toolResult, null, 2),
        },
      ];

      const finalResponse = await generateChatWithFallback(followUpMessages, {
        model: conversation.model || settings.model,
        temperature: settings.temperature,
        max_tokens: settings.max_tokens,
        tools: toolDefinitions,
        stream: false,
      });

      assistantContent = finalResponse.message?.content?.trim() || assistantContent;
    }
  } catch (err) {
    const message = err.message || 'Unable to generate a response at this time.';
    if (message.includes('Unable to connect to Ollama')) {
      assistantContent = createOfflineFallbackResponse({ context });
    } else {
      assistantContent = message;
    }
    responseTimeMs = Date.now() - start;
  }

  await saveMessage(conversation.id, 'assistant', assistantContent);

  await prisma.conversation.update({
    where: { id: conversation.id },
    data: {
      token_usage: (conversation.token_usage || 0) + Number(responseTimeMs || 0),
      response_time_ms: responseTimeMs,
      updated_at: new Date(),
    },
  });

  return {
    conversationId: conversation.id,
    conversationTitle: conversation.title,
    assistantContent,
    responseTimeMs,
  };
}

export async function handleStreamRequest({
  user,
  conversationId,
  message,
  conversationTitle,
  res,
}) {
  const settings = await getOrCreateUserSettings(user.id);
  const currentUser = await prisma.user.findUnique({ where: { id: user.id } });
  const conversation = conversationId
    ? await prisma.conversation.findFirst({ where: { id: conversationId, user_id: user.id } })
    : await createConversation(user.id, conversationTitle, settings.model);

  if (!conversation) {
    throw new Error('Conversation not found');
  }

  await saveMessage(conversation.id, 'user', message);
  const historyMessages = await buildHistoryMessages(conversation.id, settings.memory_length);
  let context = '';
  try {
    context = await buildRetrievalContext(user, message);
  } catch (err) {
    console.warn('RAG context could not be built:', err?.message || err);
    context = 'Relevant system and user data are temporarily unavailable.';
  }
  const systemPrompt = buildSystemPrompt({ user: currentUser || user, context, settings });
  const chatMessages = [
    { role: 'system', content: systemPrompt },
    ...historyMessages,
    { role: 'user', content: message },
  ];

  try {
    await streamChat(
      chatMessages,
      {
        model: conversation.model || settings.model,
        temperature: settings.temperature,
        max_tokens: settings.max_tokens,
        stream: true,
      },
      res,
    );
  } catch (err) {
    if (err.message?.includes('Unable to connect to Ollama')) {
      const fallback = createOfflineFallbackResponse({ context });
      res.setHeader('Content-Type', 'application/x-ndjson');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.flushHeaders();
      res.write(JSON.stringify({ message: { content: fallback } }) + '\n');
      res.end();
      return;
    }
    throw err;
  }
}

export async function handleUploadDocument(user, file) {
  const parsed = await parseUploadedText(file);
  const document = await prisma.knowledgeDocument.create({
    data: {
      title: parsed.title,
      source: parsed.source,
      source_type: parsed.sourceType,
      content: parsed.content,
      metadata: JSON.stringify({ ...parsed.metadata, uploaded_by: user.id }),
    },
  });

  await removeDocumentEmbeddings(document.id);
  await indexDocumentEmbeddings(document, DEFAULT_EMBEDDING_MODEL);
  return document;
}

export async function handleReindexDocuments() {
  const documents = await prisma.knowledgeDocument.findMany();
  for (const document of documents) {
    await removeDocumentEmbeddings(document.id);
    await indexDocumentEmbeddings(document, DEFAULT_EMBEDDING_MODEL);
  }
  return { reindexed: documents.length };
}
