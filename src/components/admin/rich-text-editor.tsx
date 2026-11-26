"use client";

import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  Film,
  GalleryHorizontal,
  ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Loader2,
  MonitorPlay,
} from "lucide-react";

import { uploadImage, uploadVideo } from "@/app/admin/upload-action";
import { MAX_IMAGE_SIZE_BYTES, MAX_VIDEO_SIZE_BYTES, formatFileSize, UPLOAD_NETWORK_ERROR } from "@/lib/upload-limits";
import { toVideoEmbedUrl } from "@/lib/video-embed";
import { FormField } from "@/components/admin/ui/form-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin/ui/select";
import { Toggle } from "@/components/admin/ui/toggle";
import { Carousel } from "@/components/admin/carousel-extension";
import { VideoEmbed, VideoFile } from "@/components/admin/video-extensions";

const HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const;

function Toolbar({
  editor,
  onInsertImageClick,
  imagePending,
  allowImage,
  onInsertVideoLinkClick,
  onUploadVideoClick,
  videoPending,
  allowVideo,
}: {
  editor: Editor | null;
  onInsertImageClick: () => void;
  imagePending: boolean;
  allowImage: boolean;
  onInsertVideoLinkClick: () => void;
  onUploadVideoClick: () => void;
  videoPending: boolean;
  allowVideo: boolean;
}) {
  if (!editor) return null;
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-border p-1.5">
      <Toggle
        size="sm"
        aria-label="Bold"
        pressed={editor.isActive("bold")}
        onPressedChange={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="size-4" />
      </Toggle>
      <Toggle
        size="sm"
        aria-label="Italic"
        pressed={editor.isActive("italic")}
        onPressedChange={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="size-4" />
      </Toggle>
      <Select
        value={String(HEADING_LEVELS.find((level) => editor.isActive("heading", { level })) ?? "paragraph")}
        onValueChange={(value) => {
          if (value === "paragraph") {
            editor.chain().focus().setParagraph().run();
          } else {
            editor.chain().focus().toggleHeading({ level: Number(value) as (typeof HEADING_LEVELS)[number] }).run();
          }
        }}
      >
        <SelectTrigger size="sm" className="w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="paragraph">Paragraph</SelectItem>
          {HEADING_LEVELS.map((level) => (
            <SelectItem key={level} value={String(level)}>
              Heading {level}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {(
        [
          ["left", AlignLeft, "Align left"],
          ["center", AlignCenter, "Align center"],
          ["right", AlignRight, "Align right"],
          ["justify", AlignJustify, "Justify"],
        ] as const
      ).map(([align, Icon, label]) => (
        <Toggle
          key={align}
          size="sm"
          aria-label={label}
          pressed={editor.isActive({ textAlign: align })}
          onPressedChange={() => editor.chain().focus().setTextAlign(align).run()}
        >
          <Icon className="size-4" />
        </Toggle>
      ))}
      <Toggle
        size="sm"
        aria-label="Bullet list"
        pressed={editor.isActive("bulletList")}
        onPressedChange={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List className="size-4" />
      </Toggle>
      <Toggle
        size="sm"
        aria-label="Numbered list"
        pressed={editor.isActive("orderedList")}
        onPressedChange={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered className="size-4" />
      </Toggle>
      <Toggle
        size="sm"
        aria-label="Link"
        pressed={editor.isActive("link")}
        onPressedChange={() => {
          const url = window.prompt("Link URL:", editor.getAttributes("link").href ?? "https://");
          if (url === null) return;
          if (url === "") {
            editor.chain().focus().unsetLink().run();
          } else {
            editor.chain().focus().setLink({ href: url }).run();
          }
        }}
      >
        <LinkIcon className="size-4" />
      </Toggle>
      {allowImage && (
        <Toggle size="sm" aria-label="Insert image" onPressedChange={onInsertImageClick}>
          {imagePending ? <Loader2 className="size-4 animate-spin" /> : <ImageIcon className="size-4" />}
        </Toggle>
      )}
      {allowImage && (
        <Toggle
          size="sm"
          aria-label="Insert carousel"
          onPressedChange={() => editor.chain().focus().insertContent({ type: "carousel", attrs: { images: [] } }).run()}
        >
          <GalleryHorizontal className="size-4" />
        </Toggle>
      )}
      {allowVideo && (
        <Toggle
          size="sm"
          aria-label="Embed YouTube / Vimeo video"
          title="Embed YouTube / Vimeo video"
          onPressedChange={onInsertVideoLinkClick}
        >
          <MonitorPlay className="size-4" />
        </Toggle>
      )}
      {allowVideo && (
        <Toggle
          size="sm"
          aria-label="Upload video"
          title="Upload video (MP4, WEBM, MOV — max 100MB)"
          onPressedChange={onUploadVideoClick}
        >
          {videoPending ? <Loader2 className="size-4 animate-spin" /> : <Film className="size-4" />}
        </Toggle>
      )}
      <Toggle
        size="sm"
        aria-label="Clear formatting"
        onPressedChange={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
      >
        <Eraser className="size-4" />
      </Toggle>
    </div>
  );
}

export function RichTextEditor({
  name,
  defaultValue,
  label,
  allowImage = true,
  allowVideo = allowImage,
}: {
  name: string;
  defaultValue?: string | null;
  label?: string;
  allowImage?: boolean;
  allowVideo?: boolean;
}) {
  const [html, setHtml] = useState(defaultValue ?? "");
  const [imagePending, setImagePending] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [videoPending, setVideoPending] = useState(false);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        link: false,
        heading: { levels: [1, 2, 3, 4, 5, 6] },
      }),
      Link.configure({ openOnClick: false, autolink: true }),
      // `defaultAlignment: "inherit"` is deliberate: text with no alignment of its own emits no
      // style and keeps inheriting from the section (unchanged from before), while every toolbar
      // button — including "left" — writes an explicit style that overrides the section's own
      // alignment. With Tiptap's default of "left" the left button would emit nothing and stay
      // centred inside centred sections.
      TextAlign.configure({ types: ["heading", "paragraph"], defaultAlignment: "inherit" }),
      ...(allowImage ? [Image.configure({ HTMLAttributes: { class: "rounded-image w-full h-auto" } }), Carousel] : []),
      ...(allowVideo ? [VideoEmbed, VideoFile] : []),
    ],
    content: defaultValue ?? "",
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "prose prose-sm rich-text-editor max-w-none min-h-[120px] px-3 py-2 focus:outline-none",
      },
    },
    onUpdate: ({ editor }) => setHtml(editor.getHTML()),
  });

  useEffect(() => {
    if (editor && defaultValue !== undefined && editor.getHTML() !== defaultValue) {
      editor.commands.setContent(defaultValue ?? "");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing to an external editor's imperative state, not something a key/render-time adjustment can express
      setHtml(defaultValue ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultValue]);

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editor) return;
    setImageError(null);
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setImageError(`File is ${formatFileSize(file.size)} — maximum allowed size is ${formatFileSize(MAX_IMAGE_SIZE_BYTES)}.`);
      return;
    }
    setImagePending(true);
    const fd = new FormData();
    fd.set("file", file);
    try {
      const result = await uploadImage(fd);
      if (result.error) {
        setImageError(result.error);
      } else if (result.url) {
        editor.chain().focus().setImage({ src: result.url }).run();
        setHtml(editor.getHTML());
      }
    } catch {
      setImageError(UPLOAD_NETWORK_ERROR);
    } finally {
      setImagePending(false);
    }
  }

  function handleInsertVideoLink() {
    if (!editor) return;
    const input = window.prompt("YouTube or Vimeo link:", "https://");
    if (!input || input === "https://") return;
    setImageError(null);
    const src = toVideoEmbedUrl(input);
    if (!src) {
      setImageError("That link isn't a recognised YouTube or Vimeo video.");
      return;
    }
    editor.chain().focus().setVideoEmbed(src).run();
    setHtml(editor.getHTML());
  }

  async function handleVideoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editor) return;
    setImageError(null);
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      setImageError(`File is ${formatFileSize(file.size)} — maximum allowed size is ${formatFileSize(MAX_VIDEO_SIZE_BYTES)}.`);
      return;
    }
    setVideoPending(true);
    const fd = new FormData();
    fd.set("file", file);
    try {
      const result = await uploadVideo(fd);
      if (result.error) {
        setImageError(result.error);
      } else if (result.url) {
        editor.chain().focus().setVideoFile(result.url).run();
        setHtml(editor.getHTML());
      }
    } catch {
      setImageError(UPLOAD_NETWORK_ERROR);
    } finally {
      setVideoPending(false);
    }
  }

  const body = (
    <>
      <div className="rounded-lg border border-input">
        <Toolbar
          editor={editor}
          imagePending={imagePending}
          allowImage={allowImage}
          onInsertImageClick={() => fileInputRef.current?.click()}
          allowVideo={allowVideo}
          videoPending={videoPending}
          onInsertVideoLinkClick={handleInsertVideoLink}
          onUploadVideoClick={() => videoInputRef.current?.click()}
        />
        <EditorContent editor={editor} />
      </div>
      {allowImage && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
          className="sr-only"
          onChange={handleFileSelected}
        />
      )}
      {allowVideo && (
        <input
          ref={videoInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          className="sr-only"
          onChange={handleVideoSelected}
        />
      )}
      {imageError && <p className="text-xs text-destructive">{imageError}</p>}
      <input type="hidden" name={name} value={html} />
    </>
  );

  return label ? <FormField label={label}>{body}</FormField> : <div className="flex flex-col gap-1.5">{body}</div>;
}
