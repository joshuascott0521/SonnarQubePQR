import type { JSX } from "react";
import {
  DecoratorNode,
  type EditorConfig,
  type LexicalEditor,
  type NodeKey,
  type DOMConversionMap,
  type DOMConversionFn,
  type DOMExportOutput,
} from "lexical";

export type ImagePayload = {
  src: string;
  altText?: string;
  width?: number | string;
  height?: number | string;
};

export class ImageNode extends DecoratorNode<JSX.Element> {
  __src: string;
  __altText: string;
  __width?: number | string;
  __height?: number | string;

  isInline(): boolean { return true; }

  static getType(): string {
    return "image";
  }

  static clone(node: ImageNode): ImageNode {
    return new ImageNode(
      {
        src: node.__src,
        altText: node.__altText,
        width: node.__width,
        height: node.__height,
      },
      node.__key
    );
  }

  constructor(
    { src, altText = "", width, height }: ImagePayload,
    key?: NodeKey
  ) {
    super(key);
    this.__src = src;
    this.__altText = altText;
    this.__width = width;
    this.__height = height;
  }

  createDOM(): HTMLElement {
    return document.createElement("span");
  }

  updateDOM(): false {
    return false;
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): JSX.Element {
    return (
      <img
        src={this.__src}
        alt={this.__altText}
        style={{ maxWidth: "100%", height: "auto" }}
        width={typeof this.__width === "number" ? this.__width : undefined}
        height={typeof this.__height === "number" ? this.__height : undefined}
      />
    );
  }

  /** === Importación desde HTML === */
  static importDOM(): DOMConversionMap | null {
    return {
      img: (domNode: Node) => {
        if (domNode instanceof HTMLImageElement) {
          const conversion: DOMConversionFn = (node: Node) => {
            const img = node as HTMLImageElement;
            return {
              node: $createImageNode({
                src: img.src,
                altText: img.alt || "",
                width: img.getAttribute("width") ?? undefined,
                height: img.getAttribute("height") ?? undefined,
              }),
            };
          };
          return {
            conversion,
            priority: 2 as const, // <- literal para 0|1|2|3|4
          };
        }
        return null;
      },
    };
  }

  static importJSON(serializedNode: any): ImageNode {
    return new ImageNode({
      src: serializedNode.src,
      altText: serializedNode.altText || "",
      width: serializedNode.width,
      height: serializedNode.height,
    });
  }

  exportJSON(): any {
    return {
      type: "image",
      version: 1,
      src: this.__src,
      altText: this.__altText,
      width: this.__width,
      height: this.__height,
    };
  }

  exportDOM(): DOMExportOutput {
    const img = document.createElement("img");
    img.setAttribute("src", this.__src);
    if (this.__altText) img.setAttribute("alt", this.__altText);
    if (this.__width) img.setAttribute("width", String(this.__width));
    if (this.__height) img.setAttribute("height", String(this.__height));
    return { element: img };
  }
}

/** Factory */
export function $createImageNode(payload: ImagePayload): ImageNode {
  return new ImageNode(payload);
}

export function $isImageNode(node: unknown): node is ImageNode {
  return node instanceof ImageNode;
}
