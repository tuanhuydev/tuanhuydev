import { Suspense } from "react";
import Loader from "@resources/components/common/Loader";
import { connection } from "next/server";
import styles from "./home.module.css";
import { seoChecks } from "@lib/meta/checks";
import { Card, CardContent, CardHeader } from "@resources/components/common/Card";
import PageContainer from "@resources/components/features/Dashboard/PageContainer";
import { metaService } from "@server/services/MetaService";
import { postService } from "@server/services/PostService";
import { seriesService } from "@server/services/SeriesService";
import { format } from "date-fns";
import { CircleAlert, CircleCheck } from "lucide-react";
import Link from "next/link";

async function Content() {
  // Always current: rendered per request.
  await connection();
  const [posts, series, settings] = await Promise.all([
    postService.getAllPosts(),
    seriesService.getAllSeries(),
    metaService.getSettings(),
  ]);
  const published = posts.filter((post) => post.publishedAt);
  const checks = seoChecks(settings, published);
  const passed = checks.filter((check) => check.ok).length;

  return (
    <>
      <div className={styles.grid}>
        <Card>
          <CardHeader>
            <h2 className={styles.title}>Posts</h2>
          </CardHeader>
          <CardContent>
            <p className={styles.figure}>{posts.length}</p>
            <p className={styles.sub}>
              {published.length} published · {posts.length - published.length} drafts
            </p>
            <ul className={styles.list}>
              {posts.slice(0, 5).map((post) => (
                <li key={post._id}>
                  <Link href={`/dashboard/posts/${post._id}`}>{post.title}</Link>
                  <span className={styles.meta}>
                    {post.publishedAt ? format(new Date(post.publishedAt), "d MMM yyyy") : "draft"}
                  </span>
                </li>
              ))}
            </ul>
            <Link className={styles.more} href="/dashboard/posts">
              All posts
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className={styles.title}>Series</h2>
          </CardHeader>
          <CardContent>
            <p className={styles.figure}>{series.length}</p>
            <ul className={styles.list}>
              {series.slice(0, 5).map((item) => (
                <li key={item._id}>
                  <Link href={`/dashboard/series/${item._id}`}>{item.name}</Link>
                  <span className={styles.meta}>{posts.filter((post) => post.seriesId === item._id).length} posts</span>
                </li>
              ))}
            </ul>
            <Link className={styles.more} href="/dashboard/series">
              All series
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className={styles.title}>SEO status</h2>
          </CardHeader>
          <CardContent>
            <p className={styles.figure}>
              {passed}/{checks.length}
            </p>
            <p className={styles.sub}>checks passing</p>
            <ul className={styles.list}>
              {checks.map((check) => (
                <li key={check.label} className={styles.check}>
                  {check.ok ? (
                    <CircleCheck className={styles.ok} aria-label="Passing" />
                  ) : (
                    <CircleAlert className={styles.warn} aria-label="Needs attention" />
                  )}
                  <span>
                    {check.label}
                    <span className={styles.detail}>{check.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
            <Link className={styles.more} href="/dashboard/seo">
              Edit SEO settings
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <PageContainer title="Home">
      <Suspense fallback={<Loader />}>
        <Content />
      </Suspense>
    </PageContainer>
  );
}
