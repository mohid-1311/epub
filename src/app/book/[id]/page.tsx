import { notFound } from "next/navigation";

import { ReaderShell } from "@/components/reader/reader-shell";
import { getBookById } from "@/lib/books";

export const dynamic = "force-dynamic";

export default async function BookPage({
  params,
}: PageProps<"/book/[id]">) {
  const { id } = await params;
  const book = await getBookById(id);

  if (!book) {
    notFound();
  }

  return <ReaderShell book={book} />;
}
