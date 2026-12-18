import { requireUser } from "@server/utils/requireUser";
import styles from "../dashboard.module.css";
import { Post } from "@app/resources/types/post.types";
import { UrlParams } from "@lib/interfaces/shared";
import Empty from "@resources/components/common/Empty";
import { ErrorBoundary } from "@resources/components/common/ErrorBoundary";
import Loader from "@resources/components/common/Loader";
import PageContainer from "@resources/components/features/Dashboard/PageContainer";
import PostCard from "@resources/components/features/Post/PostCard";
import PostsFilter from "@resources/components/features/Post/PostsFilter";
import { getPosts } from "@server/actions/blogActions";
import { Suspense } from "react";

async function Content({ searchParams }: { searchParams: Promise<UrlParams> }) {
  await requireUser();
  const { search = "" } = await searchParams;
  const posts = await getPosts({ search });

  const RenderPosts = () => {
    if (!posts.length) return <Empty />;

    return (
      <div className={styles.cardGrid}>
        {posts.map((post: Post) => (
          <ErrorBoundary key={post.id}>
            <Suspense fallback={<Loader />}>
              <PostCard post={post} />
            </Suspense>
          </ErrorBoundary>
        ))}
      </div>
    );
  };

  return (
    <>
      <PostsFilter searchPlaceholder="Find your post" createLabel="New post" />
      <div className={styles.listBody}>{RenderPosts()}</div>
    </>
  );
}

export default function Page(props: { searchParams: Promise<UrlParams> }) {
  return (
    <PageContainer title="Posts">
      <Suspense fallback={<Loader />}>
        <Content {...props} />
      </Suspense>
    </PageContainer>
  );
}
