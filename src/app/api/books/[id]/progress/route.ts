import { NextResponse } from "next/server";

import { updateBookProgress } from "@/lib/books";

export const runtime = "nodejs";

type ProgressPayload = {
  location?: unknown;
  percentage?: unknown;
  currentChapter?: unknown;
};

export async function PATCH(
  request: Request,
  context: RouteContext<"/api/books/[id]/progress">,
) {
  const { id } = await context.params;
  const payload = (await request.json()) as ProgressPayload;

  const location =
    typeof payload.location === "string" && payload.location.trim()
      ? payload.location.trim()
      : null;
  const percentage =
    typeof payload.percentage === "number" && Number.isFinite(payload.percentage)
      ? Math.max(0, Math.min(100, payload.percentage))
      : 0;
  const currentChapter =
    typeof payload.currentChapter === "string" && payload.currentChapter.trim()
      ? payload.currentChapter.trim()
      : null;

  const updated = await updateBookProgress(id, {
    location,
    percentage,
    currentChapter,
  });

  if (!updated) {
    return NextResponse.json(
      { error: "Das Buch wurde nicht gefunden." },
      { status: 404 },
    );
  }

  return NextResponse.json({ book: updated });
}
