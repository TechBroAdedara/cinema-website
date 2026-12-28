import { CmsPageContent } from "@/components/cms-page-content";

export default async function CmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CmsPageContent slug={slug} />;
}
