import { NextResponse } from "next/server";

import { deleteBook } from "@/lib/books";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  context: RouteContext<"/api/books/[id]">,
) {
  const { id } = await context.params;
  const deleted = await deleteBook(id);

  if (!deleted) {
    return NextResponse.json(
      { error: "Das Buch wurde nicht gefunden." },
      { status: 404 },
    );
  }

  return NextResponse.json({ deleted });
}
