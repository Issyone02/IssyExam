export type FileType = "pdf" | "docx" | "pptx";

export const TYPE_LABEL: Record<FileType, string> = {
  pdf: "PDF",
  docx: "Word",
  pptx: "PowerPoint",
};

export function fileTypeOf(name: string): FileType | null {
  const match = /\.(pdf|docx|pptx)$/i.exec(name);
  return match ? (match[1].toLowerCase() as FileType) : null;
}

// Keeps only safe characters (and the end of the name, so the extension survives).
export function safeFileName(name: string) {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^\.+/, "");
  return cleaned.slice(-100) || "file";
}

export function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function unitLabel(type: FileType, count: number) {
  const word = type === "pdf" ? "page" : type === "pptx" ? "slide" : "section";
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
