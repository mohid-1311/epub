import { LibraryShell } from "@/components/library/library-shell";
import { listBooks } from "@/lib/books";

export const dynamic = "force-dynamic";

export default async function Home() {
  const books = await listBooks();

  return <LibraryShell initialBooks={books} />;
}
