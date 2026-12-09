import { requireMember } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";
import { ToastProvider } from "@/components/ui";

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const { member, email } = await requireMember();
  return (
    <ToastProvider>
      <div className="relative z-10 flex min-h-screen">
        <Sidebar email={email} role={member.role} name={member.display_name} />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </ToastProvider>
  );
}
