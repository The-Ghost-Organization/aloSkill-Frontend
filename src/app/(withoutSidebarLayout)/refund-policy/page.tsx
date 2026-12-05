import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ContentPageView from "@/components/content/ContentPageView";
import { getContentPage } from "@/lib/content/getContentPage";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getContentPage("refund-policy");
  return page ? { title: page.title, description: page.metaDescription ?? undefined } : {};
}

export default async function Page() {
  const page = await getContentPage("refund-policy");
  if (!page) notFound();
  return <ContentPageView page={page} />;
}
