export interface AccessibilityOptions {
  fontSize: number;
  highContrast: boolean;
  underlineLinks: boolean;
  spacing: boolean;
  reduceMotion: boolean;
}

export const DEFAULT_ACCESSIBILITY: AccessibilityOptions = { fontSize: 100, highContrast: false, underlineLinks: false, spacing: false, reduceMotion: false };
const KEY = "tixio-acessibilidade";

export function readAccessibility(): AccessibilityOptions {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return { ...DEFAULT_ACCESSIBILITY, ...JSON.parse(saved) };
    // Chaves usadas pela versão anterior do menu
    return {
      ...DEFAULT_ACCESSIBILITY,
      fontSize: Number(localStorage.getItem("accessibility-fontSize")) || 100,
      highContrast: localStorage.getItem("accessibility-highContrast") === "true",
    };
  } catch {
    return DEFAULT_ACCESSIBILITY;
  }
}

export function applyAccessibility(options: AccessibilityOptions) {
  const root = document.documentElement;
  root.style.fontSize = options.fontSize === 100 ? "" : `${options.fontSize}%`;
  root.toggleAttribute("data-high-contrast", options.highContrast);
  root.toggleAttribute("data-underline-links", options.underlineLinks);
  root.toggleAttribute("data-spacing", options.spacing);
  root.toggleAttribute("data-reduce-motion", options.reduceMotion);
  try {
    localStorage.setItem(KEY, JSON.stringify(options));
  } catch {}
}

/** Roda antes da primeira pintura, para a página não aparecer pequena e depois crescer. */
export const ACCESSIBILITY_SCRIPT = `try{var o=JSON.parse(localStorage.getItem("${KEY}")||"{}"),r=document.documentElement;if(o.fontSize&&o.fontSize!==100)r.style.fontSize=o.fontSize+"%";[["highContrast","high-contrast"],["underlineLinks","underline-links"],["spacing","spacing"],["reduceMotion","reduce-motion"]].forEach(function(p){if(o[p[0]])r.setAttribute("data-"+p[1],"")})}catch(e){}`;
