import { escapeXml, getInitials } from "@/lib/utils";

export function createPlaceholderCoverSvg(
  title: string,
  author: string,
): string {
  const safeTitle = escapeXml(title || "Unbekanntes Buch");
  const safeAuthor = escapeXml(author || "Unbekannt");
  const initials = escapeXml(getInitials(title));

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="720" height="1080" viewBox="0 0 720 1080" fill="none">
      <defs>
        <linearGradient id="bg" x1="64" y1="44" x2="662" y2="1026" gradientUnits="userSpaceOnUse">
          <stop stop-color="#0F766E"/>
          <stop offset="0.56" stop-color="#164E63"/>
          <stop offset="1" stop-color="#0F172A"/>
        </linearGradient>
        <linearGradient id="shine" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="white" stop-opacity="0.28"/>
          <stop offset="1" stop-color="white" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <rect width="720" height="1080" rx="48" fill="url(#bg)"/>
      <path d="M70 98C70 76.9086 87.0888 59.8198 108.18 59.8198H611.82C632.911 59.8198 650 76.9086 650 98V982C650 1003.09 632.911 1020.18 611.82 1020.18H108.18C87.0888 1020.18 70 1003.09 70 982V98Z" stroke="rgba(255,255,255,0.18)" stroke-width="2"/>
      <circle cx="576" cy="188" r="164" fill="url(#shine)"/>
      <rect x="98" y="120" width="164" height="164" rx="28" fill="rgba(255,255,255,0.12)"/>
      <text x="180" y="225" text-anchor="middle" fill="white" font-family="Georgia, serif" font-size="82" font-weight="700">${initials}</text>
      <text x="98" y="414" fill="white" font-family="Georgia, serif" font-size="60" font-weight="700">${safeTitle}</text>
      <text x="98" y="488" fill="rgba(255,255,255,0.78)" font-family="Arial, sans-serif" font-size="30" font-weight="500">${safeAuthor}</text>
      <rect x="98" y="888" width="524" height="1" fill="rgba(255,255,255,0.14)"/>
      <text x="98" y="948" fill="rgba(255,255,255,0.58)" font-family="Arial, sans-serif" font-size="22" letter-spacing="0.2em">PERSONAL EPUB LIBRARY</text>
    </svg>
  `.trim();
}
