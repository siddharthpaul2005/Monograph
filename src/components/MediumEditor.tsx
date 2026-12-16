import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Code2,
  Copy,
  Check,
  Eye,
  FileText,
  Heading2,
  Heading3,
  Image as ImageIcon,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  PanelRight,
  Plus,
  Quote,
  Sparkles,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import {
  CODE_LANGUAGES,
  COVER_PRESETS,
  DEFAULT_TOPICS,
  type BlockType,
  type BlogPost,
  type EditorBlock,
  type ImageLayout,
  type WriterProfile,
} from '../types/blog';
import {
  blocksToMarkdown,
  clampTags,
  computeWordMetrics,
  deriveExcerpt,
  htmlToPlainText,
  postToFrontmatterMarkdown,
  postToPortfolioJson,
  sanitizeInlineHtml,
  slugify,
} from '../lib/sanitizeAndMarkdown';
import {
  publishPost,
  removePost,
  savePostContent,
  unpublishPost,
} from '../lib/postsService';
import {
  listRecentMedia,
  type UploadedMediaAsset,
} from '../lib/mediaService';
import { EditableInlineText } from './EditableInlineText';
import { FloatingFormatBar } from './FloatingFormatBar';
import { ArticleReader } from './ArticleReader';
import { PublishModal } from './PublishModal';
import { ResolvedImage } from './ResolvedImage';
import { MediaUploadZone } from './MediaUploadZone';

interface MediumEditorProps {
  post: BlogPost;
  profile: WriterProfile;
  onBack: () => void;
  onDeleted: () => void;
}

function makeBlockId(): string {
  return `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const BLOCK_CATALOG: Array<{
  type: BlockType;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: 'heading2', label: 'Section Heading', hint: '##', icon: Heading2 },
  { type: 'heading3', label: 'Subheading', hint: '###', icon: Heading3 },
  { type: 'quote', label: 'Pull Quote', hint: '>', icon: Quote },
  { type: 'bulletList', label: 'Bulleted List', hint: '-', icon: List },
  { type: 'numberedList', label: 'Numbered List', hint: '1.', icon: ListOrdered },
  { type: 'code', label: 'Code Block', hint: '```', icon: Code2 },
  { type: 'image', label: 'Picture or GIF', hint: 'Upload', icon: ImageIcon },
  { type: 'callout', label: 'Editorial Note', hint: 'Note', icon: StickyNote },
  { type: 'divider', label: 'Section Break', hint: '---', icon: Minus },
];

export const MediumEditor: React.FC<MediumEditorProps> = ({
  post,
  profile,
  onBack,
  onDeleted,
}) => {
  const [title, setTitle] = useState(post.title);
  const [subtitle, setSubtitle] = useState(post.subtitle);
  const [slug, setSlug] = useState(post.slug);
  const [excerpt, setExcerpt] = useState(post.excerpt);
  const [topic, setTopic] = useState(post.topic || profile.defaultTopic || 'Engineering');
  const [tags, setTags] = useState<string[]>(post.tags || []);
  const [tagsDraft, setTagsDraft] = useState((post.tags || []).join(', '));
  const [coverImageUrl, setCoverImageUrl] = useState(post.coverImageUrl || '');
  const [coverCaption, setCoverCaption] = useState(post.coverCaption || '');
  const [featured, setFeatured] = useState(post.featured);
  const [blocks, setBlocks] = useState<EditorBlock[]>(
    post.blocks.length > 0 ? post.blocks : [{ id: makeBlockId(), type: 'paragraph', html: '' }]
  );

  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [focusMode, setFocusMode] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [showCoverDrawer, setShowCoverDrawer] = useState(false);
  const [customCoverUrl, setCustomCoverUrl] = useState(post.coverImageUrl || '');
  const [showPublishModal, setShowPublishModal] = useState(false);

  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedFormat, setCopiedFormat] = useState<'md' | 'json' | null>(null);

  const [openMenuBlockId, setOpenMenuBlockId] = useState<string | null>(null);
  const [focusTarget, setFocusTarget] = useState<{ key: string; token: number } | null>(null);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [recentMedia, setRecentMedia] = useState<UploadedMediaAsset[]>([]);

  const isDirtyRef = useRef(false);
  const lastPostIdRef = useRef(post.id);

  useEffect(() => {
    if (!post.authorId) return;
    let active = true;
    listRecentMedia(post.authorId)
      .then((items) => {
        if (active) setRecentMedia(items);
      })
      .catch(() => {
        // non-blocking
      });
    return () => {
      active = false;
    };
  }, [post.authorId]);

  const registerUploadedAsset = (asset: UploadedMediaAsset) => {
    setRecentMedia((prev) => [asset, ...prev.filter((p) => p.id !== asset.id)].slice(0, 16));
  };

  // Sync if switched to another post ID
  useEffect(() => {
    if (lastPostIdRef.current !== post.id) {
      lastPostIdRef.current = post.id;
      setTitle(post.title);
      setSubtitle(post.subtitle);
      setSlug(post.slug);
      setExcerpt(post.excerpt);
      setTopic(post.topic || profile.defaultTopic || 'Engineering');
      setTags(post.tags || []);
      setTagsDraft((post.tags || []).join(', '));
      setCoverImageUrl(post.coverImageUrl || '');
      setCustomCoverUrl(post.coverImageUrl || '');
      setCoverCaption(post.coverCaption || '');
      setFeatured(post.featured);
      setBlocks(post.blocks.length > 0 ? post.blocks : [{ id: makeBlockId(), type: 'paragraph', html: '' }]);
      isDirtyRef.current = false;
      setSaveState('saved');
    }
  }, [post, profile.defaultTopic]);

  const metrics = useMemo(() => computeWordMetrics(title, subtitle, blocks), [title, subtitle, blocks]);

  const outlineHeadings = useMemo(
    () =>
      blocks
        .filter((b) => (b.type === 'heading2' || b.type === 'heading3') && htmlToPlainText(b.html || '').trim())
        .map((b) => ({
          id: b.id,
          level: b.type === 'heading2' ? 2 : 3,
          text: htmlToPlainText(b.html || ''),
        })),
    [blocks]
  );

  const buildPayload = useCallback(
    () => ({
      authorName: profile.displayName || post.authorName || 'Author',
      title,
      subtitle,
      slug: slug || slugify(title),
      excerpt: excerpt || deriveExcerpt(blocks, subtitle),
      topic,
      tags,
      coverImageUrl,
      coverCaption,
      blocks,
      featured,
    }),
    [profile.displayName, post.authorName, title, subtitle, slug, excerpt, topic, tags, coverImageUrl, coverCaption, blocks, featured]
  );

  const performSave = useCallback(async () => {
    if (!isDirtyRef.current) return;
    setSaveState('saving');
    setSaveError(null);
    try {
      await savePostContent(post.id, buildPayload());
      isDirtyRef.current = false;
      setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      setSaveError(err instanceof Error ? err.message : 'Unable to save changes');
    }
  }, [post.id, buildPayload]);

  // Debounced autosave (>= 1300ms)
  useEffect(() => {
    if (!isDirtyRef.current) return;
    const timer = window.setTimeout(() => {
      void performSave();
    }, 1300);
    return () => window.clearTimeout(timer);
  }, [title, subtitle, slug, excerpt, topic, tags, coverImageUrl, coverCaption, blocks, featured, performSave]);

  // Cmd/Ctrl + S manual save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        isDirtyRef.current = true;
        void performSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [performSave]);

  const markDirty = () => {
    isDirtyRef.current = true;
    setSaveState('dirty');
  };

  const requestFocus = (key: string) => {
    setFocusTarget({ key, token: Date.now() + Math.random() });
  };

  // Inline formatting handler for FloatingFormatBar & shortcuts
  const applyInlineFormatting = useCallback(
    (command: 'bold' | 'italic' | 'strike' | 'code' | 'highlight' | 'link', url?: string) => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      const container =
        range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? (range.commonAncestorContainer as HTMLElement)
          : range.commonAncestorContainer.parentElement;
      const editableHost = container?.closest('[data-rich-editable="true"]') as HTMLElement | null;
      if (!editableHost) return;

      if (command === 'bold') {
        document.execCommand('bold');
      } else if (command === 'italic') {
        document.execCommand('italic');
      } else if (command === 'strike') {
        document.execCommand('strikeThrough');
      } else if (command === 'code' || command === 'highlight') {
        const tagName = command === 'code' ? 'code' : 'mark';
        const existingTag = container?.closest(tagName);
        if (existingTag && editableHost.contains(existingTag)) {
          const textNode = document.createTextNode(existingTag.textContent || '');
          existingTag.replaceWith(textNode);
        } else if (!range.collapsed) {
          const wrapper = document.createElement(tagName);
          wrapper.textContent = range.toString();
          range.deleteContents();
          range.insertNode(wrapper);
          const after = document.createRange();
          after.selectNodeContents(wrapper);
          sel.removeAllRanges();
          sel.addRange(after);
        }
      } else if (command === 'link' && url) {
        if (!range.collapsed) {
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
          anchor.textContent = range.toString();
          range.deleteContents();
          range.insertNode(anchor);
          const after = document.createRange();
          after.setStartAfter(anchor);
          after.collapse(true);
          sel.removeAllRanges();
          sel.addRange(after);
        }
      }

      editableHost.dispatchEvent(new Event('input', { bubbles: true }));
    },
    []
  );

  // Block mutations
  const updateBlock = (blockId: string, patch: Partial<EditorBlock>) => {
    markDirty();
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, ...patch } : b)));
  };

  const insertBlockAfter = (afterBlockId: string, type: BlockType = 'paragraph') => {
    markDirty();
    const newBlock: EditorBlock = {
      id: makeBlockId(),
      type,
      ...(type === 'code'
        ? { language: 'typescript', code: '' }
        : type === 'bulletList' || type === 'numberedList'
        ? { items: [''] }
        : type === 'image'
        ? { url: '', caption: '', layout: 'normal' as ImageLayout }
        : type === 'divider'
        ? {}
        : { html: '' }),
    };

    setBlocks((prev) => {
      const idx = prev.findIndex((b) => b.id === afterBlockId);
      if (idx === -1) return [...prev, newBlock];
      const next = [...prev];
      next.splice(idx + 1, 0, newBlock);
      return next;
    });

    if (type === 'bulletList' || type === 'numberedList') {
      requestFocus(`${newBlock.id}:0`);
    } else if (type !== 'divider' && type !== 'image' && type !== 'code') {
      requestFocus(newBlock.id);
    }
    setOpenMenuBlockId(null);
  };

  const transformBlock = (blockId: string, newType: BlockType, initialHtml = '') => {
    markDirty();
    setBlocks((prev) => {
      const idx = prev.findIndex((b) => b.id === blockId);
      if (idx === -1) return prev;
      const next = [...prev];
      if (newType === 'divider') {
        const trailingId = makeBlockId();
        next[idx] = { id: blockId, type: 'divider' };
        next.splice(idx + 1, 0, { id: trailingId, type: 'paragraph', html: '' });
        setTimeout(() => requestFocus(trailingId), 10);
      } else if (newType === 'code') {
        next[idx] = { id: blockId, type: 'code', language: 'typescript', code: '' };
      } else if (newType === 'bulletList' || newType === 'numberedList') {
        next[idx] = { id: blockId, type: newType, items: [initialHtml] };
        setTimeout(() => requestFocus(`${blockId}:0`), 10);
      } else if (newType === 'image') {
        next[idx] = { id: blockId, type: 'image', url: '', caption: '', layout: 'normal' };
      } else {
        next[idx] = { id: blockId, type: newType, html: initialHtml };
        setTimeout(() => requestFocus(blockId), 10);
      }
      return next;
    });
    setOpenMenuBlockId(null);
  };

  const deleteBlock = (blockId: string) => {
    markDirty();
    setBlocks((prev) => {
      if (prev.length <= 1) {
        const fresh = { id: makeBlockId(), type: 'paragraph' as BlockType, html: '' };
        setTimeout(() => requestFocus(fresh.id), 10);
        return [fresh];
      }
      const idx = prev.findIndex((b) => b.id === blockId);
      const next = prev.filter((b) => b.id !== blockId);
      const prevBlock = next[Math.max(0, idx - 1)];
      if (prevBlock) {
        if (prevBlock.type === 'bulletList' || prevBlock.type === 'numberedList') {
          const lastIdx = Math.max(0, (prevBlock.items?.length || 1) - 1);
          setTimeout(() => requestFocus(`${prevBlock.id}:${lastIdx}`), 10);
        } else if (prevBlock.type !== 'divider' && prevBlock.type !== 'code' && prevBlock.type !== 'image') {
          setTimeout(() => requestFocus(prevBlock.id), 10);
        }
      }
      return next;
    });
  };

  const moveBlock = (blockId: string, dir: -1 | 1) => {
    markDirty();
    setBlocks((prev) => {
      const idx = prev.findIndex((b) => b.id === blockId);
      if (idx === -1) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleConfirmPublish = async (meta: {
    slug: string;
    topic: string;
    tags: string[];
    excerpt: string;
    featured: boolean;
  }) => {
    setPublishing(true);
    try {
      setSlug(meta.slug);
      setTopic(meta.topic);
      setTags(meta.tags);
      setTagsDraft(meta.tags.join(', '));
      setExcerpt(meta.excerpt);
      setFeatured(meta.featured);

      await publishPost(post.id, post.rawPublishedAt, {
        authorName: profile.displayName || post.authorName,
        title,
        subtitle,
        slug: meta.slug,
        excerpt: meta.excerpt,
        topic: meta.topic,
        tags: meta.tags,
        coverImageUrl,
        coverCaption,
        blocks,
        featured: meta.featured,
      });
      isDirtyRef.current = false;
      setSaveState('saved');
      setShowPublishModal(false);
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    setPublishing(true);
    try {
      await unpublishPost(post.id);
      setFeatured(false);
    } finally {
      setPublishing(false);
    }
  };

  const handleDeletePost = async () => {
    await removePost(post.id);
    onDeleted();
  };

  const previewPost: BlogPost = useMemo(
    () => ({
      ...post,
      authorName: profile.displayName || post.authorName,
      title,
      subtitle,
      slug: slug || slugify(title),
      excerpt: excerpt || deriveExcerpt(blocks, subtitle),
      topic,
      tags,
      coverImageUrl,
      coverCaption,
      blocks,
      contentMarkdown: blocksToMarkdown(blocks),
      featured,
      wordCount: metrics.wordCount,
      readingTimeMinutes: metrics.readingTimeMinutes,
      updatedAtMs: Date.now(),
    }),
    [post, profile.displayName, title, subtitle, slug, excerpt, topic, tags, coverImageUrl, coverCaption, blocks, featured, metrics]
  );

  const handleCopyExport = async (kind: 'md' | 'json') => {
    const content =
      kind === 'md'
        ? postToFrontmatterMarkdown(previewPost)
        : JSON.stringify(postToPortfolioJson(previewPost), null, 2);
    try {
      await navigator.clipboard.writeText(content);
      setCopiedFormat(kind);
      setTimeout(() => setCopiedFormat(null), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const scrollToBlock = (blockId: string) => {
    const el = document.querySelector(`[data-editor-block="${blockId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <FloatingFormatBar onApplyFormat={applyInlineFormatting} />

      {/* Workspace Editor Bar */}
      <div className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-[#FAF9F6]/95 dark:bg-[#111110]/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={async () => {
                if (isDirtyRef.current) await performSave();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Stories</span>
            </button>

            <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">/</span>

            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 truncate">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {post.status === 'published' ? 'Published' : 'Draft'}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  isDirtyRef.current = true;
                  void performSave();
                }}
                className="hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors whitespace-nowrap shrink-0"
                title="Click to save immediately (Ctrl/Cmd + S)"
              >
                {saveState === 'saving'
                  ? 'Saving...'
                  : saveState === 'dirty'
                  ? 'Unsaved edits'
                  : saveState === 'error'
                  ? 'Save failed — retry'
                  : 'Saved'}
              </button>
              <span className="hidden md:inline" aria-hidden="true">·</span>
              <span className="hidden md:inline tabular-nums whitespace-nowrap">
                {metrics.wordCount.toLocaleString()} words · {metrics.readingTimeMinutes} min read
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-0.5 rounded-lg bg-zinc-200/70 dark:bg-zinc-800/80">
              <button
                type="button"
                onClick={() => setMode('write')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'write'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Write</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'preview'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFocusMode((v) => !v)}
              title={focusMode ? 'Exit focus mode' : 'Distraction-free focus'}
              aria-label="Toggle focus mode"
              className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors"
            >
              {focusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowInspector((v) => !v)}
              title="Outline & story settings"
              aria-label="Toggle outline and story settings"
              className={`inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors ${
                showInspector
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800'
              }`}
            >
              <PanelRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowPublishModal(true)}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-colors whitespace-nowrap shrink-0"
            >
              {post.status === 'published' ? 'Update Live' : 'Publish'}
            </button>
          </div>
        </div>
      </div>

      {saveError && (
        <div className="bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 px-4 py-2 text-xs text-red-700 dark:text-red-300 text-center">
          {saveError}
        </div>
      )}

      {/* Main Studio Body */}
      <div className="flex-1 flex relative">
        <main className="flex-1 min-w-0">
          {mode === 'preview' ? (
            <ArticleReader post={previewPost} authorAvatarUrl={profile.avatarUrl} />
          ) : (
            <div className={`mx-auto px-5 sm:px-8 pt-10 pb-36 transition-all ${focusMode ? 'max-w-[740px]' : 'max-w-[760px]'}`}>
              {/* Cover Image Controls */}
              {!coverImageUrl && !showCoverDrawer ? (
                <div className="mb-6 flex items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
                  <button
                    type="button"
                    onClick={() => setShowCoverDrawer(true)}
                    className="inline-flex items-center gap-1.5 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Add cover picture / GIF</span>
                  </button>
                  <span aria-hidden="true">·</span>
                  <span>{topic}</span>
                </div>
              ) : null}

              {showCoverDrawer && (
                <div className="mb-8 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Upload a picture / GIF, pick a preset, or paste a URL
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCoverDrawer(false)}
                      aria-label="Close cover selector"
                      className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <MediaUploadZone
                    ownerId={post.authorId}
                    compact
                    onUploaded={(asset) => {
                      registerUploadedAsset(asset);
                      markDirty();
                      setCoverImageUrl(asset.mediaRef);
                      setCustomCoverUrl('');
                      setShowCoverDrawer(false);
                    }}
                  />

                  {recentMedia.length > 0 && (
                    <div>
                      <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-2">
                        Your Uploaded Pictures & GIFs
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                        {recentMedia.slice(0, 6).map((asset) => (
                          <button
                            key={asset.id}
                            type="button"
                            onClick={() => {
                              markDirty();
                              setCoverImageUrl(asset.mediaRef);
                              setCustomCoverUrl('');
                              setShowCoverDrawer(false);
                            }}
                            className={`group text-left rounded-lg overflow-hidden border transition-colors ${
                              coverImageUrl === asset.mediaRef
                                ? 'border-emerald-700 dark:border-emerald-500'
                                : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                            }`}
                          >
                            <img
                              src={asset.dataUrl}
                              alt={asset.fileName}
                              className="w-full aspect-[16/10] object-cover"
                            />
                            <div className="px-1.5 py-1 text-[10px] text-zinc-600 dark:text-zinc-400 truncate">
                              {asset.fileName}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-2">
                      Editorial Studio Presets
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {COVER_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            markDirty();
                            setCoverImageUrl(preset.url);
                            setCustomCoverUrl(preset.url);
                            setCoverCaption(preset.caption);
                            setShowCoverDrawer(false);
                          }}
                          className={`group text-left rounded-lg overflow-hidden border transition-colors ${
                            coverImageUrl === preset.url
                              ? 'border-emerald-700 dark:border-emerald-500'
                              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                          }`}
                        >
                          <img
                            src={preset.url}
                            alt={preset.label}
                            referrerPolicy="no-referrer"
                            className="w-full aspect-[16/9] object-cover"
                          />
                          <div className="px-2 py-1.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 truncate">
                            {preset.label}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={customCoverUrl}
                      onChange={(e) => setCustomCoverUrl(e.target.value)}
                      placeholder="https://... (custom cover image or GIF URL)"
                      className="flex-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-[#FAF9F6] dark:bg-zinc-950 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-700"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        markDirty();
                        setCoverImageUrl(customCoverUrl.trim().slice(0, 500));
                        setShowCoverDrawer(false);
                      }}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 whitespace-nowrap shrink-0"
                    >
                      Apply URL
                    </button>
                  </div>
                </div>
              )}

              {coverImageUrl && (
                <figure className="mb-10 group relative">
                  <div className="relative rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800">
                    <ResolvedImage
                      src={coverImageUrl}
                      alt={coverCaption || title || 'Cover'}
                      className="w-full aspect-[16/9] object-cover max-h-[420px]"
                    />
                    <div className="absolute top-3 right-3 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => setShowCoverDrawer(true)}
                        className="px-2.5 py-1 text-xs font-medium rounded-md bg-zinc-950/80 text-white hover:bg-zinc-950"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          markDirty();
                          setCoverImageUrl('');
                          setCoverCaption('');
                        }}
                        className="px-2.5 py-1 text-xs font-medium rounded-md bg-zinc-950/80 text-white hover:bg-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={coverCaption}
                    onChange={(e) => {
                      markDirty();
                      setCoverCaption(e.target.value.slice(0, 200));
                    }}
                    placeholder="Add cover image caption or photo credit (optional)"
                    className="mt-2.5 w-full text-center bg-transparent text-xs text-zinc-500 dark:text-zinc-400 placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none"
                  />
                </figure>
              )}

              {/* Title & Subtitle */}
              <div className="mb-10">
                <textarea
                  rows={1}
                  value={title}
                  maxLength={180}
                  onChange={(e) => {
                    markDirty();
                    setTitle(e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = `${e.target.scrollHeight}px`;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const first = blocks[0];
                      if (first) requestFocus(first.id);
                    }
                  }}
                  placeholder="Title"
                  aria-label="Story title"
                  className="w-full resize-none overflow-hidden bg-transparent font-editorial text-3xl sm:text-[42px] font-semibold leading-[1.16] tracking-tight text-zinc-900 dark:text-zinc-50 placeholder-zinc-300 dark:placeholder-zinc-700 focus:outline-none mb-3"
                />

                <textarea
                  rows={1}
                  value={subtitle}
                  maxLength={280}
                  onChange={(e) => {
                    markDirty();
                    setSubtitle(e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = `${e.target.scrollHeight}px`;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const first = blocks[0];
                      if (first) requestFocus(first.id);
                    }
                  }}
                  placeholder="Add a subtitle or deck..."
                  aria-label="Story subtitle"
                  className="w-full resize-none overflow-hidden bg-transparent text-lg sm:text-xl leading-relaxed text-zinc-600 dark:text-zinc-400 placeholder-zinc-300 dark:placeholder-zinc-700 focus:outline-none"
                />
              </div>

              {/* Medium-style Block Canvas */}
              <div className="space-y-4">
                {blocks.map((block, index) => {
                  const isEmptyPara =
                    block.type === 'paragraph' && htmlToPlainText(block.html || '').trim() === '';
                  const isMenuOpen = openMenuBlockId === block.id;
                  const focusTok = focusTarget?.key === block.id ? focusTarget.token : undefined;

                  return (
                    <div
                      key={block.id}
                      data-editor-block={block.id}
                      className="group relative pl-9 pr-10"
                    >
                      {/* Left Medium '+' Gutter Trigger */}
                      <div className="absolute left-0 top-1 flex items-center">
                        <button
                          type="button"
                          onClick={() => setOpenMenuBlockId(isMenuOpen ? null : block.id)}
                          aria-label="Insert or convert block"
                          title="Insert block (or type / on an empty line)"
                          className={`w-7 h-7 rounded-full border flex items-center justify-center transition-all ${
                            isMenuOpen
                              ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100 rotate-45'
                              : isEmptyPara || activeBlockId === block.id
                              ? 'border-zinc-300 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 hover:border-zinc-900 dark:hover:border-zinc-200 hover:text-zinc-900 dark:hover:text-zinc-100'
                              : 'border-transparent text-transparent group-hover:border-zinc-300 dark:group-hover:border-zinc-700 group-hover:text-zinc-400'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Right Subtle Block Reorder & Delete Controls */}
                      <div className="absolute right-0 top-1 flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        {index > 0 && (
                          <button
                            type="button"
                            onClick={() => moveBlock(block.id, -1)}
                            aria-label="Move block up"
                            className="p-1 rounded text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                        )}
                        {index < blocks.length - 1 && (
                          <button
                            type="button"
                            onClick={() => moveBlock(block.id, 1)}
                            aria-label="Move block down"
                            className="p-1 rounded text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteBlock(block.id)}
                          aria-label="Delete block"
                          className="p-1 rounded text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Slash / '+' Block Menu */}
                      {isMenuOpen && (
                        <div className="mb-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2.5 shadow-lg">
                          <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b border-zinc-100 dark:border-zinc-800">
                            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                              {isEmptyPara ? 'Turn this line into' : 'Insert below'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setOpenMenuBlockId(null)}
                              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
                            {BLOCK_CATALOG.map((item) => {
                              const Icon = item.icon;
                              return (
                                <button
                                  key={item.type}
                                  type="button"
                                  onClick={() => {
                                    if (isEmptyPara) {
                                      transformBlock(block.id, item.type, '');
                                    } else {
                                      insertBlockAfter(block.id, item.type);
                                    }
                                  }}
                                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                >
                                  <span className="flex items-center gap-2 truncate">
                                    <Icon className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                    <span className="truncate">{item.label}</span>
                                  </span>
                                  <span className="font-code text-[10px] text-zinc-400 shrink-0">
                                    {item.hint}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Block Renderers */}
                      {block.type === 'paragraph' && (
                        <EditableInlineText
                          blockId={block.id}
                          html={block.html || ''}
                          autoFocusToken={focusTok}
                          allowMarkdownShortcuts
                          placeholder={
                            index === 0
                              ? 'Tell your story... (type / for blocks, or select text to format)'
                              : 'Continue writing, or type / for blocks...'
                          }
                          className="font-editorial text-[19px] leading-[1.78] text-zinc-800 dark:text-zinc-200 min-h-[34px]"
                          onFocusBlock={() => setActiveBlockId(block.id)}
                          onChange={(html) => updateBlock(block.id, { html })}
                          onEnter={() => insertBlockAfter(block.id, 'paragraph')}
                          onBackspaceEmpty={() => deleteBlock(block.id)}
                          onSlashTrigger={() => setOpenMenuBlockId(block.id)}
                          onTransformBlock={(t, stripped) => transformBlock(block.id, t, stripped)}
                          onRequestShortcut={(cmd) => applyInlineFormatting(cmd)}
                          onArrowUpEdge={() => {
                            if (index > 0) requestFocus(blocks[index - 1].id);
                          }}
                          onArrowDownEdge={() => {
                            if (index < blocks.length - 1) requestFocus(blocks[index + 1].id);
                          }}
                        />
                      )}

                      {block.type === 'heading2' && (
                        <EditableInlineText
                          blockId={block.id}
                          html={block.html || ''}
                          autoFocusToken={focusTok}
                          placeholder="Section Heading"
                          className="font-editorial text-2xl sm:text-[28px] font-semibold leading-[1.25] tracking-tight text-zinc-900 dark:text-zinc-50 pt-4 pb-1"
                          onFocusBlock={() => setActiveBlockId(block.id)}
                          onChange={(html) => updateBlock(block.id, { html })}
                          onEnter={() => insertBlockAfter(block.id, 'paragraph')}
                          onBackspaceEmpty={() => transformBlock(block.id, 'paragraph', '')}
                          onRequestShortcut={(cmd) => applyInlineFormatting(cmd)}
                        />
                      )}

                      {block.type === 'heading3' && (
                        <EditableInlineText
                          blockId={block.id}
                          html={block.html || ''}
                          autoFocusToken={focusTok}
                          placeholder="Subheading"
                          className="font-ui text-xl font-semibold leading-[1.35] tracking-tight text-zinc-900 dark:text-zinc-100 pt-2 pb-0.5"
                          onFocusBlock={() => setActiveBlockId(block.id)}
                          onChange={(html) => updateBlock(block.id, { html })}
                          onEnter={() => insertBlockAfter(block.id, 'paragraph')}
                          onBackspaceEmpty={() => transformBlock(block.id, 'paragraph', '')}
                          onRequestShortcut={(cmd) => applyInlineFormatting(cmd)}
                        />
                      )}

                      {block.type === 'quote' && (
                        <div className="my-4 py-4 border-y border-zinc-200 dark:border-zinc-800 px-3">
                          <EditableInlineText
                            blockId={block.id}
                            html={block.html || ''}
                            autoFocusToken={focusTok}
                            placeholder="Write an editorial pull quote..."
                            className="font-editorial italic text-xl sm:text-2xl leading-[1.55] text-zinc-800 dark:text-zinc-100 text-center"
                            onFocusBlock={() => setActiveBlockId(block.id)}
                            onChange={(html) => updateBlock(block.id, { html })}
                            onEnter={() => insertBlockAfter(block.id, 'paragraph')}
                            onBackspaceEmpty={() => transformBlock(block.id, 'paragraph', '')}
                            onRequestShortcut={(cmd) => applyInlineFormatting(cmd)}
                          />
                          <input
                            type="text"
                            value={block.caption || ''}
                            maxLength={120}
                            onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                            placeholder="Attribution (optional)"
                            className="mt-2 w-full text-center bg-transparent text-xs text-zinc-500 dark:text-zinc-400 placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none"
                          />
                        </div>
                      )}

                      {block.type === 'callout' && (
                        <div className="my-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/70 px-5 py-4">
                          <EditableInlineText
                            blockId={block.id}
                            html={block.html || ''}
                            autoFocusToken={focusTok}
                            placeholder="Editorial note or reader takeaway..."
                            className="text-[15px] leading-[1.7] text-zinc-700 dark:text-zinc-300"
                            onFocusBlock={() => setActiveBlockId(block.id)}
                            onChange={(html) => updateBlock(block.id, { html })}
                            onEnter={() => insertBlockAfter(block.id, 'paragraph')}
                            onBackspaceEmpty={() => transformBlock(block.id, 'paragraph', '')}
                            onRequestShortcut={(cmd) => applyInlineFormatting(cmd)}
                          />
                        </div>
                      )}

                      {(block.type === 'bulletList' || block.type === 'numberedList') && (
                        <div className="my-2 space-y-2">
                          {(block.items || ['']).map((itemHtml, itemIdx) => {
                            const itemKey = `${block.id}:${itemIdx}`;
                            const itemTok = focusTarget?.key === itemKey ? focusTarget.token : undefined;
                            return (
                              <div key={itemKey} className="flex items-start gap-3">
                                <span className="mt-[6px] w-4 text-right text-sm text-zinc-400 dark:text-zinc-500 font-code select-none shrink-0">
                                  {block.type === 'bulletList' ? '•' : `${itemIdx + 1}.`}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <EditableInlineText
                                    blockId={itemKey}
                                    html={itemHtml}
                                    autoFocusToken={itemTok}
                                    placeholder="List item"
                                    className="font-editorial text-[18px] leading-[1.7] text-zinc-800 dark:text-zinc-200"
                                    onFocusBlock={() => setActiveBlockId(block.id)}
                                    onChange={(cleaned) => {
                                      const nextItems = [...(block.items || [''])];
                                      nextItems[itemIdx] = cleaned;
                                      updateBlock(block.id, { items: nextItems });
                                    }}
                                    onEnter={() => {
                                      const currentItems = block.items || [''];
                                      const plain = htmlToPlainText(currentItems[itemIdx] || '').trim();
                                      if (!plain && itemIdx === currentItems.length - 1) {
                                        const trimmed = currentItems.slice(0, -1);
                                        if (trimmed.length === 0) {
                                          transformBlock(block.id, 'paragraph', '');
                                        } else {
                                          updateBlock(block.id, { items: trimmed });
                                          insertBlockAfter(block.id, 'paragraph');
                                        }
                                      } else {
                                        const nextItems = [...currentItems];
                                        nextItems.splice(itemIdx + 1, 0, '');
                                        updateBlock(block.id, { items: nextItems });
                                        requestFocus(`${block.id}:${itemIdx + 1}`);
                                      }
                                    }}
                                    onBackspaceEmpty={() => {
                                      const currentItems = block.items || [''];
                                      if (currentItems.length <= 1) {
                                        transformBlock(block.id, 'paragraph', '');
                                      } else {
                                        const nextItems = currentItems.filter((_, i) => i !== itemIdx);
                                        updateBlock(block.id, { items: nextItems });
                                        const targetIdx = Math.max(0, itemIdx - 1);
                                        requestFocus(`${block.id}:${targetIdx}`);
                                      }
                                    }}
                                    onRequestShortcut={(cmd) => applyInlineFormatting(cmd)}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {block.type === 'code' && (
                        <div className="my-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 overflow-hidden">
                          <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800">
                            <select
                              value={block.language || 'typescript'}
                              onChange={(e) => updateBlock(block.id, { language: e.target.value })}
                              aria-label="Code language"
                              className="bg-transparent text-xs font-code text-zinc-300 focus:outline-none cursor-pointer"
                            >
                              {CODE_LANGUAGES.map((lang) => (
                                <option key={lang} value={lang} className="bg-zinc-900">
                                  {lang}
                                </option>
                              ))}
                            </select>
                            <span className="text-[11px] text-zinc-500">Code snippet</span>
                          </div>
                          <textarea
                            rows={Math.max(3, (block.code || '').split('\n').length)}
                            value={block.code || ''}
                            onChange={(e) => updateBlock(block.id, { code: e.target.value })}
                            placeholder="// Paste or write code..."
                            spellCheck={false}
                            className="w-full p-4 bg-transparent font-code text-[13.5px] leading-relaxed text-zinc-100 placeholder-zinc-600 focus:outline-none resize-y"
                          />
                        </div>
                      )}

                      {block.type === 'image' && (
                        <div className="my-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
                          {block.url ? (
                            <div>
                              <ResolvedImage
                                src={block.url}
                                alt={block.caption || 'Inserted figure'}
                                className="w-full rounded-lg object-cover max-h-[460px] mb-3"
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <input
                                  type="text"
                                  value={block.caption || ''}
                                  maxLength={240}
                                  onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                                  placeholder="Write a figure caption..."
                                  className="flex-1 min-w-[200px] bg-transparent text-xs text-zinc-600 dark:text-zinc-300 placeholder-zinc-400 focus:outline-none"
                                />
                                <div className="flex items-center gap-1">
                                  {(['normal', 'wide', 'full'] as ImageLayout[]).map((layoutOpt) => (
                                    <button
                                      key={layoutOpt}
                                      type="button"
                                      onClick={() => updateBlock(block.id, { layout: layoutOpt })}
                                      className={`px-2 py-1 text-[11px] rounded capitalize ${
                                        (block.layout || 'normal') === layoutOpt
                                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                                          : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                      }`}
                                    >
                                      {layoutOpt}
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => updateBlock(block.id, { url: '' })}
                                    className="px-2 py-1 text-[11px] text-zinc-500 hover:text-red-600"
                                  >
                                    Replace
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-4">
                              <MediaUploadZone
                                ownerId={post.authorId}
                                onUploaded={(asset) => {
                                  registerUploadedAsset(asset);
                                  updateBlock(block.id, {
                                    url: asset.mediaRef,
                                    caption: block.caption || '',
                                  });
                                }}
                              />

                              {recentMedia.length > 0 && (
                                <div>
                                  <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-2">
                                    Recent Pictures & GIFs
                                  </div>
                                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                                    {recentMedia.slice(0, 6).map((asset) => (
                                      <button
                                        key={asset.id}
                                        type="button"
                                        onClick={() =>
                                          updateBlock(block.id, { url: asset.mediaRef })
                                        }
                                        className="rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 hover:border-emerald-700 text-left"
                                      >
                                        <img
                                          src={asset.dataUrl}
                                          alt={asset.fileName}
                                          className="w-full aspect-[16/10] object-cover"
                                        />
                                        <div className="px-1.5 py-1 text-[10px] text-zinc-600 dark:text-zinc-400 truncate">
                                          {asset.fileName}
                                        </div>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}

                              <div className="flex items-center gap-2">
                                <input
                                  type="url"
                                  value={block.url || ''}
                                  onChange={(e) => updateBlock(block.id, { url: e.target.value })}
                                  placeholder="Or paste an image / GIF URL (https://...)"
                                  className="flex-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-[#FAF9F6] dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none"
                                />
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {COVER_PRESETS.map((p) => (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() =>
                                      updateBlock(block.id, { url: p.url, caption: p.caption })
                                    }
                                    className="rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 hover:border-emerald-700 text-left"
                                  >
                                    <img
                                      src={p.url}
                                      alt={p.label}
                                      referrerPolicy="no-referrer"
                                      className="w-full aspect-[16/9] object-cover"
                                    />
                                    <div className="px-2 py-1 text-[10px] text-zinc-600 dark:text-zinc-400 truncate">
                                      {p.label}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {block.type === 'divider' && (
                        <div className="py-6 flex items-center justify-center gap-4 text-zinc-400 dark:text-zinc-600 select-none">
                          <span>*</span>
                          <span>*</span>
                          <span>*</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Bottom Quick Add Paragraph */}
              <div className="mt-8 pl-9 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => insertBlockAfter(blocks[blocks.length - 1]?.id || '', 'paragraph')}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add paragraph</span>
                </button>
                <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => insertBlockAfter(blocks[blocks.length - 1]?.id || '', 'code')}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Add code block</span>
                </button>
                <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => insertBlockAfter(blocks[blocks.length - 1]?.id || '', 'quote')}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  <Quote className="w-3.5 h-3.5" />
                  <span>Add pull quote</span>
                </button>
                <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => insertBlockAfter(blocks[blocks.length - 1]?.id || '', 'image')}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Add picture / GIF</span>
                </button>
              </div>
            </div>
          )}
        </main>

        {/* Collapsible Outline & Metadata Drawer */}
        {showInspector && (
          <aside className="w-80 shrink-0 border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xs font-semibold tracking-wide text-zinc-900 dark:text-zinc-100">
                Story Outline & Metadata
              </h2>
              <button
                type="button"
                onClick={() => setShowInspector(false)}
                aria-label="Close inspector"
                className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Metrics */}
            <div className="grid grid-cols-2 gap-3 pb-6 mb-6 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">Words</div>
                <div className="text-lg font-semibold font-code tabular-nums text-zinc-900 dark:text-zinc-100">
                  {metrics.wordCount.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">Read time</div>
                <div className="text-lg font-semibold font-code tabular-nums text-zinc-900 dark:text-zinc-100">
                  {metrics.readingTimeMinutes} min
                </div>
              </div>
            </div>

            {/* Document Outline */}
            <div className="pb-6 mb-6 border-b border-zinc-200 dark:border-zinc-800">
              <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-3">
                Table of Contents
              </div>
              {outlineHeadings.length === 0 ? (
                <p className="text-xs text-zinc-400 dark:text-zinc-500 leading-relaxed">
                  Add Section Headings (##) to generate an automatic story outline.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {outlineHeadings.map((h) => (
                    <li key={h.id}>
                      <button
                        type="button"
                        onClick={() => scrollToBlock(h.id)}
                        className={`w-full text-left text-xs truncate py-1 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors ${
                          h.level === 3
                            ? 'pl-3 text-zinc-500 dark:text-zinc-400'
                            : 'font-medium text-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        {h.text}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Portfolio Metadata */}
            <div className="space-y-4 pb-6 mb-6 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Topic
                </label>
                <input
                  type="text"
                  list="inspector-topics"
                  value={topic}
                  maxLength={60}
                  onChange={(e) => {
                    markDirty();
                    setTopic(e.target.value);
                  }}
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-[#FAF9F6] dark:bg-zinc-950 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none"
                />
                <datalist id="inspector-topics">
                  {DEFAULT_TOPICS.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Slug
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    markDirty();
                    setSlug(slugify(e.target.value));
                  }}
                  placeholder={slugify(title) || 'story-slug'}
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-[#FAF9F6] dark:bg-zinc-950 px-3 py-1.5 text-xs font-code text-zinc-900 dark:text-zinc-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsDraft}
                  onChange={(e) => {
                    markDirty();
                    setTagsDraft(e.target.value);
                    setTags(
                      clampTags(
                        e.target.value
                          .split(',')
                          .map((t) => t.trim())
                          .filter(Boolean)
                      )
                    );
                  }}
                  placeholder="Design, Systems"
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-[#FAF9F6] dark:bg-zinc-950 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Excerpt
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={excerpt}
                  onChange={(e) => {
                    markDirty();
                    setExcerpt(e.target.value);
                  }}
                  placeholder="Auto-derived from first paragraph if left blank."
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-[#FAF9F6] dark:bg-zinc-950 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none resize-none"
                />
              </div>
            </div>

            {/* Portable Export & Lifecycle */}
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
                Export & Actions
              </div>

              <button
                type="button"
                onClick={() => handleCopyExport('md')}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <span>Copy Markdown + Frontmatter</span>
                {copiedFormat === 'md' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-zinc-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleCopyExport('json')}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <span>Copy Portfolio JSON</span>
                {copiedFormat === 'json' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-zinc-400" />
                )}
              </button>

              {post.status === 'published' && (
                <button
                  type="button"
                  disabled={publishing}
                  onClick={handleUnpublish}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors text-left"
                >
                  Revert to Draft
                </button>
              )}

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors text-left"
                >
                  Delete Story
                </button>
              ) : (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 space-y-2">
                  <p className="text-xs text-red-700 dark:text-red-300">
                    Permanently delete this story?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDeletePost}
                      className="px-2.5 py-1 text-xs font-medium rounded bg-red-600 text-white hover:bg-red-700"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {showPublishModal && (
        <PublishModal
          initialTitle={title}
          initialSlug={slug}
          initialTopic={topic}
          initialTags={tags}
          initialExcerpt={excerpt || deriveExcerpt(blocks, subtitle)}
          initialFeatured={featured}
          isAlreadyPublished={post.status === 'published'}
          portfolioName={profile.portfolioName}
          publishing={publishing}
          onClose={() => setShowPublishModal(false)}
          onConfirmPublish={handleConfirmPublish}
        />
      )}
    </div>
  );
};
