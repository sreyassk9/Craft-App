import React, { useEffect, useRef, useState } from 'react';
import { api } from '@/api/apiClient';
import { useAuth } from '@/lib/AuthContext';
import PageHeader from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, Plus, Trash2, Sparkles, Send, Edit3 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

const studentSuggestions = [
  'Summarize my profile.',
  'What are my active programs?',
  'Show my program participation summary.',
  'What new notifications do I have?',
  'What events are coming up?',
];

const adminSuggestions = [
  'Programs with highest enrollment.',
  'Search for urgent notifications.',
  'List students by department.',
  'What programs are open for registration?',
  'Show recent notification activity.',
];

export default function AIAssistant() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newTitle, setNewTitle] = useState('');
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [settings, setSettings] = useState(null);
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [ollamaHealthy, setOllamaHealthy] = useState(null);
  const { toast } = useToast();
  const bottomRef = useRef(null);

  useEffect(() => {
    loadSettings();
    loadConversations();
    loadOllamaHealth();
  }, []);

  useEffect(() => {
    if (activeConversation) {
      loadMessages(activeConversation.id);
      setNewTitle(activeConversation.title || '');
    } else {
      setMessages([]);
      setNewTitle('');
    }
  }, [activeConversation]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const visibleConversations = conversations.filter((conversation) => {
    if (!search.trim()) return true;
    return conversation.title?.toLowerCase().includes(search.toLowerCase());
  });

  const suggestions = user?.role === 'admin' ? adminSuggestions : studentSuggestions;

  async function loadSettings() {
    try {
      const response = await api.ai.getSettings();
      setSettings(response);
    } catch (err) {
      console.error(err);
    }
  }

  async function loadConversations() {
    setLoadingConversations(true);
    try {
      const list = await api.ai.getConversations();
      setConversations(list || []);
      if (!activeConversation && list?.length) {
        setActiveConversation(list[0]);
      }
    } catch (err) {
      setError(err.message || 'Unable to load conversations.');
    } finally {
      setLoadingConversations(false);
    }
  }

  async function loadMessages(conversationId) {
    try {
      const conversationMessages = await api.ai.getMessages(conversationId);
      setMessages(conversationMessages || []);
    } catch (err) {
      setError(err.message || 'Unable to load messages.');
    }
  }

  async function updateAISettings() {
   if (!settingsDraft) return;
   try {
     const updated = await api.ai.updateSettings(settingsDraft);
     setSettings(updated);
     setSettingsDraft(updated);
     toast({ title: 'AI settings saved successfully.' });
   } catch (err) {
     toast({ title: 'Unable to update AI settings', description: err.message, variant: 'destructive' });
   }
  }

  async function loadOllamaHealth() {
   try {
     await api.ai.getHealth();
     setOllamaHealthy(true);
   } catch (err) {
     setOllamaHealthy(false);
     console.warn('Ollama health check failed:', err.message);
   }
  }

  async function uploadKnowledgeDocument(file) {
    if (!file) return;
    setUploading(true);
    try {
      await api.ai.uploadDocument(file);
      toast({ title: 'Document uploaded successfully' });
    } catch (err) {
      toast({ title: 'Unable to upload document', description: err.message, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  }

  async function reindexKnowledgeDocuments() {
    setReindexing(true);
    try {
      const result = await api.ai.reindex();
      toast({ title: `Reindexed ${result.reindexed} documents` });
    } catch (err) {
      toast({ title: 'Unable to reindex documents', description: err.message, variant: 'destructive' });
    } finally {
      setReindexing(false);
    }
  }

  function copyResponse(content) {
    navigator.clipboard.writeText(content).then(() => {
      toast({ title: 'Response copied to clipboard.' });
    }).catch(() => {
      toast({ title: 'Unable to copy response', variant: 'destructive' });
    });
  }

  function regenerateResponse() {
    const lastUser = [...messages].reverse().find((msg) => msg.role === 'user');
    if (!lastUser) return;
    sendMessage(lastUser.content);
  }

  async function createNewConversation(title = 'New conversation') {
    const normalizedTitle = typeof title === 'string' ? title : 'New conversation';
    try {
      const conversation = await api.ai.createConversation(normalizedTitle);
      setConversations((prev) => [conversation, ...prev]);
      setActiveConversation(conversation);
      setNewTitle(conversation.title || normalizedTitle);
      return conversation;
    } catch (err) {
      setError(err.message || 'Unable to create conversation.');
      return null;
    }
  }

  async function ensureActiveConversation() {
    if (activeConversation) return activeConversation;
    return createNewConversation();
  }

  async function updateConversationTitle() {
    if (!activeConversation) return;
    try {
      await api.ai.updateConversationTitle(activeConversation.id, newTitle.trim() || 'Conversation');
      setConversations((prev) => prev.map((item) => (item.id === activeConversation.id ? { ...item, title: newTitle } : item)));
      setActiveConversation((prev) => prev ? { ...prev, title: newTitle } : prev);
    } catch (err) {
      setError(err.message || 'Unable to rename conversation.');
    }
  }

  async function deleteConversationById(conversationId) {
    const confirmed = window.confirm('Delete this conversation?');
    if (!confirmed) return;
    try {
      await api.ai.deleteConversation(conversationId);
      setConversations((prevConversations) => {
        const remaining = prevConversations.filter((item) => item.id !== conversationId);
        if (activeConversation?.id === conversationId) {
          setActiveConversation(remaining[0] || null);
        }
        return remaining;
      });
    } catch (err) {
      setError(err.message || 'Unable to delete conversation.');
    }
  }

  async function deleteActiveConversation() {
    if (!activeConversation) return;
    await deleteConversationById(activeConversation.id);
  }

  async function sendMessage(value) {
    if (!value?.trim() || sending) return;
    setError('');
    setSending(true);

    const conversation = await ensureActiveConversation();
    if (!conversation) {
      setSending(false);
      return;
    }

    const userMessage = { role: 'user', content: value };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');

    try {
      const response = await api.ai.chat(value, conversation.id, conversation.title);
      setMessages((prev) => [...prev, { role: 'assistant', content: response.assistantContent || 'No response was returned.' }]);
      await loadConversations();
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', content: err.message || 'Unable to send message.' }]);
    } finally {
      setSending(false);
    }
  }

  function handleSuggestionClick(question) {
    setInput(question);
  }

  const activeTitle = activeConversation ? activeConversation.title || 'New conversation' : 'Start a new conversation';

  return (
    <div className="flex min-h-[calc(100vh-6rem)] flex-col gap-4 pb-8">
      <PageHeader
        title="AI Assistant"
        subtitle="A ChatGPT-style assistant for your student management system."
        actions={
          <div className="flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-primary text-xs font-medium">
            <Sparkles className="h-4 w-4" />
            Offline-first AI
          </div>
        }
      />

      <div className="grid min-h-[calc(100vh-22rem)] gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <p className="text-sm font-semibold">Conversations</p>
              <p className="text-xs text-muted-foreground">Saved chats and history.</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => createNewConversation()}>
              <Plus className="mr-2 h-4 w-4" /> New
            </Button>
          </div>

          <div className="space-y-3 px-5 py-4">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search chats"
            />
            <div className="rounded-3xl border border-border bg-background p-3 text-xs text-muted-foreground">
              Tip: Use the sidebar to switch between conversations and keep your assistant context.
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-4">
            <div className="space-y-2">
              {loadingConversations ? (
                <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading conversations...
                </div>
              ) : visibleConversations.length ? (
                visibleConversations.map((conversation) => {
                  const active = conversation.id === activeConversation?.id;
                  return (
                    <div
                      key={conversation.id}
                      className={`flex items-start justify-between rounded-3xl border p-4 transition ${active ? 'border-primary bg-primary/10' : 'border-border bg-background hover:border-primary/70'}`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveConversation(conversation)}
                        className="flex-1 text-left"
                      >
                        <p className="text-sm font-semibold">{conversation.title || 'Untitled chat'}</p>
                        <p className="mt-2 text-xs text-muted-foreground">Updated {new Date(conversation.updated_at).toLocaleString()}</p>
                      </button>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          deleteConversationById(conversation.id);
                        }}
                        className="ml-4 rounded-full border border-border bg-background p-2 text-muted-foreground transition hover:border-destructive hover:text-destructive"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })
              ) : (
                <div className="rounded-3xl border border-dashed border-border bg-background p-4 text-sm text-muted-foreground">
                  No conversations yet. Start a new chat to begin.
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-border bg-muted p-4 text-sm text-muted-foreground">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground/80">Suggested prompts</p>
            <div className="mt-3 space-y-2">
              {suggestions.slice(0, 5).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => handleSuggestionClick(suggestion)}
                  className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-left text-sm transition hover:border-primary/70 hover:bg-primary/5"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <section className="flex min-h-[60vh] flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
          <div className="border-b border-border px-6 py-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-lg font-semibold">{activeTitle}</p>
                <p className="text-sm text-muted-foreground">{user?.role === 'admin' ? 'Administrator AI dashboard' : 'Student AI assistant'}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => updateConversationTitle()}>
                  <Edit3 className="mr-2 h-4 w-4" /> Rename
                </Button>
                <Button size="sm" variant="destructive" onClick={deleteActiveConversation}>
                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                </Button>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
              <span className="rounded-full border border-border bg-background px-3 py-1">Model: {settings?.model || 'phi3:mini'}</span>
              <span className="rounded-full border border-border bg-background px-3 py-1">Memory: {settings?.memory_length ?? 8} messages</span>
            </div>
          </div>

          {ollamaHealthy === false && (
            <div className="m-6 rounded-3xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              Local Ollama is unavailable. Start the Ollama service and verify the `OLLAMA_URL` value in `backend/.env` to enable AI replies.
            </div>
          )}

          <div className="flex flex-1 flex-col overflow-hidden px-6 py-5">
            <div className="flex-1 overflow-y-auto pr-2" style={{ minHeight: 0 }}>
              <div className="space-y-4">
                {messages.length === 0 && (
                  <div className="rounded-3xl border border-dashed border-border bg-background p-8 text-center text-sm text-muted-foreground">
                    Ask your assistant anything about programs, students, or notifications.
                  </div>
                )}

                {messages.map((msg) => (
                  <div
                    key={msg.id || `${msg.role}-${msg.content.slice(0, 16)}`}
                    className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[80%] rounded-[32px] p-4 text-sm leading-6 shadow-sm ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'border border-border bg-background text-foreground'}`}>
                      <div className="mb-2 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        {msg.role === 'assistant' ? 'Assistant' : msg.role === 'user' ? 'You' : 'Tool'}
                      </div>
                      <div className="prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                ))}

                <div ref={bottomRef} />
              </div>
            </div>

            <div className="mt-4 rounded-3xl border border-border bg-background p-4 shadow-sm">
              <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
                <Textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder="Ask the assistant about programs, notifications, or student records..."
                  rows={4}
                  className="min-h-[120px]"
                />
                <div className="flex flex-col gap-2">
                  <Button onClick={() => sendMessage(input)} disabled={!input.trim() || sending || ollamaHealthy === false} className="w-full">
                    {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />} Send
                  </Button>
                  <Button onClick={regenerateResponse} disabled={!messages.length || sending} variant="outline" className="w-full">
                    Regenerate response
                  </Button>
                </div>
              </div>
              {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
