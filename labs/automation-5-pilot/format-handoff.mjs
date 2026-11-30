import { normalizeLabel } from "./normalize-label.mjs";

export function formatHandoff(value) {
  return `Ready: ${normalizeLabel(value) || "Untitled"}`;
}
