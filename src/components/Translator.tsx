"use client";

import { useEffect } from "react";
import { readPreferences } from "@/utils/preferences";

const ATTRIBUTES = ["placeholder", "aria-label", "title"];
const IGNORED = "script, style, code, textarea, [translate='no']";

/** Traduz a interface no navegador. Textos escritos pelos organizadores ficam como foram escritos. */
export function Translator() {
  useEffect(() => {
    const { language } = readPreferences();
    if (language === "pt-BR") return;
    let observer: MutationObserver | undefined;
    let cancelled = false;

    import("@/i18n/dictionary").then(({ DICTIONARY }) => {
      if (cancelled) return;
      const column = language === "en-US" ? 1 : 2;
      const words = new Map(DICTIONARY.trim().split("\n").map((line) => {
        const parts = line.split("|");
        return [parts[0], parts[column]] as const;
      }));
      // Aceita também "3 disponíveis", com o número na frente
      const translate = (text: string) => {
        const [, before, number, content, after] = text.match(/^(\s*)(\d+ )?([\s\S]*?)(\s*)$/)!;
        const found = words.get(content);
        return found ? before + (number ?? "") + found + after : text;
      };
      const visitText = (node: Text) => {
        const parent = node.parentElement;
        // Opção sem "value" usa o próprio texto como valor, então não pode mudar
        if (!parent || parent.closest(IGNORED) || (parent instanceof HTMLOptionElement && !parent.hasAttribute("value"))) return;
        const next = translate(node.data);
        if (next !== node.data) node.data = next;
      };
      const visitAttributes = (element: Element) => {
        for (const name of ATTRIBUTES) {
          const value = element.getAttribute(name);
          const next = value && translate(value);
          if (next && next !== value) element.setAttribute(name, next);
        }
      };
      const visit = (root: Node) => {
        if (root instanceof Text) return visitText(root);
        if (!(root instanceof Element)) return;
        visitAttributes(root);
        root.querySelectorAll("[placeholder], [aria-label], [title]").forEach(visitAttributes);
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) visitText(walker.currentNode as Text);
      };

      visit(document.body);
      observer = new MutationObserver((changes) => {
        for (const change of changes) {
          if (change.type === "childList") change.addedNodes.forEach(visit);
          else if (change.type === "attributes") visitAttributes(change.target as Element);
          else visitText(change.target as Text);
        }
      });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, []);
  return null;
}
