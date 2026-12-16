// Single source of truth for the printed page: US Letter with 1in margins.
// Shared by the Word exporter, the PDF engine and the editor's paged view so
// every one of them breaks pages at the same place.
export const PX_PER_INCH = 96;
export const DXA_PER_INCH = 1440;

// Body line spacing, shared by the editor, the PDF engine and Word (240 DXA = 1 line).
export const LINE_HEIGHT = 1.4;
export const LINE_SPACING_DXA = Math.round(LINE_HEIGHT * 240);

export const PAGE_WIDTH_PX = 816; // 8.5in
export const PAGE_HEIGHT_PX = 1056; // 11in
export const MARGIN_PX = 96; // 1in
export const TEXT_WIDTH_PX = PAGE_WIDTH_PX - 2 * MARGIN_PX; // 6.5in = 624
export const TEXT_HEIGHT_PX = PAGE_HEIGHT_PX - 2 * MARGIN_PX; // 9in = 864

export const PAGE_WIDTH_DXA = 12240;
export const PAGE_HEIGHT_DXA = 15840;
export const MARGIN_DXA = 1440;
export const TEXT_WIDTH_DXA = PAGE_WIDTH_DXA - 2 * MARGIN_DXA; // 9360

/** Scale a picture down (never up) so it fits inside the text area of one page. */
export function fitToPage(width: number, height: number): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: TEXT_WIDTH_PX, height: TEXT_WIDTH_PX };
  const scale = Math.min(1, TEXT_WIDTH_PX / width, TEXT_HEIGHT_PX / height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
