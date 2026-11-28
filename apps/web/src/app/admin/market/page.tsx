import Link from 'next/link';
import { requireModeratorPage } from '@/server/auth';
import { reviewQueue, listReports, listPayouts, listCreatorApplications } from '@/server/admin/market';
import { PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, Tag, None, linkCls } from '@/components/admin/ui';
import { DecideButtons, ReportActions, PayoutActions, CreatorAppActions, AiVerdict } from '@/components/admin/market-actions';
import { money, ago, humanize } from '@/components/admin/format';
import { cn } from '@/lib/cn';

export const metadata = { title: 'Creator market' };

type SP = Promise<{ tab?: string; status?: string }>;

function bytesLabel(n: number) {
  return n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

export default async function AdminMarketPage({ searchParams }: { searchParams: SP }) {
  const viewer = await requireModeratorPage();
  const sp = await searchParams;
  const tabs = viewer.role === 'admin' ? ['queue', 'creators', 'reports', 'payouts'] : ['queue', 'creators', 'reports'];
  const tab = tabs.includes(sp.tab ?? '') ? sp.tab! : 'queue';

  const queueStatus = (['pending_review', 'rejected', 'approved', 'delisted'] as const).find((s) => s === sp.status) ?? 'pending_review';
  const creatorStatus = (['pending', 'active', 'suspended', 'rejected'] as const).find((s) => s === sp.status) ?? 'pending';
  const reportStatus = (['open', 'investigating', 'resolved', 'dismissed'] as const).find((s) => s === sp.status) ?? 'open';
  const payoutStatus = (['requested', 'paid', 'failed'] as const).find((s) => s === sp.status);

  const [queue, creators, reports, payouts] = await Promise.all([
    tab === 'queue' ? reviewQueue(queueStatus) : Promise.resolve([]),
    tab === 'creators' ? listCreatorApplications(creatorStatus) : Promise.resolve([]),
    tab === 'reports' ? listReports(reportStatus) : Promise.resolve([]),
    tab === 'payouts' ? listPayouts(payoutStatus) : Promise.resolve([]),
  ]);

  const tabLink = (t: string, label: string) => (
    <Link
      key={t}
      href={`/admin/market?tab=${t}`}
      className={cn(
        'inline-flex h-8 items-center rounded-[6px] px-3 text-[13px] font-semibold transition-colors',
        tab === t ? 'bg-ink-4 text-bone' : 'text-bone-2 hover:bg-ink-3 hover:text-bone',
      )}
    >
      {label}
    </Link>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Creator market">
        The AI mod screens every application and listing first; what it can’t clear or reject lands here for you.
      </PageHeader>
      <div className="flex gap-1.5">
        {[tabLink('queue', 'Review queue'), tabLink('creators', 'Creators'), tabLink('reports', 'Reports'), ...(viewer.role === 'admin' ? [tabLink('payouts', 'Payouts')] : [])]}
      </div>

      {tab === 'queue' && (
        <>
          <div className="flex gap-1.5">
            {(['pending_review', 'rejected', 'approved', 'delisted'] as const).map((s) => (
              <Link
                key={s}
                href={`/admin/market?tab=queue&status=${s}`}
                className={cn('rounded-[4px] px-2 py-1 text-[13px]', queueStatus === s ? 'font-semibold text-bone' : 'text-bone-2 hover:text-bone')}
              >
                {humanize(s)}
              </Link>
            ))}
          </div>
          {queue.length ? (
            <div className="flex flex-col gap-4">
              {queue.map((item) => (
                <Section key={item.id} title={item.name} meta={<>by {item.creator.storeName} (@{item.creator.handle}) · {item.creator.listings} listings, {item.creator.sales} sales · submitted {item.submittedAt ? ago(item.submittedAt) : '–'}</>} actions={<DecideButtons productId={item.id} reviewStatus={item.reviewStatus} />}>
                  <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
                    <div className="flex flex-col gap-2">
                      {item.media.length ? (
                        // eslint-disable-next-line @next/next/no-img-element — signed redirect URLs
                        <img src={item.media[0].url} alt={item.media[0].alt || item.name} className="aspect-[16/10] w-full rounded-[6px] bg-ink-3 object-cover" />
                      ) : (
                        <div className="flex aspect-[16/10] items-center justify-center rounded-[6px] bg-ink-3 text-[13px] text-mute">No preview</div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <Tag>{item.kind}</Tag>
                        <Tag>{item.licenseType}</Tag>
                        <span className="text-[13px] tabular-nums text-bone">{item.priceCents === 0 ? 'Free' : money(item.priceCents)}</span>
                        {item.reviewStatus === 'approved' && (
                          <Link href={`/products/${item.slug}`} className={linkCls}>
                            view live
                          </Link>
                        )}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="mb-2 rounded-[6px] bg-ink-3 px-3 py-2">
                        <AiVerdict ai={item.ai} />
                      </div>
                      <p className="max-w-2xl whitespace-pre-wrap text-[13px] text-bone-2">{item.description || '(no description)'}</p>
                      {item.rejectionReason && <p className="mt-2 text-[13px] text-warn">Last reason: {item.rejectionReason}</p>}
                      <div className="mt-3">
                        <div className="text-[12px] font-medium text-mute">Files ({item.files.length})</div>
                        <ul className="mt-1 flex max-w-xl flex-col gap-0.5 text-[13px]">
                          {item.files.map((f) => (
                            <li key={f.id} className="flex justify-between gap-4">
                              <span className="truncate font-mono text-[12px] text-bone-2">{f.filename}</span>
                              <span className="shrink-0 tabular-nums text-mute">{bytesLabel(f.bytes)} · {f.mime}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </Section>
              ))}
            </div>
          ) : (
            <Section>
              <div className="py-6 text-center text-[14px] text-mute">Nothing with status “{humanize(queueStatus)}”.</div>
            </Section>
          )}
        </>
      )}

      {tab === 'creators' && (
        <>
          <div className="flex gap-1.5">
            {(['pending', 'active', 'suspended', 'rejected'] as const).map((s) => (
              <Link
                key={s}
                href={`/admin/market?tab=creators&status=${s}`}
                className={cn('rounded-[4px] px-2 py-1 text-[13px]', creatorStatus === s ? 'font-semibold text-bone' : 'text-bone-2 hover:text-bone')}
              >
                {humanize(s)}
              </Link>
            ))}
          </div>
          <Section meta="Applications the AI mod couldn't clear or reject wait here as Pending." bodyClass="p-0 pt-1">
            <Table>
              <thead>
                <tr>
                  <Th>Store</Th>
                  <Th>Bio</Th>
                  <Th>AI screen</Th>
                  <Th align="right">Listings</Th>
                  <Th>Applied</Th>
                  <Th align="right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {creators.length ? (
                  creators.map((c) => (
                    <Tr key={c.userId}>
                      <Td>
                        <span className="font-medium text-bone">{c.storeName}</span>
                        <div className="text-[12px] text-mute">@{c.handle} · {c.email ?? 'no email'}</div>
                      </Td>
                      <Td className="max-w-72">
                        <span className="line-clamp-3 text-bone-2">{c.bio || <None />}</span>
                      </Td>
                      <Td className="max-w-80">
                        <AiVerdict ai={c.ai} />
                      </Td>
                      <Td align="right" num>
                        {c.listings}
                      </Td>
                      <Td>{ago(c.createdAt)}</Td>
                      <Td align="right">
                        <CreatorAppActions userId={c.userId} status={c.status} />
                      </Td>
                    </Tr>
                  ))
                ) : (
                  <EmptyRow cols={6}>No {humanize(creatorStatus).toLowerCase()} stores.</EmptyRow>
                )}
              </tbody>
            </Table>
          </Section>
        </>
      )}

      {tab === 'reports' && (
        <Section bodyClass="p-0 pt-1">
          <Table>
            <thead>
              <tr>
                <Th>Product</Th>
                <Th>Reason</Th>
                <Th>Details</Th>
                <Th>Reporter</Th>
                <Th>Filed</Th>
                <Th align="right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {reports.length ? (
                reports.map((r) => (
                  <Tr key={r.id}>
                    <Td>
                      <Link href={`/products/${r.product.slug}`} className={linkCls}>
                        {r.product.name}
                      </Link>
                      <div className="mt-0.5">
                        <Pill status={r.product.status} />
                      </div>
                    </Td>
                    <Td>
                      <Tag>{r.reason}</Tag>
                    </Td>
                    <Td className="max-w-80">
                      <span className="line-clamp-3 text-bone-2">{r.description || <None />}</span>
                    </Td>
                    <Td>{r.reporter}</Td>
                    <Td>{ago(r.createdAt)}</Td>
                    <Td align="right">
                      <ReportActions reportId={r.id} status={r.status} />
                    </Td>
                  </Tr>
                ))
              ) : (
                <EmptyRow cols={6}>No {reportStatus} reports.</EmptyRow>
              )}
            </tbody>
          </Table>
        </Section>
      )}

      {tab === 'payouts' && (
        <Section meta="Send the money from PayPal test mode, then mark the request paid. Failed requests return the amount to the creator's balance." bodyClass="p-0 pt-1">
          <Table>
            <thead>
              <tr>
                <Th>Creator</Th>
                <Th align="right">Amount</Th>
                <Th>Destination</Th>
                <Th>Status</Th>
                <Th>Requested</Th>
                <Th align="right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {payouts.length ? (
                payouts.map((pp) => (
                  <Tr key={pp.id}>
                    <Td>
                      {pp.creator.storeName} <span className="text-mute">@{pp.creator.handle}</span>
                    </Td>
                    <Td align="right" num>
                      {money(pp.amountCents)}
                    </Td>
                    <Td code>{pp.destination ?? <None />}</Td>
                    <Td>
                      <Pill status={pp.status === 'requested' ? 'pending' : pp.status} >{humanize(pp.status)}</Pill>
                      {pp.note && <div className="mt-0.5 text-[12px] text-mute">{pp.note}</div>}
                    </Td>
                    <Td>{ago(pp.requestedAt)}</Td>
                    <Td align="right">
                      <PayoutActions payoutId={pp.id} status={pp.status} />
                    </Td>
                  </Tr>
                ))
              ) : (
                <EmptyRow cols={6}>No payout requests{payoutStatus ? ` with status ${payoutStatus}` : ''}.</EmptyRow>
              )}
            </tbody>
          </Table>
        </Section>
      )}
    </div>
  );
}
