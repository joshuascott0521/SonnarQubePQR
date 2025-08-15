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

export class SvgNode extends DecoratorNode<JSX.Element> {
  __svg: string;


  isInline(): boolean { return true; }
  
  static getType(): string { return "svg-node"; }

  static clone(node: SvgNode): SvgNode {
    return new SvgNode(node.__svg, node.__key);
  }

  constructor(svgMarkup: string, key?: NodeKey) {
    super(key);
    this.__svg = svgMarkup;
  }

  createDOM(): HTMLElement { return document.createElement("span"); }
  updateDOM(): false { return false; }

  decorate(_editor: LexicalEditor, _config: EditorConfig): JSX.Element {
    return (
      <span
        // ⚠️ si el HTML proviene de una fuente no confiable, sanitiza primero
        dangerouslySetInnerHTML={{ __html: this.__svg }}
        style={{ display: "inline-block", maxWidth: "100%" }}
      />
    );
  }

  static importDOM(): DOMConversionMap | null {
    return {
      svg: (_domNode: Node) => {
        const conversion: DOMConversionFn = (node: Node) => {
          const svgEl = node as SVGElement;
          return { node: new SvgNode(svgEl.outerHTML) };
        };
        return { conversion, priority: 3 as const };
      },
    };
  }

  static importJSON(json: any): SvgNode {
    return new SvgNode(json.svg ?? "");
  }

  exportJSON(): any {
    return { type: "svg-node", version: 1, svg: this.__svg };
  }

  exportDOM(): DOMExportOutput {
    const container = document.createElement("span");
    container.innerHTML = this.__svg;
    return { element: container };
  }
}
