import { notFound } from 'next/navigation';
import { apiRequest } from '@/lib/api';
import type { CmsPageSummary } from '@/lib/types';

function textContent(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(textContent);
  if (value && typeof value === 'object') {
    const block = value as Record<string, unknown>;
    if (typeof block.text === 'string') return [block.text];
    const nested = block.children ?? block.content ?? block.blocks ?? block.body;
    if (nested !== undefined) return textContent(nested);
    return Object.entries(block).filter(([key]) => !['type', 'level', 'align', 'id'].includes(key)).flatMap(([, item]) => textContent(item));
  }
  return [];
}

export default async function CmsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let page: CmsPageSummary;
  try { page = await apiRequest<CmsPageSummary>(`/public/pages/${encodeURIComponent(slug)}`); } catch { notFound(); }
  const paragraphs = textContent(page.body).filter((part) => part.trim());
  return <main className="hc-container page-content cms-page"><div className="page-intro"><span className="eyebrow">Heritage Cinema</span><h1>{page.title}</h1></div><div className="cms-copy">{paragraphs.map((paragraph, index) => <p key={`${index}-${paragraph.slice(0, 24)}`}>{paragraph}</p>)}</div></main>;
}
