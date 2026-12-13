import { z } from "zod";
import { fetchJobFromLink } from "@/lib/fetch-job";
import { errorResponse, firstIssueMessage } from "@/lib/http";
import { httpUrl } from "@/lib/validation";

const readLinkSchema = z.object({ link: httpUrl });

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "Invalid JSON body.");
  }
  const parsed = readLinkSchema.safeParse(body);
  if (!parsed.success) return errorResponse(400, firstIssueMessage(parsed.error));
  const link = parsed.data.link;
  if (!link) return errorResponse(400, "Add a job link to read.");

  try {
    const fetched = await fetchJobFromLink(link);
    if (fetched.description.length < 200) {
      return Response.json({
        ok: false,
        message: "Couldn't read this page — paste the description below.",
      });
    }
    return Response.json({
      ok: true,
      roleTitle: fetched.roleTitle,
      company: fetched.company,
      location: fetched.location,
      description: fetched.description,
    });
  } catch (err) {
    console.error("POST /api/jobs/read-link failed:", err instanceof Error ? err.message : err);
    return Response.json({
      ok: false,
      message: "Couldn't read this page — paste the description below.",
    });
  }
}
