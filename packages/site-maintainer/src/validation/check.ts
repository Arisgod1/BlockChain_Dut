import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import fg from 'fast-glob';
import sharp from 'sharp';
import { readKnowledge, readManifest } from '../generator/generate.js';
import { root } from '../lib.js';
import { validateExternalImages } from './external-images.js';

const sensitivePatterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /(?:api[_-]?key|secret|token)\s*[:=]\s*["']?[A-Za-z0-9_\-]{16,}/i,
  /https?:\/\/(?:localhost|127\.0\.0\.1|10\.|192\.168\.)/,
];

const stripCode = (text: string) => text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');

const markdownLinkTargets = (text: string) => [...stripCode(text).matchAll(/(!?)\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)]
  .filter((match) => !match[1])
  .map((match) => match[2]);

function markdownSection(body: string, title: string) {
  const lines = body.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${title}`);
  if (start < 0) return null;
  const section: string[] = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^##\s/.test(lines[index])) break;
    section.push(lines[index]);
  }
  return section.join('\n');
}

export async function checkAll() {
  const items = await readKnowledge();
  const errors: string[] = [];
  const routeByType: Record<string, string> = { group: 'about', track: 'tracks', meeting: 'meetings', project: 'projects', member: 'members', recruitment: 'about' };
  const assetDirByType: Record<string, string> = { group: 'group', track: 'tracks', meeting: 'meetings', project: 'projects', member: 'members', recruitment: 'recruitment' };
  const publicUrls = new Set(['/', '/tracks/', '/meetings/', '/projects/', '/members/', '/about/', '/search/', ...items.filter((item) => item.data.status !== 'draft').map((item) => `/${routeByType[item.data.type]}/${item.data.id}/`)]);
  const members = new Map<string, (typeof items)[number]>();
  for (const item of items) if (item.data.type === 'member') members.set(item.data.id, item);
  const imageNames = new Set<string>();
  for (const item of items) {
    errors.push(...validateExternalImages(item.body, item.sourcePath));
    const checkMemberRefs = (label: string, ids: string[]) => {
      for (const id of ids) if (!members.has(id)) errors.push(`${item.sourcePath}: ${label} ${id} is not a known member`);
    };
    checkMemberRefs('author', item.data.authors);
    if (item.data.type === 'meeting') checkMemberRefs('speaker', item.data.speakers);
    for (const target of markdownLinkTargets(item.body)) {
      if (!target.startsWith('/') || target.startsWith('//')) continue;
      const pathname = target.split(/[?#]/)[0];
      if (!publicUrls.has(pathname)) errors.push(`${item.sourcePath}: internal link target does not exist (${target})`);
    }
    if (item.data.type === 'track') {
      const authorSection = markdownSection(item.body, '作者');
      if (authorSection === null) errors.push(`${item.sourcePath}: missing ## 作者 section`);
      else {
        const sectionText = stripCode(authorSection);
        const unlinkedText = sectionText.replace(/\[[^\]]*\]\([^)]*\)/g, '');
        for (const authorId of item.data.authors) {
          if (!sectionText.includes(`(/members/${authorId}/)`)) errors.push(`${item.sourcePath}: ## 作者 section must link to /members/${authorId}/`);
          const author = members.get(authorId);
          if (author?.data.type === 'member' && author.data.title && unlinkedText.includes(author.data.title)) errors.push(`${item.sourcePath}: ## 作者 section contains an unlinked member name (${author.data.title})`);
        }
      }
    }
    if (new Set(item.data.tags).size !== item.data.tags.length) errors.push(`${item.sourcePath}: tags must not contain duplicates`);
    if (item.data.type === 'track' || item.data.type === 'meeting') {
      if (!item.data.category) errors.push(`${item.sourcePath}: category is required`);
      else if (item.data.tags.includes(item.data.category)) errors.push(`${item.sourcePath}: tags must not repeat category ${item.data.category}`);
    }
    for (const pattern of sensitivePatterns) if (pattern.test(item.raw)) errors.push(`${item.sourcePath}: possible sensitive information`);
    const publicDate = item.data.type === 'meeting' ? item.data.heldAt : item.data.type === 'project' ? item.data.createdAt : item.data.publishedAt;
    if (item.data.updatedAt.toISOString().slice(0, 10) < publicDate.toISOString().slice(0, 10)) errors.push(`${item.sourcePath}: updatedAt precedes public date`);
    for (const reference of item.data.references) {
      if (reference.url.startsWith('/') && !publicUrls.has(reference.url)) errors.push(`${item.sourcePath}: reference target does not exist (${reference.url})`);
    }
    if (item.data.cover && !new RegExp(`^/assets/covers/${assetDirByType[item.data.type]}/${item.data.id}/cover\\.(?:jpg|jpeg|png|webp|avif)$`).test(item.data.cover)) errors.push(`${item.sourcePath}: cover must use its type and entry-id directory`);
    for (const media of item.data.media) {
      const ownedInline = new RegExp(`^/assets/inline/${assetDirByType[item.data.type]}/${item.data.id}/\\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\\.(?:jpg|jpeg|png|webp|avif)$`).test(media.path);
      const sharedEvent = /^\/assets\/events\/\d{4}\/[a-z0-9]+(?:-[a-z0-9]+)*\/\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.(?:jpg|jpeg|png|webp|avif)$/.test(media.path);
      const recruitmentContact = item.data.type === 'recruitment' && /^\/assets\/site\/contact\/[a-z0-9]+(?:-[a-z0-9]+)*\.(?:jpg|jpeg|png|webp|avif)$/.test(media.path);
      if (!ownedInline && !sharedEvent && !recruitmentContact) errors.push(`${item.sourcePath}: media path must belong to the entry, a recruitment contact asset, or a shared event`);
      if (!media.alt.trim()) errors.push(`${item.sourcePath}: non-decorative media requires alt text (${media.path})`);
      if (imageNames.has(media.path)) continue;
      imageNames.add(media.path);
      const path = resolve(root, 'knowledge', media.path.replace(/^\//, ''));
      if (!existsSync(path)) errors.push(`${item.sourcePath}: missing ${media.path}`);
    }
  }
  const assetPaths = await fg('knowledge/assets/**/*.{jpg,jpeg,png,webp,avif}', { cwd: root });
  const assetPattern = /^knowledge\/assets\/(?:site\/(?:brand|photos|contact)\/[a-z0-9]+(?:-[a-z0-9]+)*|covers\/(?:group|tracks|meetings|projects|members|recruitment)\/[a-z0-9]+(?:-[a-z0-9]+)*\/cover|inline\/(?:group|tracks|meetings|projects|members|recruitment)\/[a-z0-9]+(?:-[a-z0-9]+)*\/\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*|events\/\d{4}\/[a-z0-9]+(?:-[a-z0-9]+)*\/\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*)\.(?:jpg|jpeg|png|webp|avif)$/;
  for (const relativePath of assetPaths.sort()) {
    const name = relativePath.split('/').at(-1) ?? '';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.(?:jpg|jpeg|png|webp|avif)$/.test(name)) errors.push(`${relativePath}: invalid filename`);
    if (!assetPattern.test(relativePath)) errors.push(`${relativePath}: invalid asset directory structure`);
    if (statSync(resolve(root, relativePath)).size > 8 * 1024 * 1024) errors.push(`${relativePath}: source image exceeds 8MB`);
    const metadata = await sharp(resolve(root, relativePath)).metadata();
    if (!relativePath.startsWith('knowledge/assets/site/') && metadata.exif) errors.push(`${relativePath}: EXIF must be removed`);
  }
  const manifestPath = resolve(root, 'generated/manifest.json');
  if (existsSync(manifestPath)) readManifest();
  if (errors.length) throw new Error(errors.join('\n'));
  return { documents: items.length, assets: assetPaths.length };
}
