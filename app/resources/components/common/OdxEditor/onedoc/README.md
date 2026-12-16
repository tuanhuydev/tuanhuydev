# Vendored from One Doc

The pageless ("blocks") editor, copied from `tuanhuydev/onedoc` at `fe28f95` (`src/renderer/src/editor`, `src/shared`,
`src/main/formats`), reformatted with this repo's Prettier.

Local changes, to re-apply when updating:

- `blocks/commands.ts`, `SlashMenuPlugin.tsx`: added Divider, Mermaid and Ad banner commands.
- `blocks/commands.ts`, `BlockHandlesPlugin.tsx`: removed "Private block". The public posts API returns raw content.
- `content/ClipboardPlugin.tsx`: removed the Electron-only PNG clipboard flavour.
- `blocks/BlocksContentArea.tsx`: added the horizontal rule plugin.
- `blocks/blocks.css`: tokens follow the site's `.dark` class.
