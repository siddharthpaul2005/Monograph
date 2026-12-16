import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Code2, Copy, Edit3, FolderKanban, Layers } from 'lucide-react';
import type { BlogPost, WriterProfile } from '../types/blog';
import { postToFrontmatterMarkdown, postToPortfolioJson } from '../lib/sanitizeAndMarkdown';
import { ResolvedImage } from './ResolvedImage';

interface PortfolioFeedViewProps {
  posts: BlogPost[];
  profile: WriterProfile;
  onEditPost: (postId: string) => void;
  onReadPost: (post: BlogPost) => void;
}

export const PortfolioFeedView: React.FC<PortfolioFeedViewProps> = ({
  posts,
  profile,
  onEditPost,
  onReadPost,
}) => {
  const [groupMode, setGroupMode] = useState<'chronological' | 'topics'>('chronological');
  const [showSchemaDrawer, setShowSchemaDrawer] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const publishedPosts = useMemo(
    () =>
      posts
        .filter((p) => p.status === 'published')
        .sort((a, b) => (b.publishedAtMs || b.updatedAtMs) - (a.publishedAtMs || a.updatedAtMs)),
    [posts]
  );

  const groupedByTopic = useMemo(() => {
    const map = new Map<string, BlogPost[]>();
    for (const p of publishedPosts) {
      const key = p.topic || 'General';
      const arr = map.get(key) || [];
      arr.push(p);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [publishedPosts]);

  const fullPortfolioBundle = useMemo(() => {
    const items = publishedPosts.map(postToPortfolioJson);
    const byTopic: Record<string, ReturnType<typeof postToPortfolioJson>[]> = {};
    for (const item of items) {
      const t = item.topic || 'General';
      if (!byTopic[t]) byTopic[t] = [];
      byTopic[t].push(item);
    }
    return {
      portfolio: profile.portfolioName || 'My Portfolio',
      generatedAt: new Date().toISOString(),
      totalPublished: items.length,
      topics: Object.keys(byTopic),
      posts: items,
      topicBundles: byTopic,
    };
  }, [publishedPosts, profile.portfolioName]);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      {/* Editorial Feed Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-2">
            Live Portfolio Feed
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance mb-2">
            {profile.portfolioName || 'Portfolio'} Dispatches
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
            Every published essay is structured with clean Markdown, frontmatter, and topic bundles so
            your portfolio website can ingest them directly when you connect it.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center p-1 rounded-lg bg-zinc-200/60 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setGroupMode('chronological')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                groupMode === 'chronological'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Chronological</span>
            </button>
            <button
              type="button"
              onClick={() => setGroupMode('topics')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                groupMode === 'topics'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span>Topic Bundles</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSchemaDrawer((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors whitespace-nowrap shrink-0"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{showSchemaDrawer ? 'Hide JSON Bundle' : 'Inspect JSON Bundle'}</span>
          </button>
        </div>
      </section>

      {/* Expandable JSON Bundle Preview */}
      {showSchemaDrawer && (
        <section className="my-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-zinc-800">
            <div className="text-xs text-zinc-400">
              <span className="font-medium text-zinc-200">Portfolio Feed Payload</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="font-code tabular-nums">
                {publishedPosts.length} published {publishedPosts.length === 1 ? 'post' : 'posts'} ·{' '}
                {groupedByTopic.length} {groupedByTopic.length === 1 ? 'topic' : 'topics'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => copyText('full-bundle', JSON.stringify(fullPortfolioBundle, null, 2))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-100 transition-colors"
            >
              {copiedId === 'full-bundle' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied JSON Bundle</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Full Feed JSON</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-5 max-h-80 overflow-auto text-xs leading-relaxed font-code text-zinc-300">
            <code>{JSON.stringify(fullPortfolioBundle, null, 2)}</code>
          </pre>
        </section>
      )}

      {/* Feed Content */}
      {publishedPosts.length === 0 ? (
        <div className="my-16 text-center max-w-md mx-auto">
          <h2 className="font-editorial text-2xl font-semibold text-zinc-900 dark:text-zinc-50 mb-2">
            No published essays yet
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Open any draft in your Stories desk and hit Publish to add it to your live portfolio feed.
          </p>
        </div>
      ) : groupMode === 'chronological' ? (
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {publishedPosts.map((post) => {
            const dateLabel = new Date(post.publishedAtMs || post.updatedAtMs).toLocaleDateString(
              'en-US',
              { month: 'short', day: 'numeric', year: 'numeric' }
            );
            return (
              <article
                key={post.id}
                className="flex flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
              >
                {post.coverImageUrl && (
                  <button
                    type="button"
                    onClick={() => onReadPost(post)}
                    className="block w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800"
                  >
                    <ResolvedImage
                      src={post.coverImageUrl}
                      alt={post.title}
                      className="w-full aspect-[16/9] object-cover hover:scale-[1.02] transition-transform duration-200"
                    />
                  </button>
                )}
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-2.5">
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">
                        {post.topic}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{dateLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{post.readingTimeMinutes} min read</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onReadPost(post)}
                      className="text-left block w-full"
                    >
                      <h3 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-50 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors mb-2 text-balance">
                        {post.title}
                      </h3>
                    </button>

                    <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-3 mb-4">
                      {post.excerpt || post.subtitle}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onReadPost(post)}
                        className="inline-flex items-center gap-1 font-medium text-zinc-900 dark:text-zinc-100 hover:text-emerald-700 dark:hover:text-emerald-400"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Read</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditPost(post.id)}
                        className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(post.id, postToFrontmatterMarkdown(post))}
                      className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                    >
                      {copiedId === post.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>MD Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy MD</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-10 space-y-12">
          {groupedByTopic.map(([topicName, topicPosts]) => (
            <section key={topicName}>
              <div className="flex items-baseline justify-between pb-3 mb-6 border-b border-zinc-200 dark:border-zinc-800">
                <h2 className="font-editorial text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
                  {topicName}
                </h2>
                <span className="text-xs font-code tabular-nums text-zinc-500 dark:text-zinc-400">
                  {topicPosts.length} {topicPosts.length === 1 ? 'essay' : 'essays'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {topicPosts.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-2">
                        <span className="font-code">/{post.slug}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{post.readingTimeMinutes} min read</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onReadPost(post)}
                        className="text-left block"
                      >
                        <h3 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-50 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors mb-2">
                          {post.title}
                        </h3>
                      </button>
                      <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2">
                        {post.excerpt || post.subtitle}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => onReadPost(post)}
                        className="font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        Open essay
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(post.id, postToFrontmatterMarkdown(post))}
                        className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                      >
                        {copiedId === post.id ? 'Copied Markdown' : 'Copy Markdown'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
