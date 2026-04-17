import { getBookById, readCoverFile } from "@/lib/books";
import { createPlaceholderCoverSvg } from "@/lib/placeholder-cover";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/books/[id]/cover">,
) {
  const { id } = await context.params;
  const book = await getBookById(id);

  if (!book) {
    return new Response("Buch nicht gefunden.", { status: 404 });
  }

  if (book.coverFileName) {
    const coverBuffer = await readCoverFile(book.coverFileName);

    if (coverBuffer) {
      return new Response(new Uint8Array(coverBuffer), {
        headers: {
          "Content-Type": book.coverContentType ?? "image/jpeg",
          "Cache-Control": "no-store",
        },
      });
    }
  }

  const svg = createPlaceholderCoverSvg(book.title, book.author);

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
