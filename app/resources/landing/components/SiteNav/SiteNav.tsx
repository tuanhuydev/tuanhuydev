import ProductsMenu from "../ProductsMenu";
import ThemeToggle from "../ThemeToggle";
import MobileMenu from "./MobileMenu";
import styles from "./site-nav.module.css";
import Link from "next/link";
import { getSettings } from "server/actions/metaActions";

export interface NavItem {
  key: string;
  label: string;
  href: string;
  description?: string;
}

export interface SiteNavProps {
  /** On the home page the section links stay in-page; elsewhere they go back to the home page. */
  home?: boolean;
  /** Key of the current section, for aria-current. */
  current?: "posts";
}

/** The same nav on every public page, with a skip link and a menu button on narrow screens. */
export default async function SiteNav({ home = false, current }: SiteNavProps) {
  const s2Url = (await getSettings())["app.s2Url"];
  const prefix = home ? "" : "/";

  const links: NavItem[] = [
    { key: "about", label: "About", href: `${prefix}#about` },
    { key: "skills", label: "Skills", href: `${prefix}#skills` },
    { key: "posts", label: "Posts", href: "/posts" },
  ];
  // S2 is its own site on a subdomain, so its link is absolute.
  const products: NavItem[] = [
    { key: "one-doc", label: "One Doc", description: "Local-first document editor.", href: "/products/one-doc" },
    { key: "s2", label: "S2", description: "Study system. Learn by doing.", href: s2Url },
  ];

  const linkProps = (item: NavItem) => ({
    className: styles.navLink,
    href: item.href,
    "aria-current": item.key === current ? ("page" as const) : undefined,
  });

  return (
    <>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      <nav className={styles.nav} aria-label="Main navigation">
        <Link className={styles.navLogo} href="/">
          tuanhuydev
        </Link>
        <div className={styles.navSep} aria-hidden="true" />
        <div className={styles.navLinks}>
          <Link {...linkProps(links[0])}>{links[0].label}</Link>
          <Link {...linkProps(links[1])}>{links[1].label}</Link>
          <ProductsMenu products={products} triggerClassName={styles.navLink} />
          <Link {...linkProps(links[2])}>{links[2].label}</Link>
        </div>
        <ThemeToggle />
        <MobileMenu links={links} products={products} current={current} />
        <Link className={styles.navCta} href={`${prefix}#contact`}>
          Contact
        </Link>
      </nav>
    </>
  );
}
