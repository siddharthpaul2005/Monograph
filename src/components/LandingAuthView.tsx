import React from 'react';
import { ArrowRight } from 'lucide-react';
import { COVER_PRESETS } from '../types/blog';

interface LandingAuthViewProps {
  signingIn: boolean;
  authError: string | null;
  onSignIn: () => Promise<void>;
}

export const LandingAuthView: React.FC<LandingAuthViewProps> = ({
  signingIn,
  authError,
  onSignIn,
}) => {
  return (
    <div className="max-w-6xl mx-auto px-6 pt-12 pb-20">
      {/* Split-Screen Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between py-2">
          <div>
            <p className="text-xs font-medium tracking-wide text-emerald-700 dark:text-emerald-400 mb-5">
              Editorial Portfolio Writer Studio
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[54px] font-semibold leading-[1.08] tracking-tight text-zinc-900 dark:text-zinc-50 text-balance mb-6">
              Write once. Publish straight to your portfolio.
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-zinc-600 dark:text-zinc-400 max-w-xl mb-8">
              Skip cloning repositories and committing Markdown files by hand. Draft essays in a
              distraction-free Medium-style studio with rich formatting, code blocks, and a structured
              portfolio feed.
            </p>
          </div>

          <div className="space-y-4">
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="inline-flex items-center gap-3 px-6 py-3.5 text-sm font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-emerald-700 dark:hover:bg-emerald-400 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <span>{signingIn ? 'Opening Studio...' : 'Sign in with Google to Write'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {authError && (
              <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50/80 dark:bg-red-950/40 px-3.5 py-2.5 text-xs leading-relaxed text-red-700 dark:text-red-300 max-w-xl">
                {authError}
              </div>
            )}

            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Private cloud drafts synced per author · Zero repository setup required
            </p>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-full min-h-[320px] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800">
            <img
              src={COVER_PRESETS[1].url}
              alt="Editorial writing desk with typewriter, notebook, and coffee"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-6 sm:p-8">
              <div className="text-white">
                <p className="font-editorial italic text-lg sm:text-xl leading-snug mb-1">
                  &ldquo;Clean typography, quiet focus, and structured output ready for any portfolio.&rdquo;
                </p>
                <p className="text-xs text-zinc-300">
                  Block editor · Live reader preview · Topic-ready feed
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 3-Column Editorial Feature Strip */}
      <section
        id="capabilities"
        className="mt-16 pt-12 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-1 md:grid-cols-3 gap-10"
      >
        <div>
          <p className="text-xs font-code text-zinc-400 mb-2">01</p>
          <h2 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-50 mb-2">
            Medium-Grade Block Canvas
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Highlight text for contextual bold, italic, links, inline code, or highlights. Type{' '}
            <span className="font-code text-xs">/</span> or Markdown prefixes for headings, pull quotes,
            lists, and syntax-labeled code blocks.
          </p>
        </div>

        <div>
          <p className="text-xs font-code text-zinc-400 mb-2">02</p>
          <h2 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-50 mb-2">
            Cloud Drafts & Reader View
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Your drafts save automatically to Firestore with live word counts, reading time estimates,
            an automatic heading outline, and a magazine-grade Reader Preview.
          </p>
        </div>

        <div>
          <p className="text-xs font-code text-zinc-400 mb-2">03</p>
          <h2 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-50 mb-2">
            Portfolio-Ready Feed
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Publish stories directly to your live feed with custom slugs, excerpts, and topics—plus
            instant YAML-frontmatter Markdown and topic-grouped JSON export.
          </p>
        </div>
      </section>
    </div>
  );
};
