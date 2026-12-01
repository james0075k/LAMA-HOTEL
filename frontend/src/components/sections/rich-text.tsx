import type { ReactNode } from "react";

/*
 * Renders stored Tiptap JSON (journal bodies) as semantic HTML — no dangerouslySetInnerHTML, unknown node types
 * are dropped, links are limited to http(s)/mailto and internal paths. Headings start at h2 (the page owns h1).
 */

interface Mark {
  type: string;
  attrs?: { href?: unknown };
}
interface Node {
  type?: string;
  text?: string;
  marks?: Mark[];
  attrs?: { level?: unknown };
  content?: Node[];
}

const SAFE_HREF = /^(https?:\/\/|mailto:|\/(?!\/))/i;

function renderText(node: Node, key: number): ReactNode {
  let out: ReactNode = node.text ?? "";
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") out = <strong>{out}</strong>;
    else if (mark.type === "italic") out = <em>{out}</em>;
    else if (mark.type === "link" && typeof mark.attrs?.href === "string" && SAFE_HREF.test(mark.attrs.href)) {
      const href = mark.attrs.href;
      const external = /^https?:/i.test(href);
      out = (
        <a
          href={href}
          className="text-tea-shade underline underline-offset-4"
          {...(external ? { rel: "noopener noreferrer" } : {})}
        >
          {out}
        </a>
      );
    }
  }
  return <span key={key}>{out}</span>;
}

function renderNodes(nodes: Node[] | undefined): ReactNode[] {
  return (nodes ?? []).map((n, i) => renderNode(n, i));
}

function renderNode(node: Node, key: number): ReactNode {
  switch (node.type) {
    case "text":
      return renderText(node, key);
    case "paragraph":
      return <p key={key}>{renderNodes(node.content)}</p>;
    case "heading": {
      const level = typeof node.attrs?.level === "number" ? Math.min(Math.max(node.attrs.level, 2), 4) : 2;
      const H = `h${String(level)}` as "h2" | "h3" | "h4";
      return (
        <H key={key} className={level === 2 ? "text-h3" : "text-h4"}>
          {renderNodes(node.content)}
        </H>
      );
    }
    case "bulletList":
      return (
        <ul key={key} className="list-disc ps-6">
          {renderNodes(node.content)}
        </ul>
      );
    case "orderedList":
      return (
        <ol key={key} className="list-decimal ps-6">
          {renderNodes(node.content)}
        </ol>
      );
    case "listItem":
      return <li key={key}>{renderNodes(node.content)}</li>;
    case "blockquote":
      return (
        <blockquote key={key} className="border-first-flush text-lead border-s-2 ps-5">
          {renderNodes(node.content)}
        </blockquote>
      );
    case "hardBreak":
      return <br key={key} />;
    default:
      return null;
  }
}

export function RichText({ doc }: { doc: Record<string, unknown> }) {
  const root = doc as Node;
  return (
    <div className="measure flex flex-col gap-5 text-[1.0625rem] leading-relaxed">{renderNodes(root.content)}</div>
  );
}
