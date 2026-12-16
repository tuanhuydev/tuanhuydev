"use client";

import { TriangleAlert } from "lucide-react";
import styles from "./ErrorBoundary.module.css";
import { Component, ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

/**
 * Error Boundary component for catching and handling React errors
 * Useful for wrapping lazy-loaded components and preventing app-wide crashes
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log error to console in development
    if (process.env.NODE_ENV === "development") {
      console.error("ErrorBoundary caught an error:", error, errorInfo);
    }

    // Call optional error handler
    this.props.onError?.(error, errorInfo);

    // You can also log to an error reporting service here
    // e.g., Sentry, LogRocket, etc.
  }

  render() {
    if (this.state.hasError) {
      // Custom fallback UI or default error message
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className={styles.wrap}>
          <div className={styles.iconWrap}>
            <TriangleAlert className={styles.icon} aria-hidden="true" />
          </div>
          <h3 className={styles.title}>Something went wrong</h3>
          <p className={styles.description}>We&apos;re sorry for the inconvenience. Please try refreshing the page.</p>
          {process.env.NODE_ENV === "development" && this.state.error && (
            <details className={styles.details}>
              <summary className={styles.summary}>Error details (dev only)</summary>
              <pre className={styles.pre}>{this.state.error.toString()}</pre>
            </details>
          )}
          <button
            onClick={() => typeof window !== "undefined" && window.location.reload()}
            className={styles.reloadButton}>
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
