import SiteFooter from "@resources/landing/components/SiteFooter";
import SiteNav from "@resources/landing/components/SiteNav/SiteNav";
import styles from "@resources/landing/subpage.module.css";
import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  description: "This page doesn't exist. Head back home or browse the posts.",
};

export default function NotFound() {
  return (
    <div className={styles.page}>
      <SiteNav />
      <main id="main">
        <header className={styles.pageHeader}>
          <p className={styles.eyebrow}>404</p>
          <h1 className={styles.pageTitle}>This page doesn&apos;t exist.</h1>
          <p className={styles.pageSub}>
            The link may be old or mistyped. The posts are the best place to pick up from.
          </p>
          <div className={styles.anchorNav}>
            <Link className={styles.anchorLink} href="/posts">
              Browse posts
            </Link>
            <Link className={styles.anchorLink} href="/">
              Go home
            </Link>
          </div>
        </header>
      </main>
      <SiteFooter />
    </div>
  );
}
