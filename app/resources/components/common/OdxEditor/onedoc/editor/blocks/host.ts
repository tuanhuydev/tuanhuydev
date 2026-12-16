import { createContext, useContext } from "react";

/**
 * Everything the block view needs from its host app. The desktop (Electron) app and a future web
 * build each provide their own; the block view never touches `window.api` or any other platform
 * global itself. Every member is optional and has a safe fallback.
 */
export interface BlocksHost {
  /** Installed font families for the font picker. Omit on web to use a built-in list. */
  getSystemFonts?: () => Promise<string[]>;
}

const BlocksHostContext = createContext<BlocksHost>({});

export const BlocksHostProvider = BlocksHostContext.Provider;

export function useBlocksHost(): BlocksHost {
  return useContext(BlocksHostContext);
}
