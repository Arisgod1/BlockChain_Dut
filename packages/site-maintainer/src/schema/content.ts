import { z } from 'zod';

export const contentTypes = ['group', 'track', 'meeting', 'project', 'member', 'recruitment'] as const;
export const statuses = ['draft', 'published', 'archived'] as const;
export const contentCategories = ['前端', '后端', '深度学习', '游戏客户端', 'Agent 开发', '工程基础'] as const;
const categorySchema = z.enum(contentCategories);

export const mediaSchema = z.object({
  path: z.string().startsWith('/assets/'),
  alt: z.string(),
  caption: z.string().optional(),
  source: z.string().min(1),
  rights: z.enum(['owned', 'licensed', 'public-domain', 'permission-granted']),
  creator: z.string().optional(),
});

export const referenceKinds = ['article', 'project', 'meeting', 'guide', 'document', 'video', 'website', 'dataset', 'other'] as const;
export const referenceSchema = z.object({
  kind: z.enum(referenceKinds),
  title: z.string().min(1).max(160),
  url: z.string().refine((value) => value.startsWith('/') || /^https?:\/\//.test(value), 'must be an internal path or HTTP(S) URL'),
  source: z.string().min(1).max(120),
}).strict();

const common = z.object({
  schemaVersion: z.literal(1),
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(1).max(120),
  summary: z.string().min(1).max(240),
  type: z.enum(contentTypes),
  status: z.enum(statuses),
  authors: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)).min(1),
  tags: z.array(z.string().min(1)).min(1).max(8),
  updatedAt: z.coerce.date(),
  cover: z.string().startsWith('/assets/').nullable(),
  media: z.array(mediaSchema),
  references: z.array(referenceSchema).max(24),
}).strict();

const publishable = common.extend({ publishedAt: z.coerce.date() });

export const contactSchema = z.object({
  label: z.string().min(1).max(24),
  value: z.string().min(1).max(120),
  url: z.string().url().optional(),
}).strict();

export const contentSchema = z.discriminatedUnion('type', [
  // Optional here so main's generated content stays valid until the next release regenerates it; check requires it on sources.
  common.extend({ type: z.literal('meeting'), category: categorySchema.optional(), speakers: z.array(z.string()).min(1), heldAt: z.coerce.date() }),
  publishable.extend({ type: z.literal('group') }),
  publishable.extend({ type: z.literal('track'), category: categorySchema.optional() }),
  common.extend({ type: z.literal('project'), createdAt: z.coerce.date() }),
  publishable.extend({ type: z.literal('member'), grade: z.string().regex(/^\d{2}$/), avatarUrl: z.string().url(), contacts: z.array(contactSchema).max(6) }),
  publishable.extend({ type: z.literal('recruitment'), contactEmail: z.string().email(), qqGroupNumber: z.string().regex(/^\d{5,14}$/) }),
]);

export type ContentFrontmatter = z.infer<typeof contentSchema>;
