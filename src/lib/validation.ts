import { z } from "zod";

export const resumeCreateSchema = z.object({
  trackName: z
    .string({ error: "Track name is required." })
    .trim()
    .min(1, "Track name is required.")
    .max(80, "Keep the track name under 80 characters."),
  resumeText: z
    .string({ error: "Resume text is required." })
    .trim()
    .min(1, "Resume text is required.")
    .max(50_000, "Resume text is too long (50,000 characters max)."),
  keywords: z
    .array(z.string().trim().min(1, "Keywords can't be empty.").max(40, "Keep each keyword under 40 characters."))
    .max(30, "Use 30 keywords or fewer.")
    .default([]),
});

export const resumeUpdateSchema = z
  .object({
    trackName: z
      .string({ error: "Track name must be text." })
      .trim()
      .min(1, "Track name can't be empty.")
      .max(80, "Keep the track name under 80 characters.")
      .optional(),
    resumeText: z
      .string({ error: "Resume text must be text." })
      .trim()
      .min(1, "Resume text can't be empty.")
      .max(50_000, "Resume text is too long (50,000 characters max).")
      .optional(),
    keywords: z
      .array(z.string().trim().min(1, "Keywords can't be empty.").max(40, "Keep each keyword under 40 characters."))
      .max(30, "Use 30 keywords or fewer.")
      .optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "No fields to update.");

export type ResumeCreateInput = z.infer<typeof resumeCreateSchema>;
export type ResumeUpdateInput = z.infer<typeof resumeUpdateSchema>;
