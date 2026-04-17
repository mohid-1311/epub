import { promises as fs } from "node:fs";

import {
  DATABASE_FILE,
  ensureStorageReady,
  resolveBookFilePath,
  resolveCoverFilePath,
  withWriteLock,
  writeJsonAtomic,
} from "@/lib/storage";
import { extractEpubMetadata } from "@/lib/epub-metadata";
import type { BookRecord, BookSummary, ReadingProgress } from "@/lib/types";

type BookDatabase = {
  books: BookRecord[];
};

function normalizeProgress(progress?: Partial<ReadingProgress>): ReadingProgress {
  return {
    location: progress?.location ?? null,
    percentage:
      typeof progress?.percentage === "number" && Number.isFinite(progress.percentage)
        ? Math.max(0, Math.min(100, progress.percentage))
        : 0,
    currentChapter: progress?.currentChapter ?? null,
    updatedAt: progress?.updatedAt ?? null,
  };
}

function normalizeBookRecord(record: BookRecord): BookRecord {
  return {
    ...record,
    description: record.description ?? "",
    coverFileName: record.coverFileName ?? null,
    coverContentType: record.coverContentType ?? null,
    reader: normalizeProgress(record.reader),
  };
}

async function readDatabase(): Promise<BookDatabase> {
  await ensureStorageReady();

  const raw = await fs.readFile(DATABASE_FILE, "utf8");

  try {
    const parsed = JSON.parse(raw) as Partial<BookDatabase>;
    const books = Array.isArray(parsed.books)
      ? parsed.books.map((book) => normalizeBookRecord(book as BookRecord))
      : [];

    return { books };
  } catch {
    return { books: [] };
  }
}

function toBookSummary(book: BookRecord): BookSummary {
  return {
    ...book,
    coverUrl: `/api/books/${book.id}/cover`,
    fileUrl: `/api/books/${book.id}/file`,
  };
}

export async function listBooks(): Promise<BookSummary[]> {
  const database = await readDatabase();

  return database.books
    .slice()
    .sort(
      (left, right) =>
        new Date(right.uploadDate).getTime() - new Date(left.uploadDate).getTime(),
    )
    .map(toBookSummary);
}

export async function getBookById(id: string): Promise<BookSummary | null> {
  const database = await readDatabase();
  const book = database.books.find((entry) => entry.id === id);

  return book ? toBookSummary(book) : null;
}

export async function saveUploadedBook(file: File): Promise<BookSummary> {
  await ensureStorageReady();

  if (!file.name.toLowerCase().endsWith(".epub")) {
    throw new Error(`"${file.name}" ist keine EPUB-Datei.`);
  }

  const fileBuffer = Buffer.from(await file.arrayBuffer());
  const id = crypto.randomUUID();
  const uploadDate = new Date().toISOString();
  const bookFilePath = resolveBookFilePath(id);

  await fs.writeFile(bookFilePath, fileBuffer);

  let coverFileName: string | null = null;
  let coverContentType: string | null = null;

  try {
    const metadata = await extractEpubMetadata(fileBuffer, file.name);

    if (metadata.cover) {
      coverFileName = `${id}${metadata.cover.extension}`;
      coverContentType = metadata.cover.contentType;

      await fs.writeFile(
        resolveCoverFilePath(coverFileName),
        metadata.cover.buffer,
      );
    }

    const bookRecord: BookRecord = {
      id,
      title: metadata.title,
      author: metadata.author,
      description: metadata.description,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || "application/epub+zip",
      uploadDate,
      coverFileName,
      coverContentType,
      reader: normalizeProgress(),
    };

    await withWriteLock(async () => {
      const database = await readDatabase();
      database.books.unshift(bookRecord);
      await writeJsonAtomic(DATABASE_FILE, database);
    });

    return toBookSummary(bookRecord);
  } catch (error) {
    await Promise.allSettled([
      fs.rm(bookFilePath, { force: true }),
      coverFileName
        ? fs.rm(resolveCoverFilePath(coverFileName), { force: true })
        : Promise.resolve(),
    ]);

    throw error;
  }
}

export async function deleteBook(id: string): Promise<BookSummary | null> {
  const deletedBook = await withWriteLock(async () => {
    const database = await readDatabase();
    const book = database.books.find((entry) => entry.id === id);

    if (!book) {
      return null;
    }

    database.books = database.books.filter((entry) => entry.id !== id);
    await writeJsonAtomic(DATABASE_FILE, database);

    return book;
  });

  if (!deletedBook) {
    return null;
  }

  await Promise.allSettled([
    fs.rm(resolveBookFilePath(id), { force: true }),
    deletedBook.coverFileName
      ? fs.rm(resolveCoverFilePath(deletedBook.coverFileName), { force: true })
      : Promise.resolve(),
  ]);

  return toBookSummary(deletedBook);
}

export async function readBookFile(id: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(resolveBookFilePath(id));
  } catch {
    return null;
  }
}

export async function readCoverFile(
  fileName: string,
): Promise<Buffer | null> {
  try {
    return await fs.readFile(resolveCoverFilePath(fileName));
  } catch {
    return null;
  }
}

export async function updateBookProgress(
  id: string,
  progress: Partial<ReadingProgress>,
): Promise<BookSummary | null> {
  const updatedBook = await withWriteLock(async () => {
    const database = await readDatabase();
    const book = database.books.find((entry) => entry.id === id);

    if (!book) {
      return null;
    }

    book.reader = normalizeProgress({
      ...book.reader,
      ...progress,
      updatedAt: new Date().toISOString(),
    });

    await writeJsonAtomic(DATABASE_FILE, database);

    return book;
  });

  return updatedBook ? toBookSummary(updatedBook) : null;
}
