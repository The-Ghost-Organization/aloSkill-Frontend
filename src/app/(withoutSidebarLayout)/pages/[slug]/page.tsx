import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ContentPageView from "@/components/content/ContentPageView";
import { getContentPage } from "@/lib/content/getContentPage";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getContentPage((await params).slug);
  return page ? { title: page.title, description: page.metaDescription ?? undefined } : {};
}

export default async function Page({ params }: Props) {
  const page = await getContentPage((await params).slug);
  if (!page) notFound();
  return <ContentPageView page={page} />;
}
