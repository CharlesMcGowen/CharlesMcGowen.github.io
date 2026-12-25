import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { findPostHeroPath, renderHeroOgPng, renderOgPng } from '../../lib/og';

export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getCollection('blog', (p) => !p.data.draft);
  return posts.map((entry) => ({
    params: { slug: entry.id },
    props: { entry },
  }));
};

export const GET: APIRoute = async ({ props }) => {
  const { entry } = props as { entry: Awaited<ReturnType<typeof getCollection<'blog'>>>[number] };
  const heroPath = findPostHeroPath(entry.id);
  const png = heroPath
    ? await renderHeroOgPng(heroPath)
    : await renderOgPng({
        title: entry.data.title,
        subtitle: entry.data.description,
        eyebrow: entry.data.pubDate.toISOString().slice(0, 10),
        tags: entry.data.tags,
      });
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png' },
  });
};
