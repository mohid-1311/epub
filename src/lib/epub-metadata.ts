import path from "node:path";

import { XMLParser } from "fast-xml-parser";
import JSZip from "jszip";

import { fileNameWithoutExtension, stripMarkup } from "@/lib/utils";

type ManifestItem = {
  id: string;
  href: string;
  mediaType: string;
  properties: string;
};

type ExtractedCover = {
  buffer: Buffer;
  contentType: string;
  extension: string;
};

export type ExtractedEpubMetadata = {
  title: string;
  author: string;
  description: string;
  cover: ExtractedCover | null;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  trimValues: true,
});

const MIME_EXTENSION_MAP: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
};

function toArray<T>(value: T | T[] | null | undefined): T[] {
  if (value === undefined || value === null) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

function readText(value: unknown): string | null {
  if (typeof value === "string") {
    return value.trim() || null;
  }

  if (typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const text = readText(item);
      if (text) {
        return text;
      }
    }

    return null;
  }

  if (value && typeof value === "object") {
    const textValue = (value as { "#text"?: unknown })["#text"];
    return readText(textValue);
  }

  return null;
}

function normalizeDescription(value: unknown): string {
  const raw = readText(value) ?? "";
  return stripMarkup(raw).slice(0, 800);
}

function extractManifestItems(manifestNode: unknown): ManifestItem[] {
  if (!manifestNode || typeof manifestNode !== "object") {
    return [];
  }

  const manifestItems = toArray(
    (manifestNode as { item?: unknown }).item as unknown,
  );

  return manifestItems
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const entry = item as Record<string, string>;

      return {
        id: entry["@_id"] ?? "",
        href: entry["@_href"] ?? "",
        mediaType: entry["@_media-type"] ?? "",
        properties: entry["@_properties"] ?? "",
      };
    })
    .filter((item): item is ManifestItem => Boolean(item?.href));
}

function findCoverItem(
  metadataNode: unknown,
  manifestItems: ManifestItem[],
): ManifestItem | null {
  const metaEntries = toArray(
    metadataNode && typeof metadataNode === "object"
      ? ((metadataNode as { meta?: unknown }).meta as unknown)
      : undefined,
  );

  for (const metaEntry of metaEntries) {
    if (!metaEntry || typeof metaEntry !== "object") {
      continue;
    }

    const meta = metaEntry as Record<string, string>;
    if (meta["@_name"] === "cover" && meta["@_content"]) {
      const match = manifestItems.find((item) => item.id === meta["@_content"]);
      if (match) {
        return match;
      }
    }
  }

  return (
    manifestItems.find((item) => item.properties.includes("cover-image")) ??
    manifestItems.find(
      (item) =>
        item.mediaType.startsWith("image/") &&
        /cover/i.test(`${item.id} ${item.href}`),
    ) ??
    null
  );
}

async function extractCover(
  zip: JSZip,
  opfPath: string,
  manifestItems: ManifestItem[],
  metadataNode: unknown,
): Promise<ExtractedCover | null> {
  const coverItem = findCoverItem(metadataNode, manifestItems);

  if (!coverItem) {
    return null;
  }

  const relativePath = path.posix.join(path.posix.dirname(opfPath), coverItem.href);
  const normalizedPath = path.posix.normalize(relativePath);
  const entry = zip.file(normalizedPath);

  if (!entry) {
    return null;
  }

  const buffer = await entry.async("nodebuffer");
  const contentType = coverItem.mediaType || "image/jpeg";
  const extension =
    MIME_EXTENSION_MAP[contentType] || path.extname(coverItem.href) || ".jpg";

  return {
    buffer,
    contentType,
    extension,
  };
}

export async function extractEpubMetadata(
  fileBuffer: Buffer,
  fileName: string,
): Promise<ExtractedEpubMetadata> {
  const zip = await JSZip.loadAsync(fileBuffer);
  const containerEntry = zip.file("META-INF/container.xml");

  if (!containerEntry) {
    throw new Error("Die EPUB-Datei enthaelt kein gueltiges container.xml.");
  }

  const containerXml = await containerEntry.async("text");
  const container = parser.parse(containerXml) as {
    container?: {
      rootfiles?: {
        rootfile?: { "@_full-path"?: string } | Array<{ "@_full-path"?: string }>;
      };
    };
  };

  const rootfiles = toArray(container.container?.rootfiles?.rootfile);
  const opfPath = rootfiles[0]?.["@_full-path"];

  if (!opfPath) {
    throw new Error("Die EPUB-Datei enthaelt keinen OPF-Rootfile-Eintrag.");
  }

  const packageEntry = zip.file(opfPath);

  if (!packageEntry) {
    throw new Error("Die EPUB-Datei enthaelt kein gueltiges OPF-Paket.");
  }

  const packageXml = await packageEntry.async("text");
  const packageDocument = parser.parse(packageXml) as {
    package?: {
      metadata?: Record<string, unknown>;
      manifest?: Record<string, unknown>;
    };
  };

  const metadata = packageDocument.package?.metadata ?? {};
  const manifest = packageDocument.package?.manifest ?? {};
  const manifestItems = extractManifestItems(manifest);
  const cover = await extractCover(zip, opfPath, manifestItems, metadata);

  const fallbackTitle = fileNameWithoutExtension(fileName) || "Unbenanntes Buch";

  return {
    title: readText(metadata.title) ?? fallbackTitle,
    author: readText(metadata.creator) ?? "Unbekannt",
    description: normalizeDescription(metadata.description),
    cover,
  };
}
