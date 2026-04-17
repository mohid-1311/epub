import { promises as fs } from "node:fs";
import path from "node:path";

const DATA_FILE_NAME = "books.json";

export const APP_ROOT = process.cwd();
export const DATA_DIR = path.join(APP_ROOT, "data");
export const STORAGE_DIR = path.join(APP_ROOT, "storage");
export const BOOKS_DIR = path.join(STORAGE_DIR, "books");
export const COVERS_DIR = path.join(STORAGE_DIR, "covers");
export const DATABASE_FILE = path.join(DATA_DIR, DATA_FILE_NAME);

let writeQueue = Promise.resolve();

export async function ensureStorageReady(): Promise<void> {
  await Promise.all([
    fs.mkdir(DATA_DIR, { recursive: true }),
    fs.mkdir(BOOKS_DIR, { recursive: true }),
    fs.mkdir(COVERS_DIR, { recursive: true }),
  ]);

  try {
    await fs.access(DATABASE_FILE);
  } catch {
    await fs.writeFile(DATABASE_FILE, JSON.stringify({ books: [] }, null, 2));
  }
}

export function resolveBookFilePath(id: string): string {
  return path.join(BOOKS_DIR, `${id}.epub`);
}

export function resolveCoverFilePath(fileName: string): string {
  return path.join(COVERS_DIR, fileName);
}

export async function withWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const nextTask = writeQueue.then(task, task);
  writeQueue = nextTask.then(
    () => undefined,
    () => undefined,
  );

  return nextTask;
}

export async function writeJsonAtomic(
  filePath: string,
  value: unknown,
): Promise<void> {
  const tempFile = `${filePath}.tmp`;

  await fs.writeFile(tempFile, JSON.stringify(value, null, 2));
  await fs.rename(tempFile, filePath);
}
