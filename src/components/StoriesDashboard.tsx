import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Copy,
  Edit3,
  LogOut,
  Moon,
  PenLine,
  Search,
  Settings,
  Star,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  AUTHOR_AVATAR_PRESET,
  DEFAULT_TOPICS,
  type BlogPost,
  type WriterProfile,
} from '../types/blog';
import { ResolvedImage } from './ResolvedImage';

interface StoriesDashboardProps {
  posts: BlogPost[];
  profile: WriterProfile;
  activeTab: 'all' | 'draft' | 'published';
  loading: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onTabChange: (tab: 'all' | 'draft' | 'published') => void;
  onCreatePost: () => Promise<void>;
  onOpenPost: (postId: string) => void;
  onReadPost: (post: BlogPost) => void;
  onDuplicatePost: (post: BlogPost) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onToggleFeatured: (postId: string, nextFeatured: boolean) => Promise<void>;
  onLoadSamples: () => Promise<void>;
  onSaveProfile: (updates: Partial<WriterProfile>) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const StoriesDashboard: React.FC<StoriesDashboardProps> = ({
  posts,
  profile,
  activeTab,
  loading,
  darkMode,
  onToggleDarkMode,
  onTabChange,
  onCreatePost,
  onOpenPost,
  onReadPost,
  onDuplicatePost,
  onDeletePost,
  onToggleFeatured,
  onLoadSamples,
  onSaveProfile,
  onSignOut,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<string>('All');
  const [seeding, setSeeding] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Profile modal form state
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [portfolioName, setPortfolioName] = useState(profile.portfolioName);
  const [portfolioUrl, setPortfolioUrl] = useState(profile.portfolioUrl);
  const [defaultTopic, setDefaultTopic] = useState(profile.defaultTopic);
  const [savingProfile, setSavingProfile] = useState(false);

  const counts = useMemo(() => {
    const draftCount = posts.filter((p) => p.status === 'draft').length;
    const publishedCount = posts.filter((p) => p.status === 'published').length;
    return { all: posts.length, draft: draftCount, published: publishedCount };
  }, [posts]);

  const topics = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const p of posts) {
      if (p.topic) set.add(p.topic);
    }
    return Array.from(set);
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (activeTab === 'draft' && p.status !== 'draft') return false;
      if (activeTab === 'published' && p.status !== 'published') return false;
      if (selectedTopic !== 'All' && p.topic !== selectedTopic) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.topic.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [posts, activeTab, selectedTopic, searchQuery]);

  const openSettings = () => {
    setDisplayName(profile.displayName);
    setBio(profile.bio);
    setPortfolioName(profile.portfolioName);
    setPortfolioUrl(profile.portfolioUrl);
    setDefaultTopic(profile.defaultTopic);
    setShowProfileModal(true);
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onSaveProfile({
        displayName,
        bio,
        portfolioName,
        portfolioUrl,
        defaultTopic,
      });
      setShowProfileModal(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLoadSamplesClick = async () => {
    setSeeding(true);
    try {
      await onLoadSamples();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      {/* Studio Workspace Header & Author Bar */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-4">
          <img
            src={profile.avatarUrl || AUTHOR_AVATAR_PRESET}
            alt={profile.displayName}
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-full object-cover bg-zinc-200 dark:bg-zinc-800 shrink-0"
          />
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
              {profile.portfolioName || 'Portfolio Blog Studio'}
              {profile.portfolioUrl ? ` · ${profile.portfolioUrl.replace(/^https?:\/\//, '')}` : ''}
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
              {profile.displayName}&rsquo;s Writing Desk
            </h1>
          </div>
        </div>

        {/* Workspace Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label="Toggle light or dark studio theme"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors whitespace-nowrap shrink-0"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkMode ? 'Light Paper' : 'Dark Ink'}</span>
          </button>

          <button
            type="button"
            onClick={openSettings}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Author Profile</span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-200/70 dark:border-zinc-800/70">
        <div className="flex flex-wrap items-center gap-4">
          {/* Segmented Status Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-200/60 dark:bg-zinc-900">
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'draft', label: `Drafts (${counts.draft})` },
                { id: 'published', label: `Published (${counts.published})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Topic Filter Buttons */}
          {topics.length > 2 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {topics.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedTopic(t)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedTopic === t
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-72">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search stories, topics, tags..."
            aria-label="Search stories"
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-9 pr-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
          />
        </div>
      </section>

      {/* Stories List */}
      <section className="pt-4">
        {loading ? (
          <div className="py-16 space-y-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 rounded-xl bg-zinc-200/60 dark:bg-zinc-900 animate-pulse"
              />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="my-12 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center max-w-2xl mx-auto">
            <h2 className="font-editorial text-2xl font-semibold text-zinc-900 dark:text-zinc-50 mb-3">
              Your editorial archive is ready
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-8">
              Start with a blank Medium-style canvas or load three curated sample essays to explore
              formatting, pull quotes, code blocks, and live portfolio export.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onCreatePost}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <PenLine className="w-4 h-4" />
                <span>Write your first story</span>
              </button>
              <button
                type="button"
                disabled={seeding}
                onClick={handleLoadSamplesClick}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{seeding ? 'Loading samples...' : 'Load sample essays'}</span>
              </button>
            </div>
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-editorial text-xl text-zinc-700 dark:text-zinc-300 mb-2">
              No matching stories
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Try clearing your search filter or switching tabs.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {filteredPosts.map((post) => {
              const dateLabel = new Date(post.publishedAtMs || post.updatedAtMs).toLocaleDateString(
                'en-US',
                { month: 'short', day: 'numeric', year: 'numeric' }
              );

              return (
                <article
                  key={post.id}
                  className="py-7 flex flex-col md:flex-row md:items-start justify-between gap-6 group"
                >
                  <div className="flex-1 min-w-0">
                    {/* Unboxed Typographic Metadata Row */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-2">
                      <span
                        className={
                          post.status === 'published'
                            ? 'font-medium text-emerald-700 dark:text-emerald-400'
                            : 'font-medium text-zinc-600 dark:text-zinc-300'
                        }
                      >
                        {post.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{post.topic || 'General'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{dateLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{post.readingTimeMinutes || 1} min read</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{post.wordCount.toLocaleString()} words</span>
                      {post.featured && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-zinc-900 dark:text-zinc-100 font-medium">
                            Featured
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenPost(post.id)}
                      className="text-left block w-full group/title"
                    >
                      <h2 className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 group-hover/title:text-emerald-700 dark:group-hover/title:text-emerald-400 transition-colors mb-1.5 text-balance">
                        {post.title || 'Untitled Draft'}
                      </h2>
                      {(post.subtitle || post.excerpt) && (
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-2 max-w-2xl">
                          {post.subtitle || post.excerpt}
                        </p>
                      )}
                    </button>

                    {post.tags.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-500">
                        {post.tags.map((tag, i) => (
                          <React.Fragment key={tag}>
                            {i > 0 && <span aria-hidden="true">·</span>}
                            <span>{tag}</span>
                          </React.Fragment>
                        ))}
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="mt-4 flex flex-wrap items-center gap-4 text-xs">
                      <button
                        type="button"
                        onClick={() => onOpenPost(post.id)}
                        className="inline-flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-100 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit in studio</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onReadPost(post)}
                        className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Read view</span>
                      </button>

                      {post.status === 'published' && (
                        <button
                          type="button"
                          onClick={() => onToggleFeatured(post.id, !post.featured)}
                          className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              post.featured ? 'fill-emerald-700 text-emerald-700 dark:fill-emerald-400 dark:text-emerald-400' : ''
                            }`}
                          />
                          <span>{post.featured ? 'Unfeature' : 'Feature'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onDuplicatePost(post)}
                        className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Duplicate</span>
                      </button>

                      {confirmDeleteId === post.id ? (
                        <span className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeletePost(post.id);
                              setConfirmDeleteId(null);
                            }}
                            className="font-medium text-red-600 dark:text-red-400 hover:underline"
                          >
                            Confirm delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(post.id)}
                          className="inline-flex items-center gap-1.5 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Editorial Thumbnail */}
                  {post.coverImageUrl && (
                    <button
                      type="button"
                      onClick={() => onOpenPost(post.id)}
                      className="w-full md:w-52 shrink-0 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900"
                    >
                      <ResolvedImage
                        src={post.coverImageUrl}
                        alt={post.title || 'Story cover'}
                        className="w-full aspect-[16/9] object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Author & Portfolio Settings Modal */}
      {showProfileModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-[#FAF9F6] dark:bg-zinc-900 p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2
                id="profile-modal-title"
                className="font-editorial text-2xl font-semibold text-zinc-900 dark:text-zinc-50"
              >
                Author & Portfolio Profile
              </h2>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                aria-label="Close profile dialog"
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Byline Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    Portfolio Name
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={portfolioName}
                    onChange={(e) => setPortfolioName(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    Default Topic
                  </label>
                  <input
                    type="text"
                    list="profile-topics"
                    maxLength={60}
                    value={defaultTopic}
                    onChange={(e) => setDefaultTopic(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-700"
                  />
                  <datalist id="profile-topics">
                    {DEFAULT_TOPICS.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Portfolio Blog URL
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://yourdomain.com/blog"
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-code text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Editorial Bio
                </label>
                <textarea
                  rows={3}
                  maxLength={320}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-700 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="px-4 py-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 text-sm font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-60"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
