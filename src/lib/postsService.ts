import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  AUTHOR_AVATAR_PRESET,
  COVER_PRESETS,
  type BlogPost,
  type EditorBlock,
  type WriterProfile,
} from '../types/blog';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  blocksToMarkdown,
  clampTags,
  clampWriterProfile,
  computeWordMetrics,
  deriveExcerpt,
  sanitizeBlocksForStorage,
  slugify,
} from './sanitizeAndMarkdown';

function toMillis(ts: unknown, fallback = Date.now()): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return fallback;
}

function generateId(prefix = 'post'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function loadOrCreateWriterProfile(
  uid: string,
  fallbackDisplayName: string
): Promise<WriterProfile> {
  const path = `writers/${uid}`;
  try {
    const ref = doc(db, 'writers', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid || uid,
        displayName: data.displayName || fallbackDisplayName,
        bio: data.bio || '',
        portfolioName: data.portfolioName || 'My Portfolio',
        portfolioUrl: data.portfolioUrl || '',
        avatarUrl: data.avatarUrl || AUTHOR_AVATAR_PRESET,
        defaultTopic: data.defaultTopic || 'Engineering',
        updatedAtMs: toMillis(data.updatedAt),
      };
    }

    const initial = clampWriterProfile(
      {
        displayName: fallbackDisplayName || 'Editorial Writer',
        bio: 'Writing on software systems, interfaces, and thoughtful engineering.',
        portfolioName: 'My Portfolio',
        portfolioUrl: 'https://myportfolio.dev/blog',
        avatarUrl: AUTHOR_AVATAR_PRESET,
        defaultTopic: 'Engineering',
      },
      uid
    );

    await setDoc(ref, {
      ...initial,
      updatedAt: serverTimestamp(),
    });

    return {
      ...initial,
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateWriterProfile(
  uid: string,
  updates: Partial<WriterProfile>
): Promise<WriterProfile> {
  const path = `writers/${uid}`;
  try {
    const ref = doc(db, 'writers', uid);
    const clean = clampWriterProfile(updates, uid);
    await updateDoc(ref, {
      displayName: clean.displayName,
      bio: clean.bio,
      portfolioName: clean.portfolioName,
      portfolioUrl: clean.portfolioUrl,
      avatarUrl: clean.avatarUrl,
      defaultTopic: clean.defaultTopic,
      updatedAt: serverTimestamp(),
    });
    return {
      ...clean,
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeAuthorPosts(
  uid: string,
  onPosts: (posts: BlogPost[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'posts';
  const q = query(
    collection(db, path),
    where('authorId', '==', uid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: BlogPost[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          authorId: d.authorId || uid,
          authorName: d.authorName || 'Author',
          title: d.title || '',
          subtitle: d.subtitle || '',
          slug: d.slug || '',
          excerpt: d.excerpt || '',
          topic: d.topic || 'Engineering',
          tags: Array.isArray(d.tags) ? d.tags : [],
          coverImageUrl: d.coverImageUrl || '',
          coverCaption: d.coverCaption || '',
          blocks: Array.isArray(d.blocks) && d.blocks.length > 0
            ? d.blocks
            : [{ id: 'blk_init', type: 'paragraph', html: '' }],
          contentMarkdown: d.contentMarkdown || '',
          status: d.status === 'published' ? 'published' : 'draft',
          featured: Boolean(d.featured),
          wordCount: typeof d.wordCount === 'number' ? d.wordCount : 0,
          readingTimeMinutes: typeof d.readingTimeMinutes === 'number' ? d.readingTimeMinutes : 1,
          createdAtMs: toMillis(d.createdAt),
          updatedAtMs: toMillis(d.updatedAt),
          publishedAtMs: d.publishedAt ? toMillis(d.publishedAt) : null,
          rawPublishedAt: d.publishedAt ?? null,
        };
      });

      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onPosts(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export interface CreatePostInput {
  authorId: string;
  authorName: string;
  title?: string;
  subtitle?: string;
  topic?: string;
  tags?: string[];
  coverImageUrl?: string;
  coverCaption?: string;
  blocks?: EditorBlock[];
  status?: 'draft' | 'published';
  featured?: boolean;
  slug?: string;
  excerpt?: string;
}

export async function createPost(input: CreatePostInput): Promise<string> {
  const postId = generateId('post');
  const path = `posts/${postId}`;
  const cleanBlocks = sanitizeBlocksForStorage(
    input.blocks || [{ id: generateId('blk'), type: 'paragraph', html: '' }]
  );
  const title = (input.title || '').slice(0, 180);
  const subtitle = (input.subtitle || '').slice(0, 280);
  const slug = slugify(input.slug || title || '');
  const contentMarkdown = blocksToMarkdown(cleanBlocks);
  const { wordCount, readingTimeMinutes } = computeWordMetrics(title, subtitle, cleanBlocks);
  const excerpt = (input.excerpt || deriveExcerpt(cleanBlocks, subtitle)).slice(0, 400);
  const isPublished = input.status === 'published' && title.trim().length > 0 && slug.length > 0;

  try {
    await setDoc(doc(db, 'posts', postId), {
      authorId: input.authorId,
      authorName: (input.authorName || 'Author').slice(0, 80),
      title,
      subtitle,
      slug,
      excerpt,
      topic: (input.topic || 'Engineering').slice(0, 60),
      tags: clampTags(input.tags || []),
      coverImageUrl: (input.coverImageUrl || '').slice(0, 500),
      coverCaption: (input.coverCaption || '').slice(0, 200),
      blocks: cleanBlocks,
      contentMarkdown,
      status: isPublished ? 'published' : 'draft',
      featured: Boolean(input.featured),
      wordCount,
      readingTimeMinutes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      publishedAt: isPublished ? serverTimestamp() : null,
    });
    return postId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function savePostContent(
  postId: string,
  payload: {
    authorName: string;
    title: string;
    subtitle: string;
    slug: string;
    excerpt: string;
    topic: string;
    tags: string[];
    coverImageUrl: string;
    coverCaption: string;
    blocks: EditorBlock[];
    featured: boolean;
  }
): Promise<void> {
  const path = `posts/${postId}`;
  const cleanBlocks = sanitizeBlocksForStorage(payload.blocks);
  const title = payload.title.slice(0, 180);
  const subtitle = payload.subtitle.slice(0, 280);
  const contentMarkdown = blocksToMarkdown(cleanBlocks);
  const { wordCount, readingTimeMinutes } = computeWordMetrics(title, subtitle, cleanBlocks);
  const computedSlug = slugify(payload.slug || title);
  const computedExcerpt = (payload.excerpt || deriveExcerpt(cleanBlocks, subtitle)).slice(0, 400);

  try {
    await updateDoc(doc(db, 'posts', postId), {
      authorName: (payload.authorName || 'Author').slice(0, 80),
      title,
      subtitle,
      slug: computedSlug,
      excerpt: computedExcerpt,
      topic: (payload.topic || 'Engineering').slice(0, 60),
      tags: clampTags(payload.tags),
      coverImageUrl: payload.coverImageUrl.slice(0, 500),
      coverCaption: payload.coverCaption.slice(0, 200),
      blocks: cleanBlocks,
      contentMarkdown,
      featured: Boolean(payload.featured),
      wordCount,
      readingTimeMinutes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function publishPost(
  postId: string,
  existingPublishedAt: unknown,
  payload: {
    authorName: string;
    title: string;
    subtitle: string;
    slug: string;
    excerpt: string;
    topic: string;
    tags: string[];
    coverImageUrl: string;
    coverCaption: string;
    blocks: EditorBlock[];
    featured: boolean;
  }
): Promise<void> {
  const path = `posts/${postId}`;
  const cleanBlocks = sanitizeBlocksForStorage(payload.blocks);
  const title = (payload.title.trim() || 'Untitled Essay').slice(0, 180);
  const subtitle = payload.subtitle.slice(0, 280);
  const computedSlug = slugify(payload.slug || title) || `story-${Date.now().toString(36)}`;
  const contentMarkdown = blocksToMarkdown(cleanBlocks);
  const { wordCount, readingTimeMinutes } = computeWordMetrics(title, subtitle, cleanBlocks);
  const computedExcerpt = (payload.excerpt || deriveExcerpt(cleanBlocks, subtitle)).slice(0, 400);

  try {
    await updateDoc(doc(db, 'posts', postId), {
      authorName: (payload.authorName || 'Author').slice(0, 80),
      title,
      subtitle,
      slug: computedSlug,
      excerpt: computedExcerpt,
      topic: (payload.topic || 'Engineering').slice(0, 60),
      tags: clampTags(payload.tags),
      coverImageUrl: payload.coverImageUrl.slice(0, 500),
      coverCaption: payload.coverCaption.slice(0, 200),
      blocks: cleanBlocks,
      contentMarkdown,
      status: 'published',
      featured: Boolean(payload.featured),
      wordCount,
      readingTimeMinutes,
      updatedAt: serverTimestamp(),
      publishedAt: existingPublishedAt ?? serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function unpublishPost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      status: 'draft',
      featured: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function togglePostFeatured(postId: string, featured: boolean): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      featured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removePost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleEssays(authorId: string, authorName: string): Promise<string[]> {
  const samples: CreatePostInput[] = [
    {
      authorId,
      authorName,
      title: 'Designing Quiet Interfaces for Long-Form Thinking',
      subtitle: 'Why removing chrome and visual noise restores momentum when writing technical essays.',
      slug: 'designing-quiet-interfaces-long-form-thinking',
      topic: 'Design',
      tags: ['Typography', 'Writing Tools', 'UI Craft'],
      coverImageUrl: COVER_PRESETS[0].url,
      coverCaption: COVER_PRESETS[0].caption,
      status: 'published',
      featured: true,
      blocks: [
        {
          id: 's1_b1',
          type: 'paragraph',
          html: 'Most writing tools fail for a simple reason: they treat composition like spreadsheet administration. Every toolbar pinned to the top of the screen quietly competes with the next sentence.',
        },
        {
          id: 's1_b2',
          type: 'heading2',
          html: 'Typography as an architecture of attention',
        },
        {
          id: 's1_b3',
          type: 'paragraph',
          html: 'When line length settles around <b>68 characters</b> and headings carry clear contrast, the page stops feeling like software and starts behaving like paper. That shift changes how deliberately you edit.',
        },
        {
          id: 's1_b4',
          type: 'quote',
          html: 'Clarity on the page begins with restraint in the interface around it.',
          caption: 'Studio Note, 2026',
        },
        {
          id: 's1_b5',
          type: 'bulletList',
          items: [
            'Keep inline formatting contextual so buttons appear only when text is selected.',
            'Treat slash commands and Markdown triggers as muscle-memory shortcuts, never mandatory UI.',
            'Separate drafting from distribution metadata until the moment of publication.',
          ],
        },
      ],
    },
    {
      authorId,
      authorName,
      title: 'Decoupling Portfolio Essays from Git Commits',
      subtitle: 'How a structured content studio removes deploy friction while preserving clean Markdown and JSON feeds.',
      slug: 'decoupling-portfolio-essays-from-git-commits',
      topic: 'Systems',
      tags: ['Architecture', 'Publishing', 'Portfolio'],
      coverImageUrl: COVER_PRESETS[2].url,
      coverCaption: COVER_PRESETS[2].caption,
      status: 'published',
      featured: false,
      blocks: [
        {
          id: 's2_b1',
          type: 'paragraph',
          html: 'Every developer eventually hits the same friction: you want to jot down an insight from a debugging session, yet publishing requires pulling your portfolio repository, creating an MDX file, and waiting on a full site rebuild.',
        },
        {
          id: 's2_b2',
          type: 'heading2',
          html: 'A dual representation: structured blocks + portable Markdown',
        },
        {
          id: 's2_b3',
          type: 'paragraph',
          html: 'By storing each essay as both an ordered block tree and a compiled Markdown string with frontmatter metadata, your portfolio frontend can consume posts directly—and later group them into curated topic bundles.',
        },
        {
          id: 's2_b4',
          type: 'code',
          language: 'typescript',
          code: `export interface PortfolioArticle {\n  slug: string;\n  title: string;\n  topic: string;\n  tags: string[];\n  readingTimeMinutes: number;\n  publishedAt: string;\n  contentMarkdown: string;\n}`,
        },
        {
          id: 's2_b5',
          type: 'callout',
          html: 'Tip: Use the Portfolio Feed tab to inspect your live JSON schema or copy any article as YAML-frontmatter Markdown.',
        },
      ],
    },
    {
      authorId,
      authorName,
      title: 'Notes on Building Resilient Local-First Drafts',
      subtitle: 'Working notes on autosave cadence, optimistic feedback, and predictable state.',
      slug: 'notes-on-resilient-local-first-drafts',
      topic: 'Engineering',
      tags: ['State', 'Drafts'],
      coverImageUrl: COVER_PRESETS[1].url,
      coverCaption: COVER_PRESETS[1].caption,
      status: 'draft',
      featured: false,
      blocks: [
        {
          id: 's3_b1',
          type: 'paragraph',
          html: 'Writing is bursty. A good editor buffers keystrokes in memory and flushes clean snapshots after a short pause so every word feels instant.',
        },
        {
          id: 's3_b2',
          type: 'heading3',
          html: 'Next section to expand',
        },
        {
          id: 's3_b3',
          type: 'paragraph',
          html: 'Outline how debounced cloud saves avoid redundant writes while keeping cross-device drafts synchronized.',
        },
      ],
    },
  ];

  const createdIds: string[] = [];
  for (const sample of samples) {
    const id = await createPost(sample);
    createdIds.push(id);
  }
  return createdIds;
}
