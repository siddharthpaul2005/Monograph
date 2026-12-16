export type BlockType =
  | 'paragraph'
  | 'heading2'
  | 'heading3'
  | 'quote'
  | 'code'
  | 'bulletList'
  | 'numberedList'
  | 'image'
  | 'callout'
  | 'divider';

export type ImageLayout = 'normal' | 'wide' | 'full';

export interface EditorBlock {
  id: string;
  type: BlockType;
  html?: string;
  language?: string;
  code?: string;
  url?: string;
  caption?: string;
  layout?: ImageLayout;
  items?: string[];
}

export type PostStatus = 'draft' | 'published';

export interface BlogPost {
  id: string;
  authorId: string;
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
  contentMarkdown: string;
  status: PostStatus;
  featured: boolean;
  wordCount: number;
  readingTimeMinutes: number;
  createdAtMs: number;
  updatedAtMs: number;
  publishedAtMs: number | null;
  rawPublishedAt: unknown;
}

export interface WriterProfile {
  uid: string;
  displayName: string;
  bio: string;
  portfolioName: string;
  portfolioUrl: string;
  avatarUrl: string;
  defaultTopic: string;
  updatedAtMs: number;
}

export interface CoverPreset {
  id: string;
  label: string;
  url: string;
  caption: string;
}

export const AUTHOR_AVATAR_PRESET = '/src/assets/images/author_editorial_portrait_1797400160371.jpg';

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'arch-light',
    label: 'Architectural Light',
    url: '/src/assets/images/cover_architecture_light_1797400158540.jpg',
    caption: 'Late afternoon geometry across stone and concrete.',
  },
  {
    id: 'analog-desk',
    label: 'Writer Desk',
    url: '/src/assets/images/cover_analog_desk_1797400159709.jpg',
    caption: 'Morning notes before opening the browser.',
  },
  {
    id: 'systems-design',
    label: 'Precision Tools',
    url: '/src/assets/images/cover_systems_design_1797400159974.jpg',
    caption: 'Drafting tactile systems on grid paper.',
  },
  {
    id: 'coastal-monolith',
    label: 'Coastal Mist',
    url: '/src/assets/images/cover_coastal_monolith_1797400160209.jpg',
    caption: 'Quiet monoliths off the northern shore.',
  },
];

export const DEFAULT_TOPICS = [
  'Engineering',
  'Design',
  'Systems',
  'Essays',
  'Product',
  'Notes',
];

export const CODE_LANGUAGES = [
  'typescript',
  'javascript',
  'tsx',
  'python',
  'rust',
  'go',
  'bash',
  'css',
  'json',
  'sql',
];
