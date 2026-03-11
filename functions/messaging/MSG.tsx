'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import type { Conversation, ChatMessage } from '@/shared/types';

// ---------------------------------------------------------------------------
// Fetch helpers
// ---------------------------------------------------------------------------

async function fetchConversations(): Promise<Conversation[]> {
  const res = await fetch('/api/chat');
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `API error ${res.status}`);
  }
  const json = await res.json();
  return (json.data ?? json) as Conversation[];
}

async function fetchMessages(conversationId: string): Promise<ChatMessage[]> {
  const res = await fetch(`/api/chat?conversationId=${conversationId}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `API error ${res.status}`);
  }
  const json = await res.json();
  return (json.data ?? json) as ChatMessage[];
}

async function sendMessage(conversationId: string, content: string, sender: string = 'User'): Promise<ChatMessage> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ conversationId, content, sender }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `API error ${res.status}`);
  }
  const json = await res.json();
  return (json.data ?? json) as ChatMessage;
}

// ---------------------------------------------------------------------------
// Format relative time  "2024-03-15T14:30:00Z" → "14:30" or "Mar 15"
// ---------------------------------------------------------------------------

function formatMsgTime(dateStr: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';

  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();

  if (isToday) {
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function MessagingScreen({ panelId }: FunctionScreenProps) {
  // Conversation state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convoLoading, setConvoLoading] = useState(true);
  const [convoError, setConvoError] = useState<string | null>(null);
  const [selectedConvoId, setSelectedConvoId] = useState<string | null>(null);

  // Messages state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [msgsLoading, setMsgsLoading] = useState(false);
  const [msgsError, setMsgsError] = useState<string | null>(null);

  // Input state
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Scroll to bottom when messages change
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Load conversations on mount
  useEffect(() => {
    let cancelled = false;
    setConvoLoading(true);
    setConvoError(null);

    fetchConversations()
      .then((data) => {
        if (!cancelled) {
          setConversations(data);
          setConvoLoading(false);
          // Auto-select first conversation
          if (data.length > 0 && !selectedConvoId) {
            setSelectedConvoId(data[0].id);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setConvoError(err instanceof Error ? err.message : 'Failed to load conversations');
          setConvoLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Load messages when conversation changes
  useEffect(() => {
    if (!selectedConvoId) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setMsgsLoading(true);
    setMsgsError(null);

    fetchMessages(selectedConvoId)
      .then((data) => {
        if (!cancelled) {
          setMessages(data);
          setMsgsLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setMsgsError(err instanceof Error ? err.message : 'Failed to load messages');
          setMsgsLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [selectedConvoId]);

  // Scroll to bottom when messages update
  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Send message handler
  const handleSend = useCallback(async () => {
    if (!inputText.trim() || !selectedConvoId || sending) return;

    const text = inputText.trim();
    setInputText('');
    setSending(true);
    setSendError(null);

    try {
      const newMsg = await sendMessage(selectedConvoId, text);
      setMessages((prev) => [...prev, newMsg]);

      // Update conversation's last message in the list
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedConvoId
            ? { ...c, lastMessage: text, lastMessageAt: newMsg.createdAt }
            : c
        )
      );
    } catch (err) {
      // On error, put the text back and show error
      setInputText(text);
      setSendError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }, [inputText, selectedConvoId, sending]);

  // Handle enter key
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  // Select conversation
  const handleSelectConvo = useCallback((id: string) => {
    setSelectedConvoId(id);
    inputRef.current?.focus();
  }, []);

  const selectedConvo = conversations.find((c) => c.id === selectedConvoId) ?? null;

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">MSG</span>
        <span className="text-bb-muted text-xs">Bloomberg Messaging</span>
        {selectedConvo && (
          <span className="text-bb-white text-xs ml-auto">{selectedConvo.name}</span>
        )}
      </div>

      {/* Main content: two-panel layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left panel: conversation list (30%) */}
        <div className="w-[30%] min-w-[160px] border-r border-bb-border flex flex-col overflow-hidden">
          <div className="px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
            <span className="text-bb-amber text-2xs font-semibold uppercase">Conversations</span>
          </div>

          <div className="flex-1 overflow-y-auto">
            {convoLoading ? (
              <div className="p-2 text-bb-amber text-2xs animate-pulse">Loading...</div>
            ) : convoError ? (
              <div className="p-2 text-bb-red text-2xs">{convoError}</div>
            ) : conversations.length === 0 ? (
              <div className="p-2 text-bb-muted text-2xs">No conversations.</div>
            ) : (
              conversations.map((convo) => {
                const isSelected = convo.id === selectedConvoId;
                return (
                  <button
                    key={convo.id}
                    onClick={() => handleSelectConvo(convo.id)}
                    className={`
                      w-full text-left px-2 py-1.5 border-b border-bb-border/30
                      transition-colors cursor-pointer
                      ${isSelected ? 'bg-bb-bg-hover' : 'hover:bg-bb-bg-row'}
                    `}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-semibold truncate ${isSelected ? 'text-bb-amber' : 'text-bb-white'}`}>
                        {convo.name}
                      </span>
                      {convo.unreadCount > 0 && (
                        <span className="bg-bb-amber text-bb-bg text-2xs font-bold px-1 rounded-sm ml-1 shrink-0">
                          {convo.unreadCount}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="text-bb-muted text-2xs truncate max-w-[70%]">
                        {convo.lastMessage ?? 'No messages'}
                      </span>
                      <span className="text-bb-muted-2 text-2xs shrink-0">
                        {formatMsgTime(convo.lastMessageAt)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right panel: message thread (70%) */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {!selectedConvoId ? (
            <div className="flex items-center justify-center flex-1">
              <div className="text-bb-muted text-xs">Select a conversation to start messaging.</div>
            </div>
          ) : (
            <>
              {/* Messages area */}
              <div className="flex-1 overflow-y-auto px-2 py-1">
                {msgsLoading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-bb-amber text-2xs animate-pulse">Loading messages...</div>
                  </div>
                ) : msgsError ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-bb-red text-2xs">{msgsError}</div>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-bb-muted text-2xs">No messages yet. Start the conversation.</div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {messages.map((msg) => {
                      const isUser = msg.sender === 'User';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`
                              max-w-[80%] px-2 py-1 text-xs font-mono
                              ${isUser
                                ? 'bg-bb-blue/20 text-bb-white border border-bb-blue/30'
                                : 'bg-bb-bg-row text-bb-white border border-bb-border'
                              }
                            `}
                          >
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className={`text-2xs font-semibold ${isUser ? 'text-bb-blue' : 'text-bb-amber'}`}>
                                {msg.sender}
                              </span>
                              <span className="text-bb-muted-2 text-2xs">
                                {formatMsgTime(msg.createdAt)}
                              </span>
                            </div>
                            <div className="text-xs whitespace-pre-wrap break-words">{msg.content}</div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Input bar */}
              <div className="border-t border-bb-border bg-bb-bg-alt px-2 py-1.5 shrink-0">
                {sendError && (
                  <div className="flex items-center justify-between mb-1 px-1 py-0.5 bg-bb-red/10 border border-bb-red/30">
                    <span className="text-bb-red text-2xs font-mono">{sendError}</span>
                    <button
                      onClick={() => setSendError(null)}
                      className="text-bb-red text-2xs font-mono ml-2 hover:text-bb-red/70"
                    >
                      ✕
                    </button>
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputText}
                    onChange={(e) => { setInputText(e.target.value); if (sendError) setSendError(null); }}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a message..."
                    disabled={sending}
                    className="flex-1 bg-bb-bg border border-bb-border text-bb-white text-xs px-2 py-1 font-mono placeholder:text-bb-muted-2 focus:outline-none focus:border-bb-amber disabled:opacity-50"
                  />
                  <button
                    onClick={handleSend}
                    disabled={!inputText.trim() || sending}
                    className="px-3 py-1 text-xs font-semibold bg-bb-amber text-bb-bg hover:bg-bb-yellow disabled:opacity-50 transition-colors shrink-0"
                  >
                    {sending ? '...' : 'Send'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
