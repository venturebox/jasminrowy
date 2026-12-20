'use client';

import LinkExtension from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Redo2,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
} from 'lucide-react';
import { useEffect, useState } from 'react';

interface WysiwygEditorProps {
  value: string;
  onChange: (html: string) => void;
  ariaLabel?: string;
}

export function WysiwygEditor({ value, onChange, ariaLabel }: WysiwygEditorProps) {
  const [linkBarOpen, setLinkBarOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Underline,
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: {
          rel: 'noopener noreferrer',
        },
      }),
    ],
    content: value,
    editorProps: {
      attributes: {
        'aria-label': ariaLabel ?? 'Edytor treści',
        class:
          'min-h-[380px] px-5 py-4 text-sm leading-relaxed text-stone-800 focus:outline-none [&_a]:font-medium [&_a]:text-emerald-800 [&_a]:underline [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-stone-900 first:[&_h2]:mt-0 [&_h3]:mt-4 [&_h3]:mb-1.5 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-stone-900 [&_li]:my-0.5 [&_ol]:my-2.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2.5 [&_strong]:font-semibold [&_ul]:my-2.5 [&_ul]:list-disc [&_ul]:pl-5',
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      onChange(currentEditor.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (editor.getHTML() !== value) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <div className="min-h-[430px] rounded-xl border border-stone-200 bg-stone-50/50 p-4 text-xs text-stone-400">
        Ładowanie edytora...
      </div>
    );
  }

  const openLinkInput = () => {
    const previousUrl = (editor.getAttributes('link').href as string | undefined) ?? '';
    setLinkUrl(previousUrl);
    setLinkBarOpen((prev) => !prev);
  };

  const applyLink = () => {
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
    }
    setLinkBarOpen(false);
    setLinkUrl('');
  };

  const btnClass = (active: boolean) =>
    `inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-xs font-medium transition ${
      active
        ? 'bg-emerald-800 text-white'
        : 'text-stone-700 hover:bg-stone-200/70 hover:text-stone-950'
    }`;

  return (
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
      <div
        role="toolbar"
        aria-label="Narzędzia formatowania"
        className="flex flex-wrap items-center gap-1 border-b border-stone-200 bg-stone-50 px-3 py-2"
      >
        <button
          type="button"
          onClick={() => editor.chain().focus().setParagraph().run()}
          className={btnClass(editor.isActive('paragraph'))}
          title="Zwykły akapit"
        >
          <Pilcrow className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={btnClass(editor.isActive('heading', { level: 2 }))}
          title="Nagłówek sekcji (H2)"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={btnClass(editor.isActive('heading', { level: 3 }))}
          title="Podtytuł (H3)"
        >
          <Heading3 className="h-3.5 w-3.5" />
        </button>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-stone-200" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btnClass(editor.isActive('bold'))}
          title="Pogrubienie"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btnClass(editor.isActive('italic'))}
          title="Kursywa"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={btnClass(editor.isActive('underline'))}
          title="Podkreślenie"
        >
          <UnderlineIcon className="h-3.5 w-3.5" />
        </button>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-stone-200" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btnClass(editor.isActive('bulletList'))}
          title="Lista punktowana"
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btnClass(editor.isActive('orderedList'))}
          title="Lista numerowana"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-stone-200" />

        <button
          type="button"
          onClick={openLinkInput}
          className={btnClass(editor.isActive('link') || linkBarOpen)}
          title="Dodaj lub edytuj link"
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>
        {editor.isActive('link') && (
          <button
            type="button"
            onClick={() => editor.chain().focus().unsetLink().run()}
            className={btnClass(false)}
            title="Usuń link"
          >
            <Unlink className="h-3.5 w-3.5" />
          </button>
        )}

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-stone-200" />

        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          className={`${btnClass(false)} disabled:opacity-40`}
          title="Cofnij"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          className={`${btnClass(false)} disabled:opacity-40`}
          title="Ponów"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {linkBarOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 bg-stone-50/70 px-3 py-2">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyLink();
              }
            }}
            placeholder="https://... lub mailto:rezerwacje@jasminrowy.pl"
            className="h-8 min-w-[220px] flex-1 rounded-md border border-stone-300 bg-white px-2.5 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none"
          />
          <button
            type="button"
            onClick={applyLink}
            className="h-8 rounded-md bg-emerald-700 px-3 text-xs font-medium text-white hover:bg-emerald-800"
          >
            Zastosuj
          </button>
          <button
            type="button"
            onClick={() => setLinkBarOpen(false)}
            className="h-8 rounded-md border border-stone-300 bg-white px-2.5 text-xs font-medium text-stone-600 hover:bg-stone-100"
          >
            Anuluj
          </button>
        </div>
      )}

      <EditorContent editor={editor} />
    </div>
  );
}
