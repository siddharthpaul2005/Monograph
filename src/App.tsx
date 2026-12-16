import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowLeft, Edit3, X } from 'lucide-react';
import { auth, signInWithGoogle, signOutWriter } from './lib/firebase';
import {
  createPost,
  loadOrCreateWriterProfile,
  removePost,
  seedSampleEssays,
  subscribeAuthorPosts,
  togglePostFeatured,
  updateWriterProfile,
} from './lib/postsService';
import {
  AUTHOR_AVATAR_PRESET,
  type BlogPost,
  type WriterProfile,
} from './types/blog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingAuthView } from './components/LandingAuthView';
import { StoriesDashboard } from './components/StoriesDashboard';
import { MediumEditor } from './components/MediumEditor';
import { PortfolioFeedView } from './components/PortfolioFeedView';
import { ArticleReader } from './components/ArticleReader';

type StudioView = 'stories' | 'drafts' | 'published' | 'feed' | 'editor';

function StudioShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<WriterProfile | null>(null);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [view, setView] = useState<StudioView>('stories');
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [readingPost, setReadingPost] = useState<BlogPost | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('monograph-theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('monograph-theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('monograph-theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setPosts([]);
        setActivePostId(null);
        setView('stories');
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    setPostsLoading(true);

    loadOrCreateWriterProfile(user.uid, user.displayName || 'Editorial Writer')
      .then((loaded) => {
        if (active) setProfile(loaded);
      })
      .catch((err) => {
        if (active) setAsyncError(err instanceof Error ? err : new Error(String(err)));
      });

    const unsubscribe = subscribeAuthorPosts(
      user.uid,
      (list) => {
        if (!active) return;
        setPosts(list);
        setPostsLoading(false);
      },
      (err) => {
        if (!active) return;
        setPostsLoading(false);
        setAsyncError(err);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [authReady, user]);

  if (asyncError) {
    throw asyncError;
  }

  const activePost = useMemo(
    () => posts.find((p) => p.id === activePostId) || null,
    [posts, activePostId]
  );

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Unable to sign in with Google';
      if (rawMsg.includes('auth/unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setAuthError(
          `Domain "${host}" is not authorized for Firebase sign-in yet. Add "${host}" under Authentication -> Settings -> Authorized domains in Firebase Console (project: gen-lang-client-0099589230).`
        );
      } else if (rawMsg.includes('auth/popup-blocked')) {
        setAuthError('Sign-in popup was blocked by your browser. Allow popups for this site and try again.');
      } else {
        setAuthError(rawMsg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleCreateNewPost = async () => {
    if (!user) return;
    const newId = await createPost({
      authorId: user.uid,
      authorName: profile?.displayName || user.displayName || 'Editorial Writer',
      topic: profile?.defaultTopic || 'Engineering',
    });
    setActivePostId(newId);
    setView('editor');
  };

  const handleDuplicatePost = async (source: BlogPost) => {
    if (!user) return;
    const newId = await createPost({
      authorId: user.uid,
      authorName: profile?.displayName || source.authorName,
      title: source.title ? `${source.title} (Copy)` : 'Untitled Copy',
      subtitle: source.subtitle,
      topic: source.topic,
      tags: source.tags,
      coverImageUrl: source.coverImageUrl,
      coverCaption: source.coverCaption,
      blocks: source.blocks,
      status: 'draft',
      featured: false,
    });
    setActivePostId(newId);
    setView('editor');
  };

  const handleSaveProfile = async (updates: Partial<WriterProfile>) => {
    if (!user) return;
    const updated = await updateWriterProfile(user.uid, updates);
    setProfile(updated);
  };

  const handleLoadSamples = async () => {
    if (!user) return;
    await seedSampleEssays(
      user.uid,
      profile?.displayName || user.displayName || 'Editorial Writer'
    );
  };

  const effectiveProfile: WriterProfile = profile || {
    uid: user?.uid || '',
    displayName: user?.displayName || 'Editorial Writer',
    bio: '',
    portfolioName: 'My Portfolio',
    portfolioUrl: '',
    avatarUrl: AUTHOR_AVATAR_PRESET,
    defaultTopic: 'Engineering',
    updatedAtMs: Date.now(),
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#111110] text-zinc-900 dark:text-zinc-100">
      {/* Strict 3-Zone Top Bar Contract */}
      {view !== 'editor' && (
        <header className="border-b border-zinc-200 dark:border-zinc-800 bg-[#FAF9F6]/95 dark:bg-[#111110]/95 backdrop-blur-sm">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single text wordmark */}
            <button
              type="button"
              onClick={() => setView('stories')}
              className="font-editorial text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0"
            >
              Monograph
            </button>

            {/* Zone 2: 4 concise single-line nav links */}
            {user ? (
              <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-400">
                <button
                  type="button"
                  onClick={() => setView('stories')}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100 ${
                    view === 'stories'
                      ? 'text-zinc-900 dark:text-zinc-50 underline underline-offset-8 decoration-emerald-700 dark:decoration-emerald-400 decoration-2'
                      : ''
                  }`}
                >
                  Stories
                </button>
                <button
                  type="button"
                  onClick={() => setView('drafts')}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100 ${
                    view === 'drafts'
                      ? 'text-zinc-900 dark:text-zinc-50 underline underline-offset-8 decoration-emerald-700 dark:decoration-emerald-400 decoration-2'
                      : ''
                  }`}
                >
                  Drafts
                </button>
                <button
                  type="button"
                  onClick={() => setView('published')}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100 ${
                    view === 'published'
                      ? 'text-zinc-900 dark:text-zinc-50 underline underline-offset-8 decoration-emerald-700 dark:decoration-emerald-400 decoration-2'
                      : ''
                  }`}
                >
                  Published
                </button>
                <button
                  type="button"
                  onClick={() => setView('feed')}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100 ${
                    view === 'feed'
                      ? 'text-zinc-900 dark:text-zinc-50 underline underline-offset-8 decoration-emerald-700 dark:decoration-emerald-400 decoration-2'
                      : ''
                  }`}
                >
                  Portfolio Feed
                </button>
              </nav>
            ) : (
              <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-400">
                <a
                  href="#capabilities"
                  className="whitespace-nowrap shrink-0 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  Writer Tools
                </a>
                <a
                  href="#capabilities"
                  className="whitespace-nowrap shrink-0 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  Cloud Drafts
                </a>
                <a
                  href="#capabilities"
                  className="whitespace-nowrap shrink-0 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  Portfolio Feed
                </a>
              </nav>
            )}

            {/* Zone 3: 1 primary action */}
            <div className="shrink-0">
              {user ? (
                <button
                  type="button"
                  onClick={handleCreateNewPost}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-colors whitespace-nowrap shrink-0"
                >
                  New Story
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!authReady || signingIn}
                  onClick={handleSignIn}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  {signingIn ? 'Signing in...' : 'Sign in'}
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Mobile Secondary View Switcher (when signed in and not in editor) */}
      {user && view !== 'editor' && (
        <div className="md:hidden border-b border-zinc-200 dark:border-zinc-800 px-6 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium">
          {(
            [
              { id: 'stories', label: 'Stories' },
              { id: 'drafts', label: 'Drafts' },
              { id: 'published', label: 'Published' },
              { id: 'feed', label: 'Portfolio Feed' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`whitespace-nowrap shrink-0 py-1 ${
                view === item.id
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1">
        {!authReady ? (
          <div className="max-w-6xl mx-auto px-6 py-20">
            <div className="h-64 rounded-2xl bg-zinc-200/60 dark:bg-zinc-900 animate-pulse" />
          </div>
        ) : !user ? (
          <LandingAuthView
            signingIn={signingIn}
            authError={authError}
            onSignIn={handleSignIn}
          />
        ) : view === 'editor' ? (
          activePost ? (
            <MediumEditor
              post={activePost}
              profile={effectiveProfile}
              onBack={() => setView('stories')}
              onDeleted={() => {
                setActivePostId(null);
                setView('stories');
              }}
            />
          ) : (
            <div className="max-w-3xl mx-auto px-6 py-20">
              <div className="h-12 w-2/3 rounded-lg bg-zinc-200/60 dark:bg-zinc-900 animate-pulse mb-6" />
              <div className="h-48 rounded-xl bg-zinc-200/60 dark:bg-zinc-900 animate-pulse" />
            </div>
          )
        ) : view === 'feed' ? (
          <PortfolioFeedView
            posts={posts}
            profile={effectiveProfile}
            onEditPost={(postId) => {
              setActivePostId(postId);
              setView('editor');
            }}
            onReadPost={(post) => setReadingPost(post)}
          />
        ) : (
          <StoriesDashboard
            posts={posts}
            profile={effectiveProfile}
            activeTab={view === 'drafts' ? 'draft' : view === 'published' ? 'published' : 'all'}
            loading={postsLoading}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onTabChange={(tab) => {
              setView(tab === 'draft' ? 'drafts' : tab === 'published' ? 'published' : 'stories');
            }}
            onCreatePost={handleCreateNewPost}
            onOpenPost={(postId) => {
              setActivePostId(postId);
              setView('editor');
            }}
            onReadPost={(post) => setReadingPost(post)}
            onDuplicatePost={handleDuplicatePost}
            onDeletePost={removePost}
            onToggleFeatured={togglePostFeatured}
            onLoadSamples={handleLoadSamples}
            onSaveProfile={handleSaveProfile}
            onSignOut={signOutWriter}
          />
        )}
      </div>

      {/* Fullscreen Reader Overlay */}
      {readingPost && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-[#FAF9F6] dark:bg-[#111110]"
          role="dialog"
          aria-modal="true"
          aria-label="Article reader view"
        >
          <div className="sticky top-0 z-10 border-b border-zinc-200 dark:border-zinc-800 bg-[#FAF9F6]/95 dark:bg-[#111110]/95 backdrop-blur-sm">
            <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setReadingPost(null)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = readingPost.id;
                    setReadingPost(null);
                    setActivePostId(id);
                    setView('editor');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Essay</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReadingPost(null)}
                  aria-label="Close reader"
                  className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
          <ArticleReader post={readingPost} authorAvatarUrl={effectiveProfile.avatarUrl} />
        </div>
      )}

      {/* Quiet Editorial Footer */}
      {view !== 'editor' && (
        <footer className="border-t border-zinc-200 dark:border-zinc-800 py-6 px-6">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Monograph Editorial Writer Studio</span>
            <span>Markdown, frontmatter, and topic-ready portfolio feeds</span>
          </div>
        </footer>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioShell />
    </ErrorBoundary>
  );
}
