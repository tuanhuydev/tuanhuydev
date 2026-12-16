import styles from "../dashboard.module.css";
import PageContainer from "@resources/components/features/Dashboard/PageContainer";
import SettingsForm from "@resources/components/features/Seo/SettingsForm";
import { metaService } from "@server/services/MetaService";

export const dynamic = "force-dynamic";

export default async function Page() {
  return (
    <PageContainer title="SEO & settings">
      <div className={styles.listBody}>
        <SettingsForm settings={await metaService.getSettings()} />
      </div>
    </PageContainer>
  );
}
