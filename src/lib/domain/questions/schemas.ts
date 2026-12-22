import { z } from "zod";

const mediaUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (value) => value.startsWith("/api/social/media?") || /^https?:\/\//i.test(value),
    "Geçerli bir medya adresi gerekli.",
  );

export const createQuestionSchema = z.object({
  authorId: z.string().uuid(),
  areaId: z.coerce.number().int().positive(),
  gradeLevel: z.string().trim().min(1).max(60).nullable().optional(),
  subject: z.string().trim().min(1).max(120).nullable().optional(),
  topic: z.string().trim().min(1).max(160).nullable().optional(),
  title: z.string().trim().min(3).max(255),
  description: z.string().trim().min(5).max(4000),
  imageUrl: mediaUrlSchema.nullable().optional(),
  wantsVideoSolution: z.boolean().optional(),
});

export const createAnswerSchema = z.object({
  questionId: z.string().uuid(),
  teacherId: z.string().uuid(),
  content: z.string().trim().min(5).max(4000),
  videoUrl: mediaUrlSchema.nullable().optional(),
  audioUrl: mediaUrlSchema.nullable().optional(),
  mediaDurationSec: z.number().int().nonnegative().nullable().optional(),
});
