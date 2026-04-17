import { NextResponse } from "next/server";

import { listBooks, saveUploadedBook } from "@/lib/books";

export const runtime = "nodejs";

export async function GET() {
  const books = await listBooks();

  return NextResponse.json({ books });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("files").filter((entry): entry is File => entry instanceof File);

    if (files.length === 0) {
      return NextResponse.json(
        { error: "Es wurde keine EPUB-Datei uebermittelt." },
        { status: 400 },
      );
    }

    const books = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        books.push(await saveUploadedBook(file));
      } catch (error) {
        errors.push(
          error instanceof Error
            ? error.message
            : `Die Datei "${file.name}" konnte nicht verarbeitet werden.`,
        );
      }
    }

    if (books.length === 0) {
      return NextResponse.json(
        { error: "Keine Datei konnte verarbeitet werden.", details: errors },
        { status: 400 },
      );
    }

    return NextResponse.json({ books, errors }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Beim Upload ist ein Fehler aufgetreten.",
      },
      { status: 500 },
    );
  }
}
