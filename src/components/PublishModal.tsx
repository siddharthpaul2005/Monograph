import React, { useState } from 'react';
import { X, ArrowUpRight, Check } from 'lucide-react';
import { DEFAULT_TOPICS } from '../types/blog';
import { clampTags, slugify } from '../lib/sanitizeAndMarkdown';

interface PublishModalProps {
  initialTitle: string;
  initialSlug: string;
  initialTopic: string;
  initialTags: string[];
  initialExcerpt: string;
  initialFeatured: boolean;
  isAlreadyPublished: boolean;
  portfolioName: string;
  publishing: boolean;
  onClose: () => void;
  onConfirmPublish: (meta: {
    slug: string;
    topic: string;
    tags: string[];
    excerpt: string;
    featured: boolean;
  }) => Promise<void>;
}

export const PublishModal: React.FC<PublishModalProps> = ({
  initialTitle,
  initialSlug,
  initialTopic,
  initialTags,
  initialExcerpt,
  initialFeatured,
  isAlreadyPublished,
  portfolioName,
  publishing,
  onClose,
  onConfirmPublish,
}) => {
  const [slug, setSlug] = useState(initialSlug || slugify(initialTitle) || 'untitled-essay');
  const [topic, setTopic] = useState(initialTopic || 'Engineering');
  const [tagsInput, setTagsInput] = useState(initialTags.join(', '));
  const [excerpt, setExcerpt] = useState(initialExcerpt);
  const [featured, setFeatured] = useState(initialFeatured);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTags = clampTags(
      tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    );
    await onConfirmPublish({
      slug: slugify(slug || initialTitle) || `story-${Date.now().toString(36)}`,
      topic: topic.trim() || 'Engineering',
      tags: parsedTags,
      excerpt: excerpt.trim().slice(0, 400),
      featured,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-dialog-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-[#FAF9F6] dark:bg-zinc-900 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-1">
              {portfolioName || 'Portfolio Feed'}
            </p>
            <h2
              id="publish-dialog-title"
              className="font-editorial text-2xl font-semibold text-zinc-900 dark:text-zinc-50"
            >
              {isAlreadyPublished ? 'Update published essay' : 'Ready to publish to portfolio'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close publish dialog"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              URL Slug
            </label>
            <div className="flex items-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2">
              <span className="text-xs font-code text-zinc-400 mr-1 select-none">/blog/</span>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                placeholder="designing-quiet-interfaces"
                className="w-full bg-transparent text-sm font-code text-zinc-900 dark:text-zinc-100 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Primary Topic (for topic bundles)
              </label>
              <input
                type="text"
                list="monograph-topics"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                maxLength={60}
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
              />
              <datalist id="monograph-topics">
                {DEFAULT_TOPICS.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Tags (comma-separated, up to 6)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Architecture, React, Systems"
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Portfolio Card Excerpt
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="A concise summary shown on your portfolio index card and social share meta."
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 resize-none"
            />
          </div>

          <label className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Pin as featured essay
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Marks this post with <span className="font-code">featured: true</span> in your portfolio feed.
              </div>
            </div>
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="w-4 h-4 accent-emerald-700"
            />
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={publishing}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {isAlreadyPublished ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>{publishing ? 'Updating...' : 'Save & Update Live Post'}</span>
                </>
              ) : (
                <>
                  <ArrowUpRight className="w-4 h-4" />
                  <span>{publishing ? 'Publishing...' : 'Publish to Portfolio Feed'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
