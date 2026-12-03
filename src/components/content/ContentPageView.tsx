import type { ContentPage } from "@/lib/content/getContentPage";

/**
 * Renders a CMS page body as text: "# " and "## " lines become headings,
 * "- " lines become list items, blank lines split paragraphs. No HTML is
 * interpreted, so page content cannot inject markup.
 */
export default function ContentPageView({ page }: { page: ContentPage }) {
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) {
      blocks.push(
        <p key={`p${blocks.length}`} className='whitespace-pre-line leading-7 text-gray-700'>
          {paragraph.join("\n")}
        </p>,
      );
      paragraph = [];
    }
    if (list.length) {
      blocks.push(
        <ul key={`u${blocks.length}`} className='list-disc space-y-1 pl-6 text-gray-700'>
          {list.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of page.body.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (line.startsWith("## ")) {
      flush();
      blocks.push(
        <h3 key={`h${blocks.length}`} className='pt-2 text-lg font-semibold text-gray-900'>
          {line.slice(3)}
        </h3>,
      );
    } else if (line.startsWith("# ")) {
      flush();
      blocks.push(
        <h2 key={`h${blocks.length}`} className='pt-4 text-xl font-bold text-gray-900'>
          {line.slice(2)}
        </h2>,
      );
    } else if (line.startsWith("- ")) {
      if (paragraph.length) flush();
      list.push(line.slice(2));
    } else if (!line.trim()) {
      flush();
    } else {
      if (list.length) flush();
      paragraph.push(line);
    }
  }
  flush();

  return (
    <div className='px-4 py-8'>
    <article className='mx-auto max-w-3xl rounded-xl bg-white p-6 shadow-sm sm:p-10'>
      <h1 className='text-2xl font-bold text-gray-900 sm:text-3xl'>{page.title}</h1>
      <p className='mt-1 text-sm text-gray-500'>
        Last updated {new Date(page.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
      </p>
      <div className='mt-6 space-y-4'>{blocks}</div>
    </article>
    </div>
  );
}
