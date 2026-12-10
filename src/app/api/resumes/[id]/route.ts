import { db } from "@/lib/db";
import { errorResponse, firstIssueMessage } from "@/lib/http";
import { resumeUpdateSchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/resumes/[id]">;

async function loadResume(ctx: Ctx) {
  const { id } = await ctx.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) return { error: errorResponse(400, "Invalid resume id.") };
  const resume = await db.resumeVersion.findUnique({ where: { id: numericId } });
  if (!resume) return { error: errorResponse(404, "Resume not found.") };
  return { resume };
}

export async function GET(_req: Request, ctx: Ctx) {
  const { resume, error } = await loadResume(ctx);
  if (error) return error;
  return Response.json({ resume });
}

export async function PATCH(req: Request, ctx: Ctx) {
  const { resume, error } = await loadResume(ctx);
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "Invalid JSON body.");
  }
  const parsed = resumeUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, firstIssueMessage(parsed.error));
  }
  const { trackName, resumeText, keywords } = parsed.data;

  try {
    if (trackName !== undefined) {
      const duplicate = await db.resumeVersion.findFirst({
        where: { trackName: { equals: trackName, mode: "insensitive" }, id: { not: resume.id } },
      });
      if (duplicate) {
        return errorResponse(409, `A resume track named "${duplicate.trackName}" already exists.`);
      }
    }
    const updated = await db.resumeVersion.update({
      where: { id: resume.id },
      data: {
        ...(trackName !== undefined && { trackName }),
        ...(resumeText !== undefined && { resumeText }),
        ...(keywords !== undefined && { keywords }),
      },
    });
    return Response.json({ resume: updated });
  } catch (err) {
    console.error("PATCH /api/resumes/[id] failed:", err);
    return errorResponse(500, "Failed to update resume.");
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { resume, error } = await loadResume(ctx);
  if (error) return error;
  try {
    await db.resumeVersion.delete({ where: { id: resume.id } });
    return Response.json({ deleted: true });
  } catch (err) {
    console.error("DELETE /api/resumes/[id] failed:", err);
    return errorResponse(500, "Failed to delete resume.");
  }
}
