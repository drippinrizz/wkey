import { createCanvas } from '@napi-rs/canvas';
import { sql } from '@/server/db';
import type { SessionUser } from '@/server/auth';

export async function makeUser(tag: string): Promise<SessionUser> {
  const email = `studio-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.local`;
  const [u] = await sql<{ id: string }[]>`insert into auth.users (email) values (${email}) returning id`;
  await sql`insert into profiles (id, email) values (${u.id}, ${email}) on conflict (id) do nothing`;
  return { id: u.id, email, role: 'customer', displayName: null, avatarUrl: null };
}

export async function makeImage(format: 'png' | 'jpeg' | 'webp', w = 64, h = 48): Promise<Buffer> {
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#C6FF3D';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#0B0B0C';
  ctx.fillRect(4, 4, w / 2, h / 2);
  if (format === 'png') return c.encode('png');
  if (format === 'jpeg') return c.encode('jpeg', 90);
  return c.encode('webp', 90);
}
