const baseUrl = process.env.OLLAMA_URL?.replace(/\/(api|v1)$/i, '') || 'http://localhost:11434';
const REQUEST_TIMEOUT_MS = parseInt(process.env.OLLAMA_TIMEOUT || '60000', 10);
const OLLAMA_KEEP_ALIVE = process.env.OLLAMA_KEEP_ALIVE || '5m';

function buildUrl(path) {
  return `${baseUrl}/api${path}`;
}

function createAbortController(timeoutMs) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  return { controller, timeoutId };
}

async function request(path, payload) {
  let response;
  const { controller, timeoutId } = createAbortController(REQUEST_TIMEOUT_MS);

  try {
    response = await fetch(buildUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error(`Ollama request timed out after ${REQUEST_TIMEOUT_MS}ms. Model may be overloaded or CPU-bound.`);
    }
    const message = error?.cause?.code === 'ECONNREFUSED'
      ? `Unable to connect to Ollama at ${baseUrl}. Start Ollama and ensure OLLAMA_URL is set correctly.`
      : `Ollama request failed: ${error.message || 'Unknown network error'}`;
    throw new Error(message);
  }

  clearTimeout(timeoutId);

  if (!response.ok) {
    const text = await response.text().catch(() => 'Unknown error');
    throw new Error(`Ollama request failed (${response.status}): ${text}`);
  }

  return response.json();
}

export async function embedText(input, model) {
  const payload = { model, input };
  const data = await request('/embed', payload);
  if (Array.isArray(data.embeddings) && data.embeddings.length) {
    return Array.isArray(input) ? data.embeddings : [data.embeddings].flat();
  }
  throw new Error('Invalid embedding response from Ollama');
}

export async function generateChat(messages, options = {}) {
  const payload = {
    model: options.model,
    messages,
    temperature: options.temperature || 0.7,
    num_predict: options.max_tokens || 256,
    num_ctx: options.num_ctx || 4096,
    keep_alive: OLLAMA_KEEP_ALIVE,
    stream: options.stream || false,
  };

  // Disable thinking mode for Qwen3 to reduce latency and resource usage
  if (options.model?.includes('qwen')) {
    payload.options = {
      think: false,
    };
  }

  if (Array.isArray(options.tools) && options.tools.length) {
    payload.tools = options.tools;
  }

  const data = await request('/chat', payload);
  return data;
}

export async function checkHealth() {
  let response;
  try {
    response = await fetch(`${baseUrl}/api/tags`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const message = error?.cause?.code === 'ECONNREFUSED'
      ? `Unable to connect to Ollama at ${baseUrl}. Start Ollama and ensure OLLAMA_URL is set correctly.`
      : `Ollama health check failed: ${error.message || 'Unknown network error'}`;
    throw new Error(message);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => 'Unknown error');
    throw new Error(`Ollama health check failed (${response.status}): ${text}`);
  }

  const payload = await response.json().catch(() => null);
  if (!payload?.models?.length) {
    throw new Error('Ollama is running but no models are available. Pull a model first.');
  }

  return true;
}

export async function streamChat(messages, options = {}, res) {
  const payload = {
    model: options.model,
    messages,
    temperature: options.temperature || 0.7,
    num_predict: options.max_tokens || 256,
    num_ctx: options.num_ctx || 4096,
    keep_alive: OLLAMA_KEEP_ALIVE,
    stream: true,
  };

  // Disable thinking mode for Qwen3 to reduce latency and resource usage
  if (options.model?.includes('qwen')) {
    payload.options = {
      think: false,
    };
  }

  let response;
  const { controller, timeoutId } = createAbortController(REQUEST_TIMEOUT_MS);

  try {
    response = await fetch(buildUrl('/chat'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error(`Ollama stream timed out after ${REQUEST_TIMEOUT_MS}ms. Model may be overloaded or CPU-bound.`);
    }
    const message = error?.cause?.code === 'ECONNREFUSED'
      ? `Unable to connect to Ollama at ${baseUrl}. Start Ollama and ensure OLLAMA_URL is set correctly.`
      : `Ollama stream failed: ${error.message || 'Unknown network error'}`;
    throw new Error(message);
  }

  clearTimeout(timeoutId);

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => 'Unknown error');
    throw new Error(`Ollama stream failed (${response.status}): ${text}`);
  }

  res.setHeader('Content-Type', 'application/x-ndjson');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.flushHeaders();

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newlineIndex;
      while ((newlineIndex = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newlineIndex).trim();
        buffer = buffer.slice(newlineIndex + 1);
        if (line) {
          res.write(line + '\n');
        }
      }
    }

    if (buffer.trim()) {
      res.write(buffer.trim() + '\n');
    }
  } catch (error) {
    console.error('Error during stream processing:', error.message);
  }

  res.end();
}
