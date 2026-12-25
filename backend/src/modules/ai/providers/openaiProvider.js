const OPENAI_BASE = 'https://api.openai.com/v1';
const REQUEST_TIMEOUT_MS = parseInt(process.env.OPENAI_TIMEOUT || process.env.OLLAMA_TIMEOUT || '60000', 10);

function createAbortController(timeoutMs) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  return { controller, timeoutId };
}

function getApiKey() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY is not set');
  return key;
}

async function request(path, payload, opts = {}) {
  const apiKey = getApiKey();
  const { controller, timeoutId } = createAbortController(REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${OPENAI_BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error(`OpenAI request timed out after ${REQUEST_TIMEOUT_MS}ms.`);
    }
    throw new Error(`OpenAI request failed: ${error.message || 'Unknown network error'}`);
  }

  clearTimeout(timeoutId);

  if (!response.ok) {
    const text = await response.text().catch(() => 'Unknown error');
    throw new Error(`OpenAI request failed (${response.status}): ${text}`);
  }

  return response.json();
}

export async function embedText(input, model) {
  const payload = {
    input,
    model: model || process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
  };
  const data = await request('/embeddings', payload);
  if (!data || !data.data) throw new Error('Invalid embedding response from OpenAI');
  // return array of embeddings matching input array or single
  const embeddings = data.data.map((d) => d.embedding);
  return Array.isArray(input) ? embeddings : embeddings[0];
}

export async function generateChat(messages, options = {}) {
  const payload = {
    model: options.model || process.env.OPENAI_MODEL || 'gpt-4o-mini',
    messages,
    temperature: typeof options.temperature === 'number' ? options.temperature : 0.7,
    max_tokens: options.max_tokens || 256,
    // do not include tools — tools / function-calls require a different handling
  };

  const data = await request('/chat/completions', payload);
  // Normalize to Ollama-like response shape used by aiService
  const message = data.choices?.[0]?.message || { role: 'assistant', content: data.choices?.[0]?.text || '' };
  return { message };
}

export async function streamChat(messages, options = {}, res) {
  const apiKey = getApiKey();
  const payload = {
    model: options.model || process.env.OPENAI_MODEL || 'gpt-4o-mini',
    messages,
    temperature: typeof options.temperature === 'number' ? options.temperature : 0.7,
    max_tokens: options.max_tokens || 256,
    stream: true,
  };

  const { controller, timeoutId } = createAbortController(REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${OPENAI_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error(`OpenAI stream timed out after ${REQUEST_TIMEOUT_MS}ms.`);
    }
    throw new Error(`OpenAI stream failed: ${error.message || 'Unknown network error'}`);
  }

  clearTimeout(timeoutId);

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => 'Unknown error');
    throw new Error(`OpenAI stream failed (${response.status}): ${text}`);
  }

  // Forward raw streamed chunks as NDJSON lines to match existing client handling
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
        if (!line) continue;
        // OpenAI SSE stream uses lines like: data: {json}\n\n
        // strip leading 'data:' if present
        const payloadLine = line.startsWith('data:') ? line.replace(/^data:\s*/, '') : line;
        if (payloadLine === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payloadLine);
          // Wrap in an object with message.content so client can use same code path
          res.write(JSON.stringify({ message: { content: parsed.choices?.[0]?.delta?.content || '' } }) + '\n');
        } catch (err) {
          // if not JSON, just forward raw
          res.write(line + '\n');
        }
      }
    }

    if (buffer.trim()) {
      res.write(buffer.trim() + '\n');
    }
  } catch (error) {
    console.error('Error during OpenAI stream processing:', error.message);
  }

  res.end();
}
