'use client';

import { memo } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import { markdownComponents } from '@/components/Markdown';

const components: Components = {
  ...markdownComponents,
  // Anyone can write a chat message, and an inline image would load from any
  // address the moment it's read. It becomes a link; real images are attachments.
  img: ({ src, alt }) => typeof src === 'string' && src
    ? <a href={src} target="_blank" rel="noopener noreferrer nofollow">{alt || src}</a>
    : <>{alt}</>,
};

// `remark-breaks` keeps a single Enter as a line break, as people type in a chat
const plugins = [remarkGfm, remarkBreaks];

/**
 * A chat message's text as markdown. Same safety as `Markdown`: no raw HTML.
 * Memoised because an open thread re-renders on every poll.
 */
export default memo(function ChatMarkdown({ text }: { text: string }) {
  return (
    <div className="md-body chat-md">
      <ReactMarkdown remarkPlugins={plugins} components={components}>{text}</ReactMarkdown>
    </div>
  );
});
