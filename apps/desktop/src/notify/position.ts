export type NoticePosition = "top-right" | "bottom-right" | "top-center" | "bottom-center";

/** Where notices appear for a window width (T18): wide → top-right, medium → bottom-right, etc. */
export function positionForWidth(width: number): NoticePosition {
  if (width >= 1280) return "top-right";
  if (width >= 1024) return "bottom-right";
  if (width >= 640) return "top-center";
  return "bottom-center";
}
