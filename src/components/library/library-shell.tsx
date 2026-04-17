"use client";

import {
  startTransition,
  useDeferredValue,
  useMemo,
  useState,
} from "react";
import { ArrowUpDown, LibraryBig, Search, Upload, Users } from "lucide-react";

import type { BookSummary } from "@/lib/types";
import { normalizeSearchText } from "@/lib/utils";

import { BookCard } from "./book-card";
import { UploadDropzone } from "./upload-dropzone";
import styles from "./library-shell.module.css";

type SortKey = "uploadDate" | "title" | "author";

type LibraryShellProps = {
  initialBooks: BookSummary[];
};

function mergeBooks(
  currentBooks: BookSummary[],
  nextBooks: BookSummary[],
): BookSummary[] {
  const merged = new Map<string, BookSummary>();

  for (const book of [...nextBooks, ...currentBooks]) {
    merged.set(book.id, book);
  }

  return Array.from(merged.values());
}

function sortBooks(books: BookSummary[], sortKey: SortKey): BookSummary[] {
  const sorted = books.slice();

  sorted.sort((left, right) => {
    if (sortKey === "uploadDate") {
      return (
        new Date(right.uploadDate).getTime() - new Date(left.uploadDate).getTime()
      );
    }

    return left[sortKey].localeCompare(right[sortKey], "de", {
      sensitivity: "base",
    });
  });

  return sorted;
}

export function LibraryShell({ initialBooks }: LibraryShellProps) {
  const [books, setBooks] = useState(() => initialBooks);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("uploadDate");
  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const deferredQuery = useDeferredValue(query);

  const filteredBooks = useMemo(() => {
    const search = normalizeSearchText(deferredQuery.trim());
    const matchingBooks =
      search.length === 0
        ? books
        : books.filter((book) => {
            const haystack = normalizeSearchText(
              `${book.title} ${book.author} ${book.fileName}`,
            );

            return haystack.includes(search);
          });

    return sortBooks(matchingBooks, sortKey);
  }, [books, deferredQuery, sortKey]);

  const stats = useMemo(() => {
    const authors = new Set(books.map((book) => book.author));
    const started = books.filter((book) => book.reader.percentage > 0).length;

    return {
      books: books.length,
      authors: authors.size,
      started,
    };
  }, [books]);

  async function handleUpload(files: File[]) {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));

      const response = await fetch("/api/books", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as {
        books?: BookSummary[];
        errors?: string[];
        error?: string;
      };

      if (!response.ok || !payload.books) {
        throw new Error(payload.error ?? "Der Upload ist fehlgeschlagen.");
      }

      startTransition(() => {
        setBooks((currentBooks) => mergeBooks(currentBooks, payload.books ?? []));
      });

      setStatusMessage(
        payload.errors && payload.errors.length > 0
          ? `${payload.books.length} Buch/Buecher gespeichert. Hinweise: ${payload.errors.join(" | ")}`
          : `${payload.books.length} Buch/Buecher erfolgreich gespeichert.`,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Upload fehlgeschlagen.",
      );
    } finally {
      setIsUploading(false);
    }
  }

  async function handleDelete(book: BookSummary) {
    const confirmed = window.confirm(
      `"${book.title}" wirklich aus der Bibliothek entfernen?`,
    );

    if (!confirmed) {
      return;
    }

    setDeletingId(book.id);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/books/${book.id}`, {
        method: "DELETE",
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Das Buch konnte nicht geloescht werden.");
      }

      startTransition(() => {
        setBooks((currentBooks) =>
          currentBooks.filter((entry) => entry.id !== book.id),
        );
      });
      setStatusMessage(`"${book.title}" wurde entfernt.`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Loeschen fehlgeschlagen.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>ShelfSpace</p>
          <h1>Persoenliche EPUB-Bibliothek mit fokussiertem Browser-Reader</h1>
          <p className={styles.lead}>
            Lade Buecher lokal hoch, lass Metadaten automatisch extrahieren und
            lies direkt im Browser mit gespeicherter Leseposition.
          </p>
        </div>

        <div className={styles.heroStats}>
          <div className={styles.statCard}>
            <LibraryBig size={20} strokeWidth={1.8} />
            <strong>{stats.books}</strong>
            <span>Buecher</span>
          </div>
          <div className={styles.statCard}>
            <Users size={20} strokeWidth={1.8} />
            <strong>{stats.authors}</strong>
            <span>Autor:innen</span>
          </div>
          <div className={styles.statCard}>
            <Upload size={20} strokeWidth={1.8} />
            <strong>{stats.started}</strong>
            <span>Aktiv gelesen</span>
          </div>
        </div>
      </section>

      <UploadDropzone
        uploading={isUploading}
        onUpload={handleUpload}
        statusMessage={statusMessage}
        errorMessage={errorMessage}
      />

      <section className={styles.toolbar}>
        <label className={styles.searchField}>
          <Search size={18} strokeWidth={1.9} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Suche nach Titel, Autor oder Dateiname"
          />
        </label>

        <label className={styles.sortField}>
          <ArrowUpDown size={17} strokeWidth={1.9} />
          <span>Sortieren</span>
          <select
            value={sortKey}
            onChange={(event) => setSortKey(event.target.value as SortKey)}
          >
            <option value="uploadDate">Upload-Datum</option>
            <option value="title">Titel</option>
            <option value="author">Autor</option>
          </select>
        </label>
      </section>

      <section className={styles.resultsHeader}>
        <div>
          <p className={styles.resultsLabel}>Bibliothek</p>
          <h2>
            {filteredBooks.length === books.length
              ? `${books.length} Buecher bereit`
              : `${filteredBooks.length} Treffer in deiner Sammlung`}
          </h2>
        </div>
      </section>

      {filteredBooks.length > 0 ? (
        <section className={styles.grid}>
          {filteredBooks.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              deleting={deletingId === book.id}
              onDelete={handleDelete}
            />
          ))}
        </section>
      ) : (
        <section className={styles.emptyState}>
          <div className={styles.emptyCard}>
            <h2>Noch keine passenden Buecher</h2>
            <p>
              Lade dein erstes EPUB hoch oder passe die Suche an, um deine
              Bibliothek zu fuellen.
            </p>
          </div>
        </section>
      )}
    </main>
  );
}
