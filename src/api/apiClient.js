const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

function getToken() {
  return localStorage.getItem('token');
}

async function request(path, options = {}, timeoutMs = 0) {
  const token = getToken();

  // If caller passed a FormData body, do not set a Content-Type header so the
  // browser can set the correct multipart/form-data boundary automatically.
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: 'Bearer ' + token } : {}),
    ...options.headers,
  };

  const controller = timeoutMs ? new AbortController() : null;
  const timeoutId = timeoutMs ? setTimeout(() => controller?.abort(), timeoutMs) : null;

  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      ...(controller ? { signal: controller.signal } : {}),
    });

    if (res.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
      throw new Error('Session expired');
    }

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || `Request failed: ${res.status}`);
    }

    if (res.status === 204) return null;
    return res.json();
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error(`Request timed out after ${timeoutMs}ms.`);
    }
    throw error;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function makeEntityClient(resource) {
  return {
    list: (sort, limit) => {
      const params = new URLSearchParams();
      if (sort) params.set('sort', sort);
      if (limit) params.set('limit', limit);
      const qs = params.toString();
      return request(`/${resource}${qs ? `?${qs}` : ''}`);
    },
    filter: (query = {}, sort, limit) => {
      const params = new URLSearchParams();
      Object.entries(query).forEach(([k, v]) => params.set(k, v));
      if (sort) params.set('sort', sort);
      if (limit) params.set('limit', limit);
      return request(`/${resource}?${params.toString()}`);
    },
    get: (id) => request(`/${resource}/${id}`),
    create: (data) => request(`/${resource}`, { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/${resource}/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id) => request(`/${resource}/${id}`, { method: 'DELETE' }),
    bulkCreate: (data) => request(`/${resource}/bulk`, { method: 'POST', body: JSON.stringify(data) }),
  };
}

export const api = {
  // Auth
  auth: {
    async login(email, password) {
      const { token, user } = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem('token', token);
      return user;
    },
    async register({ email, password, full_name }) {
      const { token, user } = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, full_name }),
      });
      localStorage.setItem('token', token);
      return user;
    },
    async me() {
      return request('/auth/me');
    },
    async registerAdmin({ email, password, full_name, role = 'admin' }) {
      return request('/auth/register-admin', {
        method: 'POST',
        body: JSON.stringify({ email, password, full_name, role }),
      });
    },
    async forgotPassword(email) {
      return request('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
    },
    async resetPassword(token, newPassword) {
      return request('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
    },
    logout() {
      localStorage.removeItem('token');
    },
    isAuthenticated() {
      return !!getToken();
    },
  },

  // Entities
  entities: {
    Student: {
      ...makeEntityClient('students'),
      getMine: () => request('/students/me'),
    },
    User: makeEntityClient('users'),
    Program: {
      ...makeEntityClient('programs'),
      getDetails: (id) => request(`/programs/${id}`),
      addParticipant: (programId, data) => request(`/programs/${programId}/participants`, { method: 'POST', body: JSON.stringify(data) }),
      updateParticipant: (programId, participantId, data) => request(`/programs/${programId}/participants/${participantId}`, { method: 'PUT', body: JSON.stringify(data) }),
      removeParticipant: (programId, participantId) => request(`/programs/${programId}/participants/${participantId}`, { method: 'DELETE' }),
    },
    Notification: makeEntityClient('notifications'),
  },

  // AI Assistant
  ai: {
    chat: (message, conversationId, conversationTitle) => request('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, conversationId, conversationTitle }),
    }, 25000),
    stream: async (message, conversationId, conversationTitle, onChunk, signal) => {
      const token = getToken();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);
      try {
        const res = await fetch(`${API_URL}/ai/stream`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: 'Bearer ' + token } : {}),
          },
          signal: signal || controller.signal,
          body: JSON.stringify({ message, conversationId, conversationTitle }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || `Request failed: ${res.status}`);
        }

        const reader = res.body?.getReader();
        if (!reader) return;
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newlineIndex;
          while ((newlineIndex = buffer.indexOf('\n')) >= 0) {
            const chunk = buffer.slice(0, newlineIndex).trim();
            buffer = buffer.slice(newlineIndex + 1);
            if (chunk) {
              try {
                const parsed = JSON.parse(chunk);
                const content = parsed.message?.content || parsed.message?.thinking || chunk;
                onChunk(content);
              } catch {
                onChunk(chunk);
              }
            }
          }
        }

        if (buffer.trim()) {
          try {
            const parsed = JSON.parse(buffer.trim());
            onChunk(parsed.message?.content || parsed.message?.thinking || buffer.trim());
          } catch {
            onChunk(buffer.trim());
          }
        }
      } finally {
        clearTimeout(timeoutId);
      }
    },
    getConversations: () => request('/ai/conversations'),
    getMessages: (conversationId) => request(`/ai/messages/${conversationId}`),
    createConversation: (title) => request('/ai/conversations', { method: 'POST', body: JSON.stringify({ title }) }),
    updateConversationTitle: (id, title) => request(`/ai/conversations/${id}`, { method: 'PUT', body: JSON.stringify({ title }) }),
    deleteConversation: (id) => request(`/ai/conversations/${id}`, { method: 'DELETE' }),
    getSettings: () => request('/ai/settings'),
    updateSettings: (settings) => request('/ai/settings', { method: 'PUT', body: JSON.stringify(settings) }),
    uploadDocument: (file) => {
      const fd = new FormData();
      fd.append('file', file);
      return request('/ai/upload', { method: 'POST', body: fd });
    },
    reindex: () => request('/ai/reindex', { method: 'POST' }),
    getHealth: () => request('/ai/health'),
  },

  search: {
    query: (q) => request(`/search?q=${encodeURIComponent(q)}`),
  },

  // Import endpoints (file uploads). Backend should accept these routes and
  // process uploaded Excel/CSV files.
  import: {
    users: (file) => {
      const fd = new FormData();
      fd.append('file', file);
      return request('/import/users', { method: 'POST', body: fd });
    },
    programs: (file) => {
      const fd = new FormData();
      fd.append('file', file);
      return request('/import/programs', { method: 'POST', body: fd });
    },
    programParticipants: (programId, file) => {
      const fd = new FormData();
      fd.append('file', file);
      return request(`/programs/${programId}/participants/import`, { method: 'POST', body: fd });
    },
  },
};



