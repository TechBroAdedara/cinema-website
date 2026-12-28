"use client";

import Link from "next/link";
import { useGetCmsPage } from "@/hooks/cms";
import { CmsPageSkeleton } from "./skeletons";

function textContent(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(textContent);
  if (value && typeof value === "object") {
    const block = value as Record<string, unknown>;
    if (typeof block.text === "string") return [block.text];
    const nested =
      block.children ?? block.content ?? block.blocks ?? block.body;
    if (nested !== undefined) return textContent(nested);
    return Object.entries(block)
      .filter(([key]) => !["type", "level", "align", "id"].includes(key))
      .flatMap(([, item]) => textContent(item));
  }
  return [];
}

export function CmsPageContent({ slug }: { slug: string }) {
  const { page, isLoading, isError } = useGetCmsPage(slug);
  if (isLoading) return <CmsPageSkeleton />;
  if (isError || !page)
    return (
      <main
        className="
					hc-container page-content
				"
      >
        <div
          className="
						empty-state
					"
        >
          This page is unavailable.
          <p>
            <Link href="/">Return to Heritage Cinema</Link>
          </p>
        </div>
      </main>
    );
  const paragraphs = textContent(page.body).filter((part) => part.trim());
  return (
    <main
      className="
				hc-container page-content cms-page
			"
    >
      <div
        className="
					page-intro
				"
      >
        <span
          className="
						eyebrow
					"
        >
          Heritage Cinema
        </span>
        <h1>{page.title}</h1>
      </div>
      <div
        className="
					cms-copy
				"
      >
        {paragraphs.map((paragraph, index) => (
          <p key={`${index}-${paragraph.slice(0, 24)}`}>{paragraph}</p>
        ))}
      </div>
    </main>
  );
}
