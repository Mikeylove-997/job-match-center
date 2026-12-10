import { db } from "@/lib/db";
import { errorResponse } from "@/lib/http";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim();
  try {
    const companies = await db.company.findMany({
      where: q
        ? {
            OR: [{ nameKey: { contains: q.toLowerCase() } }, { name: { contains: q, mode: "insensitive" } }],
          }
        : undefined,
      select: { id: true, name: true, industry: true, location: true },
      orderBy: { name: "asc" },
      take: 50,
    });
    return Response.json({ companies });
  } catch (err) {
    console.error("GET /api/companies failed:", err);
    return errorResponse(500, "Failed to load companies.");
  }
}
