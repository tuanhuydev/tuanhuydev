import { Suspense } from "react";
import Loader from "@resources/components/common/Loader";
import { connection } from "next/server";
import styles from "../dashboard.module.css";
import PageContainer from "@resources/components/features/Dashboard/PageContainer";
import SettingsForm from "@resources/components/features/Seo/SettingsForm";
import { metaService } from "@server/services/MetaService";

async function Content() {
  // Always current: rendered per request.
  await connection();
  return (
    <>
      <div className={styles.listBody}>
        <SettingsForm settings={await metaService.getSettings()} />
      </div>
    </>
  );
}

export default function Page() {
  return (
    <PageContainer title="SEO & settings">
      <Suspense fallback={<Loader />}>
        <Content />
      </Suspense>
    </PageContainer>
  );
}
