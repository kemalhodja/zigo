import { describe, expect, it } from "vitest";

import {
  calculateWrittenExamScore,
  WRITTEN_PRACTICE_EXAMS,
} from "@/lib/domain/written-exam-practice";

describe("written-exam-practice", () => {
  it("ensures every written exam totals 100 points and rubric steps match question points", () => {
    expect(WRITTEN_PRACTICE_EXAMS.length).toBeGreaterThanOrEqual(5);

    for (const exam of WRITTEN_PRACTICE_EXAMS) {
      const total = exam.questions.reduce((sum, q) => sum + q.points, 0);
      expect(total).toBe(100);

      for (const q of exam.questions) {
        const rubricSum = q.rubric.reduce((sum, r) => sum + r.points, 0);
        expect(rubricSum).toBe(q.points);
      }
    }
  });

  it("calculates earned points and grade label from checked rubric steps", () => {
    const exam = WRITTEN_PRACTICE_EXAMS[0];
    const allIds = new Set(exam.questions.flatMap((q) => q.rubric.map((r) => r.id)));
    const fullScore = calculateWrittenExamScore(exam.questions, allIds);
    expect(fullScore.earnedPoints).toBe(100);
    expect(fullScore.percentage).toBe(100);
    expect(fullScore.gradeLabel).toContain("Pekiyi");

    const emptyScore = calculateWrittenExamScore(exam.questions, new Set());
    expect(emptyScore.earnedPoints).toBe(0);
    expect(emptyScore.percentage).toBe(0);
  });
});
