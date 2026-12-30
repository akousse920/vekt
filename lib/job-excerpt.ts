import sanitizeHtml from "sanitize-html";

/** Plain-text excerpt of an (HTML) job description: its first paragraph, cut on a word. */
export function jobExcerpt(html: string, max = 160): string {
  const firstParagraph = html.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? html;
  const text = sanitizeHtml(firstParagraph.replace(/<\/(p|li|h[1-6])>/gi, " "), { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : cut.length).trimEnd()}…`;
}
