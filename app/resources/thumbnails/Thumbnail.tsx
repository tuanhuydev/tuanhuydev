import MatrixThumbnail from "./MatrixThumbnail";
import { postThumbnail, seriesThumbnail } from "./registry";
import type { StoredThumbnail } from "./schema";
import styles from "./thumbnail.module.css";
import Image from "next/image";

interface ThumbnailProps {
  /** The stored field: an image, a scene, or nothing. */
  value?: StoredThumbnail;
  /** Lazily builds the code scene, used when nothing is stored. */
  fallback: () => Parameters<typeof MatrixThumbnail>[0]["spec"];
  className?: string;
  /** For an image: its rendered width, for responsive loading. */
  sizes?: string;
}

/**
 * The one place that decides what a thumbnail shows: a stored scene plays as the glyph matrix, a stored URL
 * shows as an image in the same frame, and with neither the hand-made or generated code scene plays.
 * Decorative either way: the card or page around it carries the title.
 */
export default function Thumbnail({
  value,
  fallback,
  className,
  sizes = "(max-width: 639px) 100vw, 400px",
}: ThumbnailProps) {
  if (value?.type === "image") {
    return (
      <div className={`${styles.frame} ${className ?? ""}`} aria-hidden="true">
        <Image
          src={value.url}
          alt=""
          fill
          sizes={sizes}
          className={styles.image}
          // next/image optimises https and same-site images only.
          unoptimized={!/^https:\/\//i.test(value.url) && !value.url.startsWith("/")}
        />
      </div>
    );
  }
  return <MatrixThumbnail spec={value?.type === "scene" ? value.scene : fallback()} className={className} />;
}

export function PostThumbnail({
  post,
  className,
  sizes,
}: {
  post: { slug: string; title: string; thumbnail?: StoredThumbnail };
  className?: string;
  sizes?: string;
}) {
  return (
    <Thumbnail
      value={post.thumbnail}
      fallback={() => postThumbnail(post.slug, post.title)}
      className={className}
      sizes={sizes}
    />
  );
}

export function SeriesThumbnail({
  series,
  className,
  sizes,
}: {
  series: { slug: string; name: string; thumbnail?: StoredThumbnail };
  className?: string;
  sizes?: string;
}) {
  return (
    <Thumbnail
      value={series.thumbnail}
      fallback={() => seriesThumbnail(series.slug, series.name)}
      className={className}
      sizes={sizes}
    />
  );
}
