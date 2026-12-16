import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { PortalShell } from "@/components/PortalShell";

async function AuthenticatedPortal({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) {
    redirect("/");
  }

  return (
    <PortalShell
      user={{
        fullName: session.user.fullName,
        username: session.user.username,
        roles: session.roles,
        activeRole: session.activeRole,
        mustChangePassword: session.user.mustChangePassword,
      }}
      settings={session.settings}
    >
      {children}
    </PortalShell>
  );
}

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
          Memuat portal sekolah...
        </div>
      }
    >
      <AuthenticatedPortal>{children}</AuthenticatedPortal>
    </Suspense>
  );
}
