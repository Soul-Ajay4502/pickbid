import { isTrustedImageUrl } from './imageUrl';
import { CHAT_MESSAGE_MAX } from './types';

/**
 * Request validation shared by the user and owner chat endpoints, so both
 * sides hold a message to the same rules.
 */

const MESSAGE_ID = /^\d{1,18}$/;
const CLIENT_ID = /^[A-Za-z0-9-]{8,64}$/;

/** A message id from a query string or body, or undefined if absent/malformed. */
export function messageIdParam(value: unknown): string | undefined {
  return typeof value === 'string' && MESSAGE_ID.test(value) ? value : undefined;
}

/** The `?after` / `?before` cursor of a thread read. */
export function threadCursor(params: URLSearchParams): { after?: string; before?: string } {
  return { after: messageIdParam(params.get('after')), before: messageIdParam(params.get('before')) };
}

export type MessageInput = { body: string; attachmentUrl: string | null; clientId: string };

/** A send's body, validated: text and/or one trusted image, plus the retry key. */
export function messageInput(raw: unknown): MessageInput | { error: string } {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const body = typeof data.body === 'string' ? data.body.replace(/\r\n/g, '\n').trim() : '';
  const attachmentUrl = typeof data.attachmentUrl === 'string' && data.attachmentUrl ? data.attachmentUrl : null;
  const clientId = typeof data.clientId === 'string' ? data.clientId : '';

  if (!CLIENT_ID.test(clientId)) return { error: 'Invalid clientId' };
  if (body.length > CHAT_MESSAGE_MAX) return { error: `Messages are limited to ${CHAT_MESSAGE_MAX} characters` };
  // Image URLs are rendered for the other side, so only our own uploads
  if (attachmentUrl && !isTrustedImageUrl(attachmentUrl)) return { error: 'Invalid attachment' };
  if (!body && !attachmentUrl) return { error: 'Message is empty' };
  return { body, attachmentUrl, clientId };
}
