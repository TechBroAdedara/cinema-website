import { notFound } from "next/navigation";
import { AdminResource } from "@/components/admin-resource";
import { resources } from "@/components/admin-resources";

export default async function AdminResourcePage({
  params,
}: {
  params: Promise<{ resource: string }>;
}) {
  const { resource } = await params;
  if (!Object.hasOwn(resources, resource)) notFound();
  return <AdminResource key={resource} resource={resources[resource]} />;
}
