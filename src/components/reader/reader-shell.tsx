"use client";

import Link from "next/link";
import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Coffee,
  ListTree,
  MoonStar,
  PanelLeft,
  SunMedium,
  Type,
} from "lucide-react";
import type {
  EpubBook,
  EpubLocation,
  EpubNavigationItem,
  EpubRendition,
} from "epubjs";

import type { BookSummary, ReaderTheme } from "@/lib/types";

import styles from "./reader-shell.module.css";

type TocItem = {
  id: string;
  href: string;
  baseHref: string;
  label: string;
  level: number;
};

type ReaderShellProps = {
  book: BookSummary;
};

type StoredSettings = {
  fontSize?: number;
  theme?: ReaderTheme;
};

type StoredPosition = {
  location: string | null;
  percentage: number;
  currentChapter: string | null;
};

const SETTINGS_STORAGE_KEY = "shelfspace-reader-settings";
const MIN_FONT_SIZE = 90;
const MAX_FONT_SIZE = 150;

function flattenToc(items: EpubNavigationItem[], level = 0): TocItem[] {
  return items.flatMap((item, index) => {
    const href = typeof item?.href === "string" ? item.href : "";
    const label = typeof item?.label === "string" ? item.label : `Kapitel ${index + 1}`;
    const entry: TocItem = {
      id: `${level}-${index}-${href}`,
      href,
      baseHref: href.split("#")[0] ?? href,
      label,
      level,
    };
    const children = Array.isArray(item?.subitems)
      ? flattenToc(item.subitems, level + 1)
      : [];

    return [entry, ...children];
  });
}

function positionStorageKey(bookId: string): string {
  return `shelfspace-reader-position:${bookId}`;
}

function clampFontSize(value: number): number {
  return Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, value));
}

function safeJsonParse<T>(value: string | null): T | null {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

function findCurrentChapter(toc: TocItem[], href: string): string | null {
  if (!href) {
    return null;
  }

  const baseHref = href.split("#")[0] ?? href;

  return (
    toc.find((item) => item.baseHref === baseHref)?.label ??
    toc.find((item) => baseHref.endsWith(item.baseHref))?.label ??
    null
  );
}

export function ReaderShell({ book }: ReaderShellProps) {
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const epubBookRef = useRef<EpubBook | null>(null);
  const renditionRef = useRef<EpubRendition | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const tocRef = useRef<TocItem[]>([]);
  const themeRef = useRef<ReaderTheme>("light");
  const fontSizeRef = useRef(108);

  const [toc, setToc] = useState<TocItem[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<ReaderTheme>("light");
  const [fontSize, setFontSize] = useState(108);
  const [currentChapter, setCurrentChapter] = useState(
    book.reader.currentChapter ?? "Buchanfang",
  );
  const [progress, setProgress] = useState(book.reader.percentage ?? 0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [readerReady, setReaderReady] = useState(false);

  useEffect(() => {
    themeRef.current = theme;
    fontSizeRef.current = fontSize;
  }, [fontSize, theme]);

  useEffect(() => {
    const settings = safeJsonParse<StoredSettings>(
      window.localStorage.getItem(SETTINGS_STORAGE_KEY),
    );
    const timeoutId = window.setTimeout(() => {
      if (settings?.theme) {
        setTheme(settings.theme);
      }

      if (typeof settings?.fontSize === "number") {
        setFontSize(clampFontSize(settings.fontSize));
      }

      setPreferencesReady(true);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  const themeOptions = useMemo(
    () =>
      [
        { id: "light", label: "Hell", icon: SunMedium },
        { id: "sepia", label: "Sepia", icon: Coffee },
        { id: "dark", label: "Dunkel", icon: MoonStar },
      ] as const,
    [],
  );

  const applyPreferences = useEffectEvent(
    (nextTheme: ReaderTheme, nextFontSize: number) => {
      const rendition = renditionRef.current;

      if (!rendition) {
        return;
      }

      rendition.themes.select(`shelfspace-${nextTheme}`);
      rendition.themes.fontSize(`${clampFontSize(nextFontSize)}%`);
    },
  );

  const persistProgress = useEffectEvent((payload: StoredPosition) => {
    const serialized = JSON.stringify(payload);
    window.localStorage.setItem(positionStorageKey(book.id), serialized);

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await fetch(`/api/books/${book.id}/progress`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: serialized,
        });
      } catch {
        // Netzwerkfehler muessen den Reader nicht unterbrechen.
      }
    }, 650);
  });

  const handleRelocated = useEffectEvent((location: EpubLocation) => {
    const cfi =
      typeof location?.start?.cfi === "string" ? location.start.cfi : null;
    const href =
      typeof location?.start?.href === "string" ? location.start.href : "";
    const detectedChapter =
      findCurrentChapter(tocRef.current, href) ??
      book.reader.currentChapter ??
      book.title;

    let nextProgress = 0;

    try {
      nextProgress = cfi
        ? (epubBookRef.current?.locations?.percentageFromCfi(cfi) ?? 0) * 100
        : 0;
    } catch {
      nextProgress = progress;
    }

    const roundedProgress = Math.max(0, Math.min(100, nextProgress));
    setProgress(roundedProgress);
    setCurrentChapter(detectedChapter);

    persistProgress({
      location: cfi,
      percentage: roundedProgress,
      currentChapter: detectedChapter,
    });
  });

  useEffect(() => {
    if (!preferencesReady || !viewerRef.current) {
      return;
    }

    let cancelled = false;
    const abortController = new AbortController();

    async function bootReader() {
      try {
        setReaderReady(false);
        setError(null);
        const epubModule = await import("epubjs");
        const ePub = epubModule.default;
        const response = await fetch(book.fileUrl, {
          signal: abortController.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Die EPUB-Datei konnte nicht geladen werden.");
        }

        const epubBuffer = await response.arrayBuffer();
        const epubBook = ePub(epubBuffer);
        const mountNode = viewerRef.current;

        if (!mountNode) {
          return;
        }

        epubBookRef.current = epubBook;
        mountNode.innerHTML = "";

        const rendition = epubBook.renderTo(mountNode, {
          width: "100%",
          height: "100%",
          spread: "none",
          allowScriptedContent: false,
        });

        renditionRef.current = rendition;

        rendition.themes.register("shelfspace-light", {
          body: {
            background: "#f8f4ec",
            color: "#172033",
            "font-family": "Literata, Georgia, serif",
            "line-height": "1.72",
          },
          a: { color: "#0f766e" },
          p: { "margin-bottom": "1em" },
        });
        rendition.themes.register("shelfspace-dark", {
          body: {
            background: "#0f172a",
            color: "#e2e8f0",
            "font-family": "Literata, Georgia, serif",
            "line-height": "1.72",
          },
          a: { color: "#5eead4" },
          p: { "margin-bottom": "1em" },
        });
        rendition.themes.register("shelfspace-sepia", {
          body: {
            background: "#f3e7cf",
            color: "#503624",
            "font-family": "Literata, Georgia, serif",
            "line-height": "1.72",
          },
          a: { color: "#8b4513" },
          p: { "margin-bottom": "1em" },
        });

        applyPreferences(themeRef.current, fontSizeRef.current);

        rendition.on("relocated", handleRelocated);

        await epubBook.ready;
        const navigation = await epubBook.loaded.navigation;
        const flatToc = flattenToc(navigation?.toc ?? []);

        if (!cancelled) {
          tocRef.current = flatToc;
          setToc(flatToc);
        }

        try {
          await epubBook.locations.generate(1600);
        } catch {
          // Manche EPUBs liefern keine verwertbaren Locations.
        }

        const localPosition = safeJsonParse<StoredPosition>(
          window.localStorage.getItem(positionStorageKey(book.id)),
        );
        const initialLocation =
          localPosition?.location || book.reader.location || undefined;

        try {
          await rendition.display(initialLocation);
        } catch {
          await rendition.display();
        }

        if (!cancelled) {
          setReaderReady(true);
          setLoading(false);
          if (localPosition?.currentChapter) {
            setCurrentChapter(localPosition.currentChapter);
          }
          if (typeof localPosition?.percentage === "number") {
            setProgress(localPosition.percentage);
          }
        }
      } catch (caughtError) {
        if (!cancelled) {
          if (
            caughtError instanceof DOMException &&
            caughtError.name === "AbortError"
          ) {
            return;
          }

          setReaderReady(false);
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Der Reader konnte nicht geladen werden.",
          );
          setLoading(false);
        }
      }
    }

    void bootReader();

    return () => {
      cancelled = true;
      abortController.abort();

      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }

      try {
        renditionRef.current?.destroy();
      } catch {
        // Reader koennte bereits abgebaut sein.
      }

      try {
        epubBookRef.current?.destroy?.();
      } catch {
        // Manche Builds von epub.js haben keine destroy-Methode.
      }

      renditionRef.current = null;
      epubBookRef.current = null;
      tocRef.current = [];
      setReaderReady(false);
    };
  }, [
    book.fileUrl,
    book.id,
    book.reader.currentChapter,
    book.reader.location,
    preferencesReady,
  ]);

  useEffect(() => {
    if (!preferencesReady) {
      return;
    }

    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ theme, fontSize }),
    );
    applyPreferences(theme, fontSize);
  }, [fontSize, preferencesReady, theme]);

  function goToTocItem(href: string) {
    void renditionRef.current?.display(href);
    setSidebarOpen(false);
  }

  function changeFontSize(delta: number) {
    setFontSize((currentSize) => clampFontSize(currentSize + delta));
  }

  async function navigate(direction: "next" | "prev") {
    const rendition = renditionRef.current;

    if (!rendition?.manager) {
      return;
    }

    try {
      await rendition[direction]();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Die Seitennavigation konnte nicht ausgefuehrt werden.",
      );
    }
  }

  const navigationDisabled = loading || !readerReady || Boolean(error);

  return (
    <main className={styles.page}>
      <aside
        className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ""}`}
      >
        <div className={styles.sidebarHeader}>
          <div>
            <p className={styles.sidebarLabel}>Inhalt</p>
            <h2>{book.title}</h2>
          </div>
          <button
            className={styles.sidebarToggle}
            type="button"
            onClick={() => setSidebarOpen(false)}
          >
            <PanelLeft size={17} strokeWidth={1.8} />
          </button>
        </div>

        <div className={styles.sidebarMeta}>
          <span>{book.author}</span>
          <strong>{Math.round(progress)}%</strong>
        </div>

        <nav className={styles.toc}>
          {toc.length > 0 ? (
            toc.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`${styles.tocItem} ${
                  currentChapter === item.label ? styles.tocItemActive : ""
                }`}
                style={{ ["--toc-depth" as string]: item.level }}
                onClick={() => goToTocItem(item.href)}
              >
                {item.label}
              </button>
            ))
          ) : (
            <p className={styles.tocEmpty}>Das EPUB liefert kein Inhaltsverzeichnis.</p>
          )}
        </nav>
      </aside>

      <section className={styles.readerPanel}>
        <header className={styles.topBar}>
          <div className={styles.topBarLeft}>
            <Link className={styles.backLink} href="/">
              <ArrowLeft size={16} strokeWidth={1.9} />
              Zur Bibliothek
            </Link>
            <button
              className={styles.iconButton}
              type="button"
              onClick={() => setSidebarOpen((open) => !open)}
            >
              <ListTree size={18} strokeWidth={1.8} />
            </button>
          </div>

          <div className={styles.titleBlock}>
            <p>{book.author}</p>
            <h1>{currentChapter || book.title}</h1>
          </div>

          <div className={styles.progressBlock}>
            <span>Fortschritt</span>
            <strong>{Math.round(progress)}%</strong>
          </div>
        </header>

        <div className={styles.viewerShell}>
          {loading && (
            <div className={styles.overlayCard}>
              <h2>Reader wird vorbereitet</h2>
              <p>Kapitel, Positionen und Layout werden geladen.</p>
            </div>
          )}

          {error && (
            <div className={`${styles.overlayCard} ${styles.errorCard}`}>
              <h2>Reader konnte nicht geladen werden</h2>
              <p>{error}</p>
            </div>
          )}

          <div ref={viewerRef} className={styles.viewer} />
        </div>

        <footer className={styles.controls}>
          <div className={styles.navigationControls}>
            <button
              className={styles.navButton}
              type="button"
              onClick={() => void navigate("prev")}
              disabled={navigationDisabled}
            >
              <ChevronLeft size={18} strokeWidth={2} />
              Zurueck
            </button>
            <button
              className={styles.navButton}
              type="button"
              onClick={() => void navigate("next")}
              disabled={navigationDisabled}
            >
              Weiter
              <ChevronRight size={18} strokeWidth={2} />
            </button>
          </div>

          <div className={styles.preferenceGroup}>
            <div className={styles.preferenceLabel}>
              <Type size={16} strokeWidth={1.8} />
              Schriftgroesse
            </div>
            <div className={styles.fontControls}>
              <button
                className={styles.smallButton}
                type="button"
                onClick={() => changeFontSize(-6)}
              >
                A-
              </button>
              <span>{fontSize}%</span>
              <button
                className={styles.smallButton}
                type="button"
                onClick={() => changeFontSize(6)}
              >
                A+
              </button>
            </div>
          </div>

          <div className={styles.themeGroup}>
            {themeOptions.map((option) => {
              const Icon = option.icon;

              return (
                <button
                  key={option.id}
                  className={`${styles.themeButton} ${
                    theme === option.id ? styles.themeButtonActive : ""
                  }`}
                  type="button"
                  onClick={() => setTheme(option.id)}
                >
                  <Icon size={16} strokeWidth={1.9} />
                  {option.label}
                </button>
              );
            })}
          </div>
        </footer>
      </section>
    </main>
  );
}
