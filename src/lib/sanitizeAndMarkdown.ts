import type { BlogPost, EditorBlock, WriterProfile } from '../types/blog';

const ALLOWED_INLINE_TAGS = new Set(['b', 'strong', 'i', 'em', 's', 'del', 'code', 'mark', 'a', 'br']);

export function sanitizeInlineHtml(dirtyHtml: string): string {
  if (!dirtyHtml) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return dirtyHtml.replace(/<[^>]*>/g, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${dirtyHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeHtml(node.textContent ?? '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inner = Array.from(el.childNodes).map(walk).join('');

    if (!ALLOWED_INLINE_TAGS.has(tag)) {
      if (tag === 'div' || tag === 'p') {
        return inner;
      }
      return inner;
    }

    if (tag === 'br') {
      return '<br />';
    }

    if (tag === 'a') {
      const rawHref = (el.getAttribute('href') || '').trim();
      const safeHref = isSafeUrl(rawHref) ? escapeAttribute(rawHref) : '#';
      return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
    }

    const normalizedTag = tag === 'strong' ? 'b' : tag === 'em' ? 'i' : tag === 'del' ? 's' : tag;
    return `<${normalizedTag}>${inner}</${normalizedTag}>`;
  };

  return Array.from(root.childNodes).map(walk).join('');
}

export function isSafeUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url, 'https://example.com');
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function htmlToPlainText(html: string): string {
  if (!html) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function inlineHtmlToMarkdown(html: string): string {
  if (!html) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]*>/g, '');
  }
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent ?? '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inner = Array.from(el.childNodes).map(walk).join('');
    switch (tag) {
      case 'b':
      case 'strong':
        return inner ? `**${inner}**` : '';
      case 'i':
      case 'em':
        return inner ? `*${inner}*` : '';
      case 's':
      case 'del':
        return inner ? `~~${inner}~~` : '';
      case 'code':
        return inner ? `\`${inner}\`` : '';
      case 'mark':
        return inner ? `==${inner}==` : '';
      case 'a': {
        const href = el.getAttribute('href') || '';
        return inner ? `[${inner}](${href})` : href;
      }
      case 'br':
        return '\n';
      default:
        return inner;
    }
  };

  return Array.from(root.childNodes).map(walk).join('').trim();
}

export function blocksToMarkdown(blocks: EditorBlock[]): string {
  const parts: string[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'paragraph': {
        const text = inlineHtmlToMarkdown(block.html || '');
        if (text) parts.push(text);
        break;
      }
      case 'heading2': {
        const text = inlineHtmlToMarkdown(block.html || '');
        if (text) parts.push(`## ${text}`);
        break;
      }
      case 'heading3': {
        const text = inlineHtmlToMarkdown(block.html || '');
        if (text) parts.push(`### ${text}`);
        break;
      }
      case 'quote': {
        const text = inlineHtmlToMarkdown(block.html || '');
        const attribution = (block.caption || '').trim();
        if (text) {
          const lines = text.split('\n').map((l) => `> ${l}`).join('\n');
          parts.push(attribution ? `${lines}\n>\n> — ${attribution}` : lines);
        }
        break;
      }
      case 'callout': {
        const text = inlineHtmlToMarkdown(block.html || '');
        if (text) parts.push(`> **Note:** ${text}`);
        break;
      }
      case 'code': {
        const lang = (block.language || 'typescript').trim();
        const code = block.code || '';
        parts.push(`\`\`\`${lang}\n${code}\n\`\`\``);
        break;
      }
      case 'bulletList': {
        const items = (block.items || [])
          .map((item) => inlineHtmlToMarkdown(item))
          .filter(Boolean)
          .map((item) => `- ${item}`);
        if (items.length) parts.push(items.join('\n'));
        break;
      }
      case 'numberedList': {
        const items = (block.items || [])
          .map((item) => inlineHtmlToMarkdown(item))
          .filter(Boolean)
          .map((item, idx) => `${idx + 1}. ${item}`);
        if (items.length) parts.push(items.join('\n'));
        break;
      }
      case 'image': {
        if (block.url) {
          const alt = (block.caption || 'Editorial figure').replace(/[\[\]]/g, '');
          parts.push(`![${alt}](${block.url})`);
          if (block.caption) parts.push(`*${block.caption}*`);
        }
        break;
      }
      case 'divider': {
        parts.push('---');
        break;
      }
    }
  }

  return parts.join('\n\n').slice(0, 50000);
}

export function computeWordMetrics(title: string, subtitle: string, blocks: EditorBlock[]): {
  wordCount: number;
  readingTimeMinutes: number;
} {
  const chunks: string[] = [];
  if (title.trim()) chunks.push(title.trim());
  if (subtitle.trim()) chunks.push(subtitle.trim());

  for (const b of blocks) {
    if (b.type === 'code' && b.code) {
      chunks.push(b.code);
    } else if (b.type === 'bulletList' || b.type === 'numberedList') {
      for (const item of b.items || []) {
        const t = htmlToPlainText(item);
        if (t) chunks.push(t);
      }
    } else if (b.html) {
      const t = htmlToPlainText(b.html);
      if (t) chunks.push(t);
    }
  }

  const combined = chunks.join(' ').trim();
  const wordCount = combined ? combined.split(/\s+/).filter(Boolean).length : 0;
  const readingTimeMinutes = wordCount === 0 ? 1 : Math.max(1, Math.ceil(wordCount / 225));
  return { wordCount: Math.min(wordCount, 50000), readingTimeMinutes: Math.min(readingTimeMinutes, 300) };
}

export function deriveExcerpt(blocks: EditorBlock[], fallbackSubtitle = ''): string {
  for (const b of blocks) {
    if (b.type === 'paragraph' && b.html) {
      const plain = htmlToPlainText(b.html);
      if (plain.length > 10) {
        return plain.length > 220 ? `${plain.slice(0, 217).trim()}...` : plain;
      }
    }
  }
  return fallbackSubtitle.slice(0, 220);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

export function sanitizeBlocksForStorage(blocks: EditorBlock[]): EditorBlock[] {
  const safe = blocks.slice(0, 300).map((b, index) => {
    const cleanId = (b.id || `blk_${index}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `blk_${index}`;
    const base: EditorBlock = { id: cleanId, type: b.type };

    if (b.type === 'code') {
      base.language = (b.language || 'typescript').slice(0, 32);
      base.code = (b.code || '').slice(0, 15000);
    } else if (b.type === 'bulletList' || b.type === 'numberedList') {
      base.items = (b.items && b.items.length > 0 ? b.items : [''])
        .slice(0, 100)
        .map((it) => sanitizeInlineHtml(it).slice(0, 2000));
    } else if (b.type === 'image') {
      base.url = (b.url || '').trim().slice(0, 500);
      base.caption = (b.caption || '').trim().slice(0, 240);
      base.layout = b.layout || 'normal';
    } else if (b.type === 'divider') {
      // No extra fields needed
    } else {
      base.html = sanitizeInlineHtml(b.html || '').slice(0, 12000);
      if (b.type === 'quote' && b.caption) {
        base.caption = b.caption.trim().slice(0, 120);
      }
    }
    return base;
  });

  if (safe.length === 0) {
    return [{ id: `blk_${Date.now()}`, type: 'paragraph', html: '' }];
  }
  return safe;
}

export function clampTags(tags: string[]): string[] {
  return Array.from(
    new Set(
      tags
        .map((t) => t.trim().slice(0, 32))
        .filter(Boolean)
    )
  ).slice(0, 6);
}

export function clampWriterProfile(profile: Partial<WriterProfile>, uid: string): Omit<WriterProfile, 'updatedAtMs'> {
  return {
    uid,
    displayName: (profile.displayName || 'Editorial Writer').trim().slice(0, 80) || 'Editorial Writer',
    bio: (profile.bio || '').trim().slice(0, 320),
    portfolioName: (profile.portfolioName || 'My Portfolio').trim().slice(0, 80),
    portfolioUrl: (profile.portfolioUrl || '').trim().slice(0, 240),
    avatarUrl: (profile.avatarUrl || '').trim().slice(0, 500),
    defaultTopic: (profile.defaultTopic || 'Engineering').trim().slice(0, 60) || 'Engineering',
  };
}

export function postToFrontmatterMarkdown(post: BlogPost): string {
  const publishedIso = post.publishedAtMs
    ? new Date(post.publishedAtMs).toISOString()
    : new Date(post.updatedAtMs).toISOString();
  const tagsYaml = post.tags.map((t) => `"${t.replace(/"/g, '\\"')}"`).join(', ');
  const escapeYaml = (val: string) => `"${val.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

  const frontmatter = [
    '---',
    `title: ${escapeYaml(post.title || 'Untitled')}`,
    `subtitle: ${escapeYaml(post.subtitle || '')}`,
    `slug: ${escapeYaml(post.slug || slugify(post.title || 'untitled'))}`,
    `topic: ${escapeYaml(post.topic || 'Essays')}`,
    `tags: [${tagsYaml}]`,
    `excerpt: ${escapeYaml(post.excerpt || '')}`,
    `author: ${escapeYaml(post.authorName)}`,
    `publishedAt: ${escapeYaml(publishedIso)}`,
    `readingTime: "${post.readingTimeMinutes} min read"`,
    `featured: ${post.featured ? 'true' : 'false'}`,
    post.coverImageUrl ? `coverImage: ${escapeYaml(post.coverImageUrl)}` : null,
    '---',
  ]
    .filter(Boolean)
    .join('\n');

  const md = post.contentMarkdown || blocksToMarkdown(post.blocks);
  return `${frontmatter}\n\n${md}\n`;
}

export function postToPortfolioJson(post: BlogPost) {
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    subtitle: post.subtitle,
    excerpt: post.excerpt,
    topic: post.topic,
    tags: post.tags,
    authorName: post.authorName,
    coverImageUrl: post.coverImageUrl || null,
    coverCaption: post.coverCaption || null,
    featured: post.featured,
    wordCount: post.wordCount,
    readingTimeMinutes: post.readingTimeMinutes,
    publishedAt: post.publishedAtMs ? new Date(post.publishedAtMs).toISOString() : null,
    updatedAt: new Date(post.updatedAtMs).toISOString(),
    contentMarkdown: post.contentMarkdown || blocksToMarkdown(post.blocks),
    blocks: post.blocks,
  };
}
