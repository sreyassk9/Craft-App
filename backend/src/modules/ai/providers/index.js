import * as ollama from './ollamaProvider.js';
import * as openai from './openaiProvider.js';

// Decide provider: prefer OpenAI when OPENAI_API_KEY is set, otherwise Ollama
const useOpenAI = !!process.env.OPENAI_API_KEY || (process.env.AI_PROVIDER || '').toLowerCase() === 'openai';

const provider = useOpenAI ? openai : ollama;

export const embedText = provider.embedText;
export const generateChat = provider.generateChat;
export const streamChat = provider.streamChat;
export const checkHealth = provider.checkHealth || (async () => true);
