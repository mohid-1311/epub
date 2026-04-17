"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";
import { FileUp, Sparkles } from "lucide-react";

import styles from "./upload-dropzone.module.css";

type UploadDropzoneProps = {
  uploading: boolean;
  onUpload: (files: File[]) => Promise<void>;
  statusMessage: string | null;
  errorMessage: string | null;
};

function fileListToArray(fileList: FileList | null): File[] {
  return fileList ? Array.from(fileList) : [];
}

export function UploadDropzone({
  uploading,
  onUpload,
  statusMessage,
  errorMessage,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  async function handleFiles(files: File[]) {
    const epubFiles = files.filter((file) =>
      file.name.toLowerCase().endsWith(".epub"),
    );

    if (epubFiles.length === 0) {
      return;
    }

    await onUpload(epubFiles);
  }

  async function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    await handleFiles(fileListToArray(event.target.files));
    event.target.value = "";
  }

  async function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    await handleFiles(fileListToArray(event.dataTransfer.files));
  }

  return (
    <section className={styles.wrapper}>
      <div
        className={`${styles.dropzone} ${isDragging ? styles.dragging : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
      >
        <div className={styles.iconShell}>
          <FileUp size={28} strokeWidth={1.7} />
        </div>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>
            <Sparkles size={14} strokeWidth={1.9} />
            EPUB Upload
          </p>
          <h2>Dateien hier hineinziehen oder lokal auswaehlen</h2>
          <p>
            Unterstuetzt `.epub`. Mehrere Dateien koennen in einem Schritt
            hochgeladen werden.
          </p>
        </div>

        <div className={styles.actions}>
          <button className={styles.primaryButton} type="button" disabled={uploading}>
            {uploading ? "Upload laeuft..." : "Dateien waehlen"}
          </button>
          <span className={styles.hint}>Lokale Speicherung im Dateisystem</span>
        </div>

        <input
          ref={inputRef}
          className={styles.input}
          type="file"
          accept=".epub,application/epub+zip"
          multiple
          onChange={onInputChange}
        />
      </div>

      {(statusMessage || errorMessage) && (
        <div
          className={`${styles.feedback} ${errorMessage ? styles.error : styles.success}`}
          aria-live="polite"
        >
          {errorMessage ?? statusMessage}
        </div>
      )}
    </section>
  );
}
