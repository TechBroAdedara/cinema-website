import type { Metadata } from "next";
import { AdminConcessions } from "@/components/admin-concessions";

export const metadata: Metadata = {
  title: "Concessions — Heritage Admin",
};

export default function AdminConcessionsPage() {
  return <AdminConcessions />;
}
