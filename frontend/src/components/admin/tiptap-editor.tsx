"use client";

import Link from "@tiptap/extension-link";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Rich text for journal posts. Output = Tiptap JSON, rendered safely on the site by sections/rich-text.tsx. */
export function TiptapEditor({
  value,
  onChange,
  label,
  lang,
}: {
  value: JSONContent | null;
  onChange: (doc: JSONContent) => void;
  label: string;
  lang: "en" | "ne";
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: false }),
      Link.configure({
        openOnClick: false,
        protocols: ["https", "mailto"],
        HTMLAttributes: { rel: "noopener noreferrer" },
      }),
    ],
    content: value ?? { type: "doc", content: [{ type: "paragraph" }] },
    editorProps: {
      attributes: {
        "aria-label": label,
        "aria-multiline": "true",
        role: "textbox",
        lang,
        class:
          "prose-admin min-h-48 px-4 py-3 focus:outline-none [&_h2]:text-xl [&_h2]:font-medium [&_h3]:text-lg [&_h3]:font-medium [&_ul]:list-disc [&_ul]:ps-6 [&_ol]:list-decimal [&_ol]:ps-6 [&_a]:underline [&_p]:my-2",
      },
    },
    onUpdate: ({ editor: e }) => {
      onChange(e.getJSON());
    },
  });

  if (!editor) return <div className="rounded-input border-hairline-strong bg-surface min-h-56 border" />;

  const tools: { label: string; icon: LucideIcon; run: () => void; active: boolean }[] = [
    {
      label: "Heading",
      icon: Heading2,
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      active: editor.isActive("heading", { level: 2 }),
    },
    {
      label: "Sub-heading",
      icon: Heading3,
      run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      active: editor.isActive("heading", { level: 3 }),
    },
    {
      label: "Bold",
      icon: Bold,
      run: () => editor.chain().focus().toggleBold().run(),
      active: editor.isActive("bold"),
    },
    {
      label: "Italic",
      icon: Italic,
      run: () => editor.chain().focus().toggleItalic().run(),
      active: editor.isActive("italic"),
    },
    {
      label: "Bulleted list",
      icon: List,
      run: () => editor.chain().focus().toggleBulletList().run(),
      active: editor.isActive("bulletList"),
    },
    {
      label: "Numbered list",
      icon: ListOrdered,
      run: () => editor.chain().focus().toggleOrderedList().run(),
      active: editor.isActive("orderedList"),
    },
    {
      label: "Link",
      icon: Link2,
      run: () => {
        const prev = editor.getAttributes("link").href as string | undefined;
        const href = window.prompt("Link address (https://…)", prev ?? "https://");
        if (href === null) return;
        if (href === "" || href === "https://") editor.chain().focus().unsetLink().run();
        else if (/^(https:\/\/|mailto:)/.test(href)) editor.chain().focus().setLink({ href }).run();
      },
      active: editor.isActive("link"),
    },
    { label: "Undo", icon: Undo2, run: () => editor.chain().focus().undo().run(), active: false },
    { label: "Redo", icon: Redo2, run: () => editor.chain().focus().redo().run(), active: false },
  ];

  return (
    <div className="rounded-input border-hairline-strong bg-surface focus-within:border-tea-shade border">
      <div
        role="toolbar"
        aria-label={`${label} formatting`}
        className="border-hairline flex flex-wrap gap-0.5 border-b p-1"
      >
        {tools.map((t) => (
          <button
            key={t.label}
            type="button"
            aria-label={t.label}
            aria-pressed={t.active}
            onClick={t.run}
            className={cn(
              "inline-flex size-11 items-center justify-center rounded",
              t.active ? "bg-tea-shade text-mist" : "hover:bg-wash",
            )}
          >
            <t.icon aria-hidden className="size-4" strokeWidth={1.75} />
          </button>
        ))}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
