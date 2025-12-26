import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";

type Props = {
  valueHtml: string;
  onChange: (next: { html: string; text: string }) => void;
};

export function RichEditor({ valueHtml, onChange }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: "Write your message...",
      }),
    ],
    content: valueHtml || "",
    editorProps: {
      attributes: {
        class:
          "min-h-[240px] max-h-[420px] overflow-auto rounded-lg border border-zinc-700/60 bg-zinc-950/30 px-3 py-2 text-left text-sm leading-6 focus:outline-none",
      },
    },
    onUpdate({ editor }) {
      onChange({ html: editor.getHTML(), text: editor.getText() });
    },
  });

  // If valueHtml changes externally (e.g. Clear), update editor.
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if (valueHtml !== current)
      editor.commands.setContent(valueHtml || "", { emitUpdate: false });
  }, [editor, valueHtml]);

  if (!editor) return null;

  const Btn = (props: {
    label: string;
    active?: boolean;
    onClick: () => void;
  }) => (
    <button
      type="button"
      className={[
        "rounded-md border px-2 py-1 text-xs",
        props.active
          ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200"
          : "border-zinc-700/60 bg-zinc-900/30 text-zinc-200 hover:bg-zinc-900/50",
      ].join(" ")}
      onClick={props.onClick}
    >
      {props.label}
    </button>
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Btn
          label="B"
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        />
        <Btn
          label="I"
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        />
        <Btn
          label="S"
          active={editor.isActive("strike")}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        />
        <Btn
          label="H2"
          active={editor.isActive("heading", { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        />
        <Btn
          label="• List"
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        />
        <Btn
          label="1. List"
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        />
        <Btn
          label="Quote"
          active={editor.isActive("blockquote")}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        />
        <Btn
          label="Code"
          active={editor.isActive("code")}
          onClick={() => editor.chain().focus().toggleCode().run()}
        />
        <Btn label="Clear" onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()} />
      </div>

      <EditorContent editor={editor} />
    </div>
  );
}


