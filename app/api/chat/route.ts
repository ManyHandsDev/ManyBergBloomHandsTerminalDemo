import { NextRequest, NextResponse } from 'next/server';
import type { Conversation, ChatMessage } from '@/shared/types';

// In-memory store
const conversations = new Map<string, Conversation>();
const messages = new Map<string, ChatMessage[]>();

// Seed with a default conversation
conversations.set('general', {
  id: 'general',
  name: 'General',
  lastMessage: 'Welcome to Bloomberg MSG',
  lastMessageAt: new Date().toISOString(),
  unreadCount: 0,
});
messages.set('general', [
  { id: 'msg-1', conversationId: 'general', content: 'Welcome to Bloomberg MSG', sender: 'system', createdAt: new Date().toISOString() },
]);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get('conversationId');

  if (conversationId) {
    const msgs = messages.get(conversationId) ?? [];
    return NextResponse.json({ data: msgs });
  }

  const data = Array.from(conversations.values());
  return NextResponse.json({ data });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body?.conversationId || !body?.content) {
    return NextResponse.json(
      { error: 'Missing required fields: conversationId, content', code: 'MISSING_FIELDS' },
      { status: 400 }
    );
  }

  const msg: ChatMessage = {
    id: crypto.randomUUID(),
    conversationId: body.conversationId,
    content: body.content,
    sender: body.sender ?? 'user',
    createdAt: new Date().toISOString(),
  };

  const existing = messages.get(body.conversationId) ?? [];
  existing.push(msg);
  messages.set(body.conversationId, existing);

  const conv = conversations.get(body.conversationId);
  if (conv) {
    conv.lastMessage = msg.content;
    conv.lastMessageAt = msg.createdAt;
  }

  return NextResponse.json({ data: msg }, { status: 201 });
}
