import styles from "./heroPortrait.module.css";
import MatrixLoader from "./MatrixLoader";
import avatar from "@public/assets/images/avatar.jpeg";
import Image from "next/image";

/**
 * Hero portrait. The photo is a real, server-rendered image (LCP + SEO);
 * the glyph matrix is a progressive enhancement layered on top.
 */
export default function HeroPortrait({ className }: { className?: string }) {
  return (
    <div className={`${styles.frame} ${className ?? ""}`}>
      <Image
        src={avatar}
        alt="Portrait of Huy Nguyen Tuan, fullstack software engineer, working on a laptop"
        className={styles.photo}
        preload
        fetchPriority="high"
        placeholder="blur"
        sizes="(max-width: 639px) 260px, (max-width: 1023px) 420px, 500px"
        fill
      />
      <MatrixLoader />
    </div>
  );
}
