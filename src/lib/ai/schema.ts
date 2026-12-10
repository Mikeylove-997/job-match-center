import { z } from "zod";

export const aiChecklistItemSchema = z.object({
  requirement: z.string().min(1).max(300),
  importance: z.enum(["MUST_HAVE", "NICE_TO_HAVE"]),
  status: z.enum(["MET", "PARTIAL", "MISSING"]),
  evidence: z.string().max(300),
});

export const aiAnalysisSchema = z.object({
  aiSummary: z.string().min(1).max(500),
  checklist: z.array(aiChecklistItemSchema).min(1).max(15),
  strengths: z.array(z.string().min(1).max(300)).max(4),
  gaps: z.array(z.string().min(1).max(300)).max(4),
  fixes: z.array(z.string().min(1).max(300)).max(3),
});

export type AiAnalysis = z.infer<typeof aiAnalysisSchema>;
