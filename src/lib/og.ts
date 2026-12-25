import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

export function findPostHeroPath(slug: string): string | null {
  const dir = path.join(process.cwd(), 'public', 'blog', slug);
  if (!fs.existsSync(dir)) return null;
  const hero = fs
    .readdirSync(dir)
    .find((name) => /^hero_.*\.(?:jpe?g|png|webp)$/i.test(name));
  return hero ? path.join(dir, hero) : null;
}

export async function renderHeroOgPng(heroPath: string): Promise<Buffer> {
  return sharp(heroPath)
    .resize(1200, 630, { fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();
}

const TAG_COLOR: Record<string, string> = {
  Security: '#ffada1',
  Python: '#ffce60',
  'AI & Systems': '#efbcff',
  Notes: '#abf598',
};

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  let idx = 0;
  for (; idx < words.length; idx++) {
    const w = words[idx];
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length === maxLines) {
        lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,;:!?-]*$/, '') + '…';
        return lines;
      }
    } else {
      cur = next;
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(cur);
  }
  return lines;
}

export interface OgOptions {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  tags?: string[];
}

export async function renderOgPng({ title, subtitle, eyebrow = 'charlesmcgowen.github.io', tags = [] }: OgOptions): Promise<Buffer> {
  const titleLines = wrapLines(title, 36, 3);
  const titleStartY = subtitle ? 210 : 265;
  const lineHeight = 62;

  const titleSvg = titleLines
    .map(
      (line, i) =>
        `<text x="76" y="${titleStartY + i * lineHeight}" font-family="Georgia, serif" font-size="48" font-weight="700" fill="#fff5db">${escapeXml(line)}</text>`,
    )
    .join('\n');

  const subtitleY = titleStartY + titleLines.length * lineHeight + 12;
  const subtitleSvg = subtitle
    ? wrapLines(subtitle, 72, 2)
        .map(
          (line, i) =>
            `<text x="76" y="${subtitleY + i * 32}" font-family="sans-serif" font-size="22" fill="#cedecf">${escapeXml(line)}</text>`,
        )
        .join('\n')
    : '';

  let tagX = 76;
  const tagsSvg = tags
    .slice(0, 3)
    .map((tag) => {
      const color = TAG_COLOR[tag] ?? '#80f2db';
      const w = Math.max(92, tag.length * 13 + 32);
      const pill = `<g>
        <rect x="${tagX}" y="528" width="${w}" height="40" rx="8" fill="#143738" stroke="${color}" stroke-width="2" />
        <text x="${tagX + w / 2}" y="555" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="600" fill="${color}">${escapeXml(tag)}</text>
      </g>`;
      tagX += w + 14;
      return pill;
    })
    .join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b2325" />
      <stop offset="100%" stop-color="#07181a" />
    </linearGradient>
    <linearGradient id="bar" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#54252a" />
      <stop offset="72%" stop-color="#351a25" />
      <stop offset="100%" stop-color="#28202b" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)" />
  <rect x="0" y="0" width="1200" height="92" fill="url(#bar)" />
  <rect x="0" y="92" width="1200" height="4" fill="#bf8042" />
  <rect x="28" y="122" width="1144" height="480" rx="14" fill="none" stroke="#496766" stroke-width="2" />
  <text x="76" y="58" font-family="Georgia, serif" font-size="30" font-weight="700" fill="#ffda80">Charles McGowen</text>
  <text x="1124" y="56" text-anchor="end" font-family="monospace" font-size="22" fill="#80f2db">${escapeXml(eyebrow)}</text>
  ${titleSvg}
  ${subtitleSvg}
  ${tagsSvg}
</svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}
