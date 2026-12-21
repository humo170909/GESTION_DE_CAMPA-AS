import { Suspense, type ReactNode } from "react";
import { Loading } from "@/components/layout/Loading";
import { requireUser } from "@/modules/auth/guards";

async function Gate({ children }: { children: ReactNode }) {
  await requireUser();
  return children;
}

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
