import type { Metadata } from 'next';
import { requireAdminPage } from '@/server/auth';
import { attention } from '@/server/admin/metrics';
import { AdminSidebar } from '@/components/admin/sidebar';

export const metadata: Metadata = { title: { default: 'Admin', template: '%s · Admin · WKeyClub' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();
  const a = await attention().catch(() => null);
  const badges: Record<string, number> = {
    '/admin/orders': a?.unfulfilledPaid ?? 0,
    '/admin/exports': a?.failedJobs24h ?? 0,
  };
  return (
    <div className="min-h-dvh bg-ink lg:flex">
      <AdminSidebar email={admin.email} badges={badges} />
      <main id="main" className="min-w-0 flex-1 px-4 pb-16 pt-5 sm:px-6 lg:px-8 lg:pt-7">
        <div className="mx-auto max-w-[1360px]">{children}</div>
      </main>
    </div>
  );
}
