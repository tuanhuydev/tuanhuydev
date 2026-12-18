import MatrixThumbnail from "../../thumbnails/MatrixThumbnail";
import { postThumbnail } from "../../thumbnails/registry";
import styles from "./PublicPostCard.module.css";
import type { Post } from "@app/resources/types/post.types";
import { format } from "date-fns";
import Link from "next/link";

export interface PublicPostCardProps {
  post: Post;
  /** Optional category name shown as a badge above the title. */
  category?: string | null;
  /** CSS transition-delay value for staggered fade-in animations (e.g. "0.08s"). */
  transitionDelay?: string;
  /** Extra class names forwarded to the root element (e.g. scroll-fade class). */
  className?: string;
}

export default function PublicPostCard({ post, category, transitionDelay, className }: PublicPostCardProps) {
  const date = new Date(post.publishedAt || post.createdAt);
  const dateLabel = (
    <time className={styles.date} dateTime={date.toISOString()}>
      {format(date, "MMM dd, yyyy")}
    </time>
  );

  return (
    <Link
      href={`/posts/${post.slug}`}
      className={`${styles.card}${className ? ` ${className}` : ""}`}
      style={transitionDelay ? { transitionDelay } : undefined}
      // The title alone names the link; the date and arrow would otherwise run into it ("Jul 17, 2025I become…↗").
      aria-label={post.title}>
      <MatrixThumbnail spec={postThumbnail(post.slug, post.title)} className={styles.thumb} />
      {category ? (
        <div className={styles.meta}>
          <span className={styles.category}>{category}</span>
          {dateLabel}
        </div>
      ) : (
        dateLabel
      )}
      <p className={styles.title}>{post.title}</p>
      <span className={styles.arrow} aria-hidden="true">
        ↗
      </span>
    </Link>
  );
}
