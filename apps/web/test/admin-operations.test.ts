import crypto from 'node:crypto';
import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { getCustomer, searchCustomers, setCustomerRole } from '@/server/admin/customers';
import { cleanup, makeUser } from './admin-helpers';

const users: string[] = [];
afterAll(async () => {
  await cleanup({ users });
  await sql.end();
});

describe('customers', () => {
  it('searches, reads detail (credits + buddy), and guards role changes', async () => {
    const admin = await makeUser();
    const u = await makeUser();
    users.push(admin.id, u.id);

    // credits + a buddy for the detail view
    await sql`insert into credit_balances (user_id, balance) values (${u.id}, 42) on conflict (user_id) do update set balance = 42`;
    await sql`insert into credit_purchases (user_id, pack, credits, amount_cents, status) values (${u.id}, 'starter', 500, 500, 'paid')`;
    await sql`insert into browser_sources (user_id, kind, name, config, token)
      values (${u.id}, 'avatar', 'Testbud', ${sql.json({ v: 1, buddy: { buddyName: 'Testbud', channel: 'somechan', personality: 'gremlin', brain: true } } as never)}, ${'t_' + crypto.randomBytes(12).toString('hex')})`;

    const c = (await getCustomer(u.id))!;
    expect(c.credits.balance).toBe(42);
    expect(c.spentCents).toBe(500);
    expect(c.buddy).toMatchObject({ name: 'Testbud', channel: 'somechan', personality: 'gremlin', brain: true });

    const rows = await searchCustomers({ q: u.email });
    expect(rows.map((x) => x.id)).toEqual([u.id]);
    expect(rows[0]).toMatchObject({ creditBalance: 42, spentCents: 500, hasBuddy: true });

    await expect(setCustomerRole(admin.id, admin.id, 'customer')).rejects.toMatchObject({ status: 403 });
    expect((await setCustomerRole(admin.id, u.id, 'admin')).role).toBe('admin');
    expect((await setCustomerRole(admin.id, u.id, 'customer')).role).toBe('customer');
    expect(await getCustomer(crypto.randomUUID())).toBeNull();
  });
});
