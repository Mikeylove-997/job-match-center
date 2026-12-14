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

export const httpUrl = z
  .string()
  .trim()
  .max(500, "Keep the link under 500 characters.")
  .transform((v) => (v === "" || /^https?:\/\//i.test(v) ? v : `https://${v}`))
  .refine(
    (v) => {
      if (v === "") return true;
      try {
        const url = new URL(v);
        return url.hostname.includes(".");
      } catch {
        return false;
      }
    },
    "Link must be a valid web address with a domain (e.g. https://company.com/careers).",
  );

export const jobCreateSchema = z.object({
  companyName: z
    .string({ error: "Company name is required." })
    .trim()
    .min(1, "Company name is required.")
    .max(100, "Keep the company name under 100 characters."),
  roleTitle: z
    .string({ error: "Role title is required." })
    .trim()
    .min(1, "Role title is required.")
    .max(200, "Keep the role title under 200 characters."),
  link: httpUrl.optional(),
  location: z.string().trim().max(200, "Keep the location under 200 characters.").optional(),
  description: z
    .string({ error: "Job description is required." })
    .trim()
    .min(1, "Job description is required.")
    .max(50_000, "Job description is too long (50,000 characters max)."),
  notes: z.string().trim().max(5000, "Keep notes under 5,000 characters.").optional(),
});

export const jobUpdateSchema = z
  .object({
    status: z
      .enum(["SAVED", "READY_TO_APPLY", "APPLIED", "INTERVIEW", "OFFER", "REJECTED"], {
        error: "Invalid status.",
      })
      .optional(),
    notes: z
      .string()
      .trim()
      .max(5000, "Keep notes under 5,000 characters.")
      .nullable()
      .optional(),
    appliedResumeId: z.number().int().positive().nullable().optional(),
    appliedDate: z
      .string()
      .refine((v) => !Number.isNaN(new Date(v).getTime()), "Applied date must be a valid date.")
      .nullable()
      .optional(),
    companyName: z
      .string({ error: "Company name is required." })
      .trim()
      .min(1, "Company name can't be empty.")
      .max(100, "Keep the company name under 100 characters.")
      .optional(),
    roleTitle: z
      .string({ error: "Role title is required." })
      .trim()
      .min(1, "Role title can't be empty.")
      .max(200, "Keep the role title under 200 characters.")
      .optional(),
    link: httpUrl.optional(),
    location: z.string().trim().max(200, "Keep the location under 200 characters.").optional(),
    description: z
      .string({ error: "Job description is required." })
      .trim()
      .min(1, "Job description can't be empty.")
      .max(50_000, "Job description is too long (50,000 characters max).")
      .optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "No fields to update.");
