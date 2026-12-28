import type { Metadata } from "next";
import { MovieDetail } from "@/components/movie-detail";

export const metadata: Metadata = { title: "Movie details" };

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <MovieDetail slug={slug} />;
}
