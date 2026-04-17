"use client";

import Image from "next/image";
import Link from "next/link";
import { BookOpen, Clock3, Trash2 } from "lucide-react";

import type { BookSummary } from "@/lib/types";
import { formatBytes, formatUploadDate } from "@/lib/utils";

import styles from "./book-card.module.css";

type BookCardProps = {
  book: BookSummary;
  deleting: boolean;
  onDelete: (book: BookSummary) => void;
};

export function BookCard({ book, deleting, onDelete }: BookCardProps) {
  const progress = Math.round(book.reader.percentage);
  const description =
    book.description || "Keine Beschreibung im EPUB gefunden.";

  return (
    <article className={styles.card}>
      <Link className={styles.coverLink} href={`/book/${book.id}`}>
        <div className={styles.coverWrap}>
          <Image
            className={styles.cover}
            src={book.coverUrl}
            alt={`Cover von ${book.title}`}
            fill
            sizes="(max-width: 720px) 100vw, (max-width: 1200px) 50vw, 25vw"
            unoptimized
          />
          <div className={styles.coverShade} />
        </div>
      </Link>

      <div className={styles.content}>
        <div className={styles.heading}>
          <div>
            <p className={styles.author}>{book.author}</p>
            <h3>{book.title}</h3>
          </div>

          <button
            className={styles.deleteButton}
            type="button"
            onClick={() => onDelete(book)}
            disabled={deleting}
            aria-label={`${book.title} loeschen`}
          >
            <Trash2 size={16} strokeWidth={1.9} />
          </button>
        </div>

        <p className={styles.description}>{description}</p>

        <div className={styles.meta}>
          <span>
            <Clock3 size={14} strokeWidth={1.9} />
            {formatUploadDate(book.uploadDate)}
          </span>
          <span>{formatBytes(book.fileSize)}</span>
        </div>

        <div className={styles.progressRow}>
          <div className={styles.progressLabel}>
            <span>Lesefortschritt</span>
            <strong>{progress}%</strong>
          </div>
          <div className={styles.progressTrack}>
            <div
              className={styles.progressValue}
              style={{ width: `${progress === 0 ? 0 : Math.max(progress, 4)}%` }}
            />
          </div>
          <p className={styles.progressHint}>
            {book.reader.currentChapter
              ? `Zuletzt: ${book.reader.currentChapter}`
              : "Noch nicht gestartet"}
          </p>
        </div>

        <div className={styles.actions}>
          <Link className={styles.readButton} href={`/book/${book.id}`}>
            <BookOpen size={16} strokeWidth={1.9} />
            Im Reader oeffnen
          </Link>
          <span className={styles.fileName}>{book.fileName}</span>
        </div>
      </div>
    </article>
  );
}
