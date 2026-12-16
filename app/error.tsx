"use client";

import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Log error to error reporting service
    console.error("Application error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4 text-center">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Something went wrong!</h2>
        <p className="text-gray-600 dark:text-gray-400">{error.message || "An unexpected error occurred"}</p>
        {error.digest && <p className="font-mono text-sm text-gray-500 dark:text-gray-500">Error ID: {error.digest}</p>}
        <button
          onClick={reset}
          className="rounded-lg bg-blue-600 px-6 py-2 text-white transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2">
          Try again
        </button>
      </div>
    </div>
  );
}
