import type { Config } from "@netlify/functions";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { collections } from "../../db/schema.js";

const ALLOWED_KEYS = new Set([
  "stock_schemes",
  "stock_overseers",
  "stock_panchayats",
  "stock_beneficiaries",
  "stock_transactions",
  "stock_users",
  "stock_materials",
]);

export default async (req: Request) => {
  if (req.method === "GET") {
    const rows = await db.select().from(collections);
    const result: Record<string, unknown> = {};
    for (const row of rows) result[row.key] = row.data;
    return Response.json(result);
  }

  if (req.method === "PUT") {
    const url = new URL(req.url);
    const key = url.pathname.split("/").pop() ?? "";
    if (!ALLOWED_KEYS.has(key)) {
      return new Response("Unknown collection", { status: 400 });
    }
    const data = await req.json();
    if (!Array.isArray(data)) {
      return new Response("Body must be a JSON array", { status: 400 });
    }
    await db
      .insert(collections)
      .values({ key, data, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: collections.key,
        set: { data, updatedAt: new Date() },
      });
    return new Response(null, { status: 204 });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: ["/api/collections", "/api/collections/:key"],
};
