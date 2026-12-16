import { ArrowRight, Github, Linkedin, Mail } from "lucide-react";
import { getSettings } from "../../../server/actions/metaActions";
import BlogSection from "./components/BlogSection";
import ProductsMenu from "./components/ProductsMenu";
import { ScrollFadeObserver } from "./components/ScrollFadeObserver";
import ThemeToggle from "./components/ThemeToggle";
import styles from "./landing.module.css";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Suspense } from "react";

const SkillsSection = dynamic(() => import("./components/SkillsSection"));
const CareerSection = dynamic(() => import("./components/CareerSection"));
const SiteFooter = dynamic(() => import("./components/SiteFooter"));

export default async function LandingPage() {
  const s2Url = (await getSettings())["app.s2Url"];

  return (
    <div className={styles.landing}>
      <ScrollFadeObserver />

      {/* ── NAV ── */}
      <nav className={styles.nav} aria-label="Main navigation">
        <Link className={styles.navLogo} href="/">
          tuanhuydev
        </Link>
        <div className={styles.navSep} />
        <Link className={styles.navLink} href="#about">
          About
        </Link>
        <Link className={styles.navLink} href="#skills">
          Skills
        </Link>
        <ProductsMenu s2Url={s2Url} />
        <Link className={styles.navLink} href="/posts">
          Posts
        </Link>
        <ThemeToggle />
        <Link className={styles.navCta} href="#contact">
          Contact
        </Link>
      </nav>

      {/* ── HERO ── */}
      <section className={styles.hero}>
        <div>
          <p className={styles.heroEyebrow}>
            <span className={styles.eyebrowDot} />
            Based in Vietnam
          </p>
          <h1 className={styles.heroH1}>Hi, I&apos;m Huy.</h1>
          <p className={styles.heroRole}>Fullstack Software Engineer</p>
          <p className={styles.heroBio}>
            I create meaningful digital experiences with a focus on impact, quality, and efficiency — building solutions
            that bring real value to people and businesses.
          </p>
          <div className={styles.heroActions}>
            <Link className={styles.btnDark} href="/posts">
              Read Posts <ArrowRight size={14} className={styles.textIcon} aria-hidden="true" />
            </Link>
            <Link className={styles.btnGhost} href="#contact">
              Get in touch
            </Link>
          </div>
          <div className={styles.heroSocials}>
            <a className={styles.socialBtn} href="mailto:tuanhuydev@gmail.com" aria-label="Email">
              <Mail size={16} aria-hidden="true" />
            </a>
            <a
              className={styles.socialBtn}
              href="https://github.com/tuanhuydev"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub">
              <Github size={16} aria-hidden="true" />
            </a>
            <a
              className={styles.socialBtn}
              href="https://www.linkedin.com/in/tuanhuydev"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn">
              <Linkedin size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className={styles.heroCanvasWrap} aria-hidden="true">
          <div className={styles.heroPhoto}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/images/avatar.jpeg"
              alt="Huy"
              className={styles.heroPhotoImg}
              fetchPriority="high"
              loading="eager"
            />
          </div>
        </div>
      </section>

      {/* ── STATS ── */}
      <div className={styles.statsWrap}>
        <div className={`${styles.stats} ${styles.fade}`}>
          <div className={styles.stat}>
            <div className={`${styles.statN} ${styles.statNTeal}`}>10+</div>
            <div className={styles.statL}>Projects shipped</div>
          </div>
          <div className={styles.stat}>
            <div className={`${styles.statN} ${styles.statNCrimson}`}>3+</div>
            <div className={styles.statL}>Companies worked with</div>
          </div>
          <div className={styles.stat}>
            <div className={`${styles.statN} ${styles.statNIndigo}`}>5+</div>
            <div className={styles.statL}>Years of experience</div>
          </div>
        </div>
      </div>

      {/* ── ABOUT ── */}
      <section className={styles.section} id="about">
        <p className={`${styles.eyebrow} ${styles.fade}`}>About</p>
        <h2 className={`${styles.sectionTitle} ${styles.fade}`}>Who I am</h2>
        <div className={styles.aboutGrid}>
          <div className={`${styles.aboutText} ${styles.fade}`}>
            <p>
              I&apos;m a fullstack software engineer from Vietnam, passionate about building products that make a real
              difference. I work across the entire stack — from architecting scalable Node.js backends to crafting
              polished React interfaces.
            </p>
            <p>
              As a continuous learner, I stay at the forefront of web development. I&apos;ve grown through each
              challenge — from writing my first component to reaching senior engineer and leading architecture
              decisions.
            </p>
            <p>
              When I&apos;m not coding, I write about what I&apos;ve learned — micro frontends, AI in development, code
              reviews, and everything in between.
            </p>
          </div>
          <div className={`${styles.values} ${styles.fade}`} style={{ transitionDelay: "0.14s" }}>
            <div className={styles.valCard}>
              <div className={styles.valName}>Impact</div>
              <div className={styles.valDesc}>
                Building solutions that bring real value to people and businesses — not just technical checkboxes.
              </div>
            </div>
            <div className={styles.valCard}>
              <div className={styles.valName}>Quality</div>
              <div className={styles.valDesc}>
                Writing clean, maintainable code with a long-term reliability mindset.
              </div>
            </div>
            <div className={styles.valCard}>
              <div className={styles.valName}>Continuous Improvement</div>
              <div className={styles.valDesc}>
                Always learning, always refining — from engineering practices to personal growth.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── SKILLS (lazy) ── */}
      <Suspense fallback={<SectionPlaceholder height={320} />}>
        <SkillsSection />
      </Suspense>

      {/* ── EXPERIENCE (lazy) ── */}
      <Suspense fallback={<SectionPlaceholder height={220} />}>
        <CareerSection />
      </Suspense>

      {/* ── POSTS PREVIEW ── */}
      <div className={styles.sectionSoft}>
        <div className={styles.sectionInner}>
          <p className={`${styles.eyebrow} ${styles.fade}`}>Writing</p>
          <h2 className={`${styles.sectionTitle} ${styles.fade}`}>Recent Posts</h2>
          <Suspense fallback={<PostsPlaceholder />}>
            <BlogSection />
          </Suspense>
          <div className={`${styles.postsMore} ${styles.fade}`}>
            <Link className={styles.btnGhost} href="/posts">
              All Posts <ArrowRight size={14} className={styles.textIcon} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* ── CONTACT ── */}
      <section className={styles.section} id="contact">
        <div className={`${styles.contactCard} ${styles.fade}`}>
          <h2 className={styles.contactH}>Let&apos;s work together.</h2>
          <p className={styles.contactSub}>
            Have a project in mind or just want to say hi? I&apos;d love to hear from you.
          </p>
          <a className={styles.contactBtn} href="mailto:tuanhuydev@gmail.com">
            tuanhuydev@gmail.com
          </a>
        </div>
      </section>

      {/* ── FOOTER (lazy) ── */}
      <Suspense fallback={null}>
        <SiteFooter />
      </Suspense>
    </div>
  );
}

function SectionPlaceholder({ height }: { height: number }) {
  return <div style={{ height, background: "transparent" }} aria-hidden="true" />;
}

function PostsPlaceholder() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 18 }}>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            height: 160,
            borderRadius: 12,
            background: "rgba(0,0,0,0.06)",
          }}
        />
      ))}
    </div>
  );
}
