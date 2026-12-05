import { withActor } from "@/server/db";

export async function GET(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return new Response(null, { status: 404 });
  const row = await withActor(null, async (c) =>
    (await c.query<{ logo: Buffer; logo_mime: string }>("select * from app.get_public_logo($1)", [slug])).rows[0],
  );
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.logo), {
    headers: {
      "Content-Type": row.logo_mime,
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
