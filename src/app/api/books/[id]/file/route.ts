import { getBookById, readBookFile } from "@/lib/books";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/books/[id]/file">,
) {
  const { id } = await context.params;
  const [book, fileBuffer] = await Promise.all([getBookById(id), readBookFile(id)]);

  if (!book || !fileBuffer) {
    return new Response("Datei nicht gefunden.", { status: 404 });
  }

  const encodedName = encodeURIComponent(book.fileName);

  return new Response(new Uint8Array(fileBuffer), {
    headers: {
      "Content-Type": "application/epub+zip",
      "Content-Disposition": `inline; filename*=UTF-8''${encodedName}`,
      "Cache-Control": "no-store",
    },
  });
}
