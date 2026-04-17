export type ReaderTheme = "light" | "dark" | "sepia";

export type ReadingProgress = {
  location: string | null;
  percentage: number;
  currentChapter: string | null;
  updatedAt: string | null;
};

export type BookRecord = {
  id: string;
  title: string;
  author: string;
  description: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadDate: string;
  coverFileName: string | null;
  coverContentType: string | null;
  reader: ReadingProgress;
};

export type BookSummary = BookRecord & {
  coverUrl: string;
  fileUrl: string;
};
