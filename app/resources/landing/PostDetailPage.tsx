import { ArrowLeft } from "lucide-react";
import MarkdownRenderer from "../components/content/MarkdownRenderer";
import PublicPostCard from "../components/content/PublicPostCard";
import MatrixThumbnail from "../thumbnails/MatrixThumbnail";
import { postThumbnail } from "../thumbnails/registry";
import ArticleToc, { type ArticleTocItem } from "./components/ArticleToc/ArticleToc";
import { PostObservers } from "./components/PostObservers";
import SiteFooter from "./components/SiteFooter";
import SiteNav from "./components/SiteNav/SiteNav";
import styles from "./post.module.css";
import { toOdx, toPlainMarkdown } from "@lib/utils/content";
import { readingTime } from "@lib/utils/helper";
import { CategoryJSON } from "@server/models/category.model";
import { PostJSON } from "@server/models/post.model";
import { SeriesJSON } from "@server/models/series.model";
import "@tuanhuydev/odx-render/styles.css";
import { extractToc } from "@tuanhuydev/odx-render";
import { format } from "date-fns";
import Link from "next/link";

interface PostDetailPageProps {
  post: PostJSON;
  category?: CategoryJSON | null;
  series?: SeriesJSON | null;
  relatedPosts?: PostJSON[];
}

export default function PostDetailPage({ post, category, series, relatedPosts = [] }: PostDetailPageProps) {
  const date = new Date(post.publishedAt || post.createdAt);
  const formattedDate = format(date, "MMMM d, yyyy");
  const updatedDate = format(new Date(post.updatedAt), "MMM d, yyyy");
  const minutes = readingTime(toPlainMarkdown(post.content));
  const categoryLabel = category?.name ?? "Technology";
  // Posts use h1, h2 or h3 as their top level. Render it as h2 (the title is the page's one h1) and list it
  // with the level below it.
  const headings = extractToc(toOdx(post.content), { stripPrivate: true }).filter((item) => item.text);
  const topLevel = headings.length ? Math.min(...headings.map((item) => item.level)) : 2;
  const headingOffset = 2 - topLevel;
  const tocItems: ArticleTocItem[] = headings
    .filter((item) => item.level <= topLevel + 1)
    .map((item) => ({ id: item.id, text: item.text, depth: item.level - topLevel }));
  const showToc = tocItems.length >= 3;

  return (
    <div className={styles.page}>
      <PostObservers />

      <SiteNav current="posts" />

      <main id="main">
        <article className={styles.article}>
          {/* ── HEADER ── */}
          <header className={styles.postHeader}>
            <div className={styles.postTitleWrap}>
              <Link className={styles.backLink} href="/posts">
                <ArrowLeft size={14} className={styles.textIcon} aria-hidden="true" /> Back to posts
              </Link>
              {series && (
                <Link className={styles.seriesChip} href={`/posts?series=${series.slug}`}>
                  Part of <strong>{series.name}</strong>
                </Link>
              )}
              <div className={styles.postMeta}>
                {category ? (
                  <Link className={styles.tagChip} href={`/posts?category=${category.slug}`}>
                    {categoryLabel}
                  </Link>
                ) : (
                  <span className={styles.tagChip}>{categoryLabel}</span>
                )}
                <time className={styles.metaText} dateTime={date.toISOString()}>
                  {formattedDate}
                </time>
                <span className={styles.metaDot} aria-hidden="true" />
                <span className={styles.metaText}>{minutes}</span>
              </div>
              <h1 className={styles.postTitle}>{post.title}</h1>
              <MatrixThumbnail spec={postThumbnail(post.slug, post.title)} className={styles.banner} />
            </div>
          </header>

          {/* ── PROSE BODY ── */}
          <div className={`${styles.body} ${showToc ? styles.bodyWithToc : ""}`}>
            {showToc && (
              <div className={styles.tocSlot}>
                <ArticleToc items={tocItems} />
              </div>
            )}
            <div className={`${styles.prose} ${styles.fade}`}>
              <MarkdownRenderer content={post.content} headingOffset={headingOffset} />
            </div>
          </div>

          {/* ── AUTHOR ── */}
          <div className={`${styles.author} ${styles.fade}`}>
            <div className={styles.authorAvatar}>H</div>
            <div className={styles.authorInfo}>
              <div className={styles.authorName}>Huy Nguyen Tuan</div>
              <div className={styles.authorSub}>
                Senior Software Engineer · Last updated{" "}
                <time dateTime={new Date(post.updatedAt).toISOString()}>{updatedDate}</time>
              </div>
            </div>
          </div>

          {/* ── SUGGESTED POSTS ── */}
          {relatedPosts.length > 0 && (
            <div className={`${styles.suggestedWrap} ${styles.fade}`}>
              <p className={styles.suggestedLabel}>Keep reading</p>
              <div className={styles.suggestedGrid}>
                {relatedPosts.map((relatedPost) => (
                  <PublicPostCard key={relatedPost.slug} post={relatedPost} />
                ))}
              </div>
            </div>
          )}
        </article>
      </main>

      {/* ── FOOTER ── */}
      <SiteFooter />
    </div>
  );
}
