/** Server-rendered JSON-LD. `<` is escaped so data can never close the script tag. */
export function JsonLd({ data }: { data: Record<string, unknown> | null | (Record<string, unknown> | null)[] }) {
  const items = (Array.isArray(data) ? data : [data]).filter((d): d is Record<string, unknown> => d !== null);
  if (items.length === 0) return null;
  const json = JSON.stringify(items.length === 1 ? items[0] : items).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
