import React, { useState } from 'react';
import { Check, Copy, ImageOff } from 'lucide-react';
import { AUTHOR_AVATAR_PRESET, type BlogPost, type EditorBlock } from '../types/blog';
import { sanitizeInlineHtml } from '../lib/sanitizeAndMarkdown';

interface ArticleReaderProps {
  post: BlogPost;
  authorAvatarUrl?: string;
}

export const ArticleReader: React.FC<ArticleReaderProps> = ({ post, authorAvatarUrl }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const displayDate = new Date(post.publishedAtMs || post.updatedAtMs).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const handleCopyCode = async (blockId: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(blockId);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  let firstParagraphSeen = false;

  const renderBlock = (block: EditorBlock) => {
    switch (block.type) {
      case 'paragraph': {
        const clean = sanitizeInlineHtml(block.html || '');
        if (!clean.trim()) return null;
        const applyDropCap = !firstParagraphSeen;
        firstParagraphSeen = true;
        return (
          <p
            key={block.id}
            className={`prose-inline font-editorial text-[19px] leading-[1.78] text-zinc-800 dark:text-zinc-200 mb-7 ${
              applyDropCap ? 'editorial-dropcap' : ''
            }`}
            dangerouslySetInnerHTML={{ __html: clean }}
          />
        );
      }
      case 'heading2': {
        const clean = sanitizeInlineHtml(block.html || '');
        if (!clean.trim()) return null;
        return (
          <h2
            key={block.id}
            className="prose-inline font-editorial text-2xl sm:text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 mt-12 mb-4 text-balance"
            dangerouslySetInnerHTML={{ __html: clean }}
          />
        );
      }
      case 'heading3': {
        const clean = sanitizeInlineHtml(block.html || '');
        if (!clean.trim()) return null;
        return (
          <h3
            key={block.id}
            className="prose-inline font-ui text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 mt-9 mb-3 text-balance"
            dangerouslySetInnerHTML={{ __html: clean }}
          />
        );
      }
      case 'quote': {
        const clean = sanitizeInlineHtml(block.html || '');
        if (!clean.trim()) return null;
        return (
          <figure
            key={block.id}
            className="my-10 py-6 border-y border-zinc-200 dark:border-zinc-800 text-center px-4"
          >
            <blockquote
              className="prose-inline font-editorial italic text-xl sm:text-2xl leading-[1.55] text-zinc-800 dark:text-zinc-100 max-w-xl mx-auto"
              dangerouslySetInnerHTML={{ __html: clean }}
            />
            {block.caption && (
              <figcaption className="mt-3 text-xs tracking-wide text-zinc-500 dark:text-zinc-400">
                — {block.caption}
              </figcaption>
            )}
          </figure>
        );
      }
      case 'callout': {
        const clean = sanitizeInlineHtml(block.html || '');
        if (!clean.trim()) return null;
        return (
          <aside
            key={block.id}
            className="my-8 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/70 px-6 py-5 text-[15px] leading-[1.7] text-zinc-700 dark:text-zinc-300 prose-inline"
            dangerouslySetInnerHTML={{ __html: clean }}
          />
        );
      }
      case 'bulletList': {
        const items = (block.items || []).map((i) => sanitizeInlineHtml(i)).filter((i) => i.trim());
        if (!items.length) return null;
        return (
          <ul
            key={block.id}
            className="my-6 pl-6 space-y-3 list-disc marker:text-zinc-400 dark:marker:text-zinc-500 font-editorial text-[18px] leading-[1.7] text-zinc-800 dark:text-zinc-200"
          >
            {items.map((item, idx) => (
              <li key={idx} className="prose-inline" dangerouslySetInnerHTML={{ __html: item }} />
            ))}
          </ul>
        );
      }
      case 'numberedList': {
        const items = (block.items || []).map((i) => sanitizeInlineHtml(i)).filter((i) => i.trim());
        if (!items.length) return null;
        return (
          <ol
            key={block.id}
            className="my-6 pl-6 space-y-3 list-decimal marker:text-zinc-500 font-editorial text-[18px] leading-[1.7] text-zinc-800 dark:text-zinc-200"
          >
            {items.map((item, idx) => (
              <li key={idx} className="prose-inline" dangerouslySetInnerHTML={{ __html: item }} />
            ))}
          </ol>
        );
      }
      case 'code': {
        const code = block.code || '';
        return (
          <div
            key={block.id}
            className="my-8 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800 text-xs text-zinc-400">
              <span className="font-code">{block.language || 'typescript'}</span>
              <button
                type="button"
                onClick={() => handleCopyCode(block.id, code)}
                className="flex items-center gap-1.5 hover:text-white transition-colors"
              >
                {copiedId === block.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-5 overflow-x-auto text-[13.5px] leading-relaxed font-code">
              <code>{code}</code>
            </pre>
          </div>
        );
      }
      case 'image': {
        if (!block.url) return null;
        const widthClass =
          block.layout === 'full'
            ? 'sm:-mx-20'
            : block.layout === 'wide'
            ? 'sm:-mx-8'
            : '';
        return (
          <figure key={block.id} className={`my-10 ${widthClass}`}>
            {brokenImages[block.id] ? (
              <div className="aspect-[16/9] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 flex flex-col items-center justify-center text-zinc-500 p-6">
                <ImageOff className="w-6 h-6 mb-2" />
                <span className="text-xs">{block.caption || 'Editorial figure unavailable'}</span>
              </div>
            ) : (
              <img
                src={block.url}
                alt={block.caption || post.title || 'Article figure'}
                referrerPolicy="no-referrer"
                onError={() => setBrokenImages((prev) => ({ ...prev, [block.id]: true }))}
                className="w-full rounded-xl object-cover max-h-[520px]"
              />
            )}
            {block.caption && (
              <figcaption className="mt-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {block.caption}
              </figcaption>
            )}
          </figure>
        );
      }
      case 'divider': {
        return (
          <div key={block.id} className="my-10 flex items-center justify-center gap-4 text-zinc-400 dark:text-zinc-600 select-none" aria-hidden="true">
            <span>*</span>
            <span>*</span>
            <span>*</span>
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <article className="max-w-[700px] mx-auto px-5 py-12">
      <header className="mb-10">
        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-4">
          <span>{post.topic || 'Essay'}</span>
          <span aria-hidden="true">·</span>
          <span>{displayDate}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{post.readingTimeMinutes || 1} min read</span>
        </div>

        <h1 className="font-editorial text-3xl sm:text-[42px] font-semibold leading-[1.14] tracking-tight text-zinc-900 dark:text-zinc-50 text-balance mb-4">
          {post.title || 'Untitled Essay'}
        </h1>

        {post.subtitle && (
          <p className="text-lg sm:text-xl leading-relaxed text-zinc-600 dark:text-zinc-400 mb-8">
            {post.subtitle}
          </p>
        )}

        <div className="flex items-center gap-3.5 py-4 border-y border-zinc-200 dark:border-zinc-800">
          <img
            src={authorAvatarUrl || AUTHOR_AVATAR_PRESET}
            alt={post.authorName}
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full object-cover bg-zinc-200 dark:bg-zinc-800"
          />
          <div>
            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {post.authorName}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {post.wordCount.toLocaleString()} words
              {post.slug ? ` · /${post.slug}` : ''}
            </div>
          </div>
        </div>
      </header>

      {post.coverImageUrl && (
        <figure className="mb-12 sm:-mx-10">
          {brokenImages['cover'] ? (
            <div className="aspect-[16/9] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 flex flex-col items-center justify-center text-zinc-500 p-6">
              <ImageOff className="w-6 h-6 mb-2" />
              <span className="text-xs">{post.coverCaption || 'Cover visual unavailable'}</span>
            </div>
          ) : (
            <img
              src={post.coverImageUrl}
              alt={post.coverCaption || post.title || 'Article cover'}
              referrerPolicy="no-referrer"
              onError={() => setBrokenImages((prev) => ({ ...prev, cover: true }))}
              className="w-full aspect-[16/9] object-cover rounded-xl"
            />
          )}
          {post.coverCaption && (
            <figcaption className="mt-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {post.coverCaption}
            </figcaption>
          )}
        </figure>
      )}

      <div>{post.blocks.map(renderBlock)}</div>

      {post.tags.length > 0 && (
        <footer className="mt-14 pt-6 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Filed under:</span>
          {post.tags.map((tag, i) => (
            <React.Fragment key={tag}>
              {i > 0 && <span aria-hidden="true">·</span>}
              <span>{tag}</span>
            </React.Fragment>
          ))}
        </footer>
      )}
    </article>
  );
};
