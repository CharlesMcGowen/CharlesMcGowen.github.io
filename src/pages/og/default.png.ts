import type { APIRoute } from 'astro';
import { renderOgPng } from '../../lib/og';

export const GET: APIRoute = async () => {
  const png = await renderOgPng({
    title: 'Security, Python, and AI Systems',
    subtitle: 'Notes on web/API security, Python tooling, and local AI systems.',
    eyebrow: 'charlesmcgowen.github.io',
    tags: ['Security', 'Python', 'AI & Systems'],
  });
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png' },
  });
};
