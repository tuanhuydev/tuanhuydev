import SignedIn from "./SignedIn";
import styles from "./layout.module.css";
import Loader from "@resources/components/common/Loader";
import { Toaster } from "@resources/components/common/Toaster";
import GlobalProvider from "@resources/components/common/providers/GlobalProvider";
import Sidebar from "@resources/components/features/Dashboard/Sidebar";
import { SidebarProvider } from "@resources/components/features/Dashboard/SidebarContext";
import { PropsWithChildren, Suspense } from "react";

// The shell lives in the layout, not a template, so it stays mounted while pages stream in.
export default function DashboardLayout({ children }: PropsWithChildren) {
  return (
    <Suspense fallback={<Loader />}>
      <SignedIn>
        <GlobalProvider>
          <SidebarProvider>
            <div className={styles.shell}>
              <div className={styles.inner}>
                <Sidebar />
                <div className={styles.content}>{children}</div>
              </div>
            </div>
          </SidebarProvider>
          <Toaster />
        </GlobalProvider>
      </SignedIn>
    </Suspense>
  );
}
