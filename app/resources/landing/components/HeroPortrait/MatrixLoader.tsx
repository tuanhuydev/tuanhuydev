"use client";

import dynamic from "next/dynamic";

// Client-only, split into its own chunk so the hero photo (LCP) never waits on it.
const MatrixCanvas = dynamic(() => import("./MatrixCanvas"), { ssr: false });

export default function MatrixLoader() {
  return <MatrixCanvas />;
}
