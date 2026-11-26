import { Node, mergeAttributes } from "@tiptap/react";
import { isAllowedVideoEmbedSrc } from "@/lib/video-embed";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    videoEmbed: { setVideoEmbed: (src: string) => ReturnType };
    videoFile: { setVideoFile: (src: string) => ReturnType };
  }
}

/** A YouTube / Vimeo player, stored as `<div class="video-embed"><iframe …></div>`. */
export const VideoEmbed = Node.create({
  name: "videoEmbed",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return { src: { default: null } };
  },

  parseHTML() {
    return [
      {
        tag: "div.video-embed",
        getAttrs: (element) => {
          const src = element.querySelector("iframe")?.getAttribute("src") ?? "";
          return isAllowedVideoEmbedSrc(src) ? { src } : false;
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      { class: "video-embed" },
      [
        "iframe",
        mergeAttributes(HTMLAttributes, {
          title: "Video",
          loading: "lazy",
          frameborder: "0",
          allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
          referrerpolicy: "strict-origin-when-cross-origin",
          allowfullscreen: "true",
        }),
      ],
    ];
  },

  addCommands() {
    return {
      setVideoEmbed:
        (src) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { src } }),
    };
  },
});

/** An uploaded video file, played with the browser's own controls. */
export const VideoFile = Node.create({
  name: "videoFile",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return { src: { default: null } };
  },

  parseHTML() {
    return [{ tag: "video[src]", getAttrs: (element) => ({ src: element.getAttribute("src") }) }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "video",
      mergeAttributes(HTMLAttributes, { class: "content-video", controls: "true", preload: "metadata", playsinline: "true" }),
    ];
  },

  addCommands() {
    return {
      setVideoFile:
        (src) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { src } }),
    };
  },
});
