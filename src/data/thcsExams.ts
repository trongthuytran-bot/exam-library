import type { ExamQuestion, PracticeExam, StudentAnswer } from '../types';
import { PRIMARY_EXAMS } from './exams/primaryExams';
import { GRADE4_EXTRA_EXAMS } from './exams/grade4ExtraExams';
import { MIDDLE_EXAMS } from './exams/middleExams';
import { GRADE8_STEM_EXAMS } from './exams/grade8StemExams';
import { GRADE8_HUMANITIES_EXAMS } from './exams/grade8HumanitiesExams';
import { HIGH_EXAMS } from './exams/highExams';

export const TRUE_FALSE_STEP_SCORE: Record<number, number> = {
  0: 0,
  1: 0.1,
  2: 0.25,
  3: 0.5,
  4: 1.0,
};

export function normalizeShortAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/,/g, '.')
    .replace(/\s+/g, ' ')
    .replace(/°/g, '')
    .replace(/\s*(cm³|cm3|cm²|cm2|cm|km|kg|m²|m2|m|ha|mol|pa|độ|quyển|giờ|bạn|j|w|n|s|v|a|tấn|dân tộc|tỉnh thành)$/i, '')
    .replace(/\.(?=\d{3}(\b|$))/g, '')
    .trim();
}

export interface QuestionGradeResult {
  questionId: string;
  earned: number;
  maxPoints: number;
  isFullyCorrect: boolean;
  isAnswered: boolean;
  correctCount?: number;
}

export interface ExamGradeSummary {
  totalRaw: number;
  totalRounded: number;
  maxScore: number;
  partScores: {
    part1: { earned: number; max: number; correct: number; total: number };
    part2: { earned: number; max: number; fullyCorrect: number; total: number };
    part3: { earned: number; max: number; correct: number; total: number };
  };
  resultsByQuestion: Record<string, QuestionGradeResult>;
}

export function isQuestionAnswered(question: ExamQuestion, answer?: StudentAnswer): boolean {
  if (!answer) return false;
  if (question.type === 'mcq' && answer.type === 'mcq') {
    return answer.selectedIndex >= 0;
  }
  if (question.type === 'true_false' && answer.type === 'true_false') {
    return Object.keys(answer.choices).length > 0;
  }
  if (question.type === 'short_answer' && answer.type === 'short_answer') {
    return answer.value.trim().length > 0;
  }
  return false;
}

export function gradeExam(
  exam: PracticeExam,
  answers: Record<string, StudentAnswer>
): ExamGradeSummary {
  const resultsByQuestion: Record<string, QuestionGradeResult> = {};
  const partScores = {
    part1: { earned: 0, max: 0, correct: 0, total: 0 },
    part2: { earned: 0, max: 0, fullyCorrect: 0, total: 0 },
    part3: { earned: 0, max: 0, correct: 0, total: 0 },
  };

  let totalRaw = 0;
  let maxScore = 0;

  for (const q of exam.questions) {
    maxScore += q.points;
    const ans = answers[q.id];
    const answered = isQuestionAnswered(q, ans);

    if (q.type === 'mcq') {
      partScores.part1.max += q.points;
      partScores.part1.total += 1;
      const isCorrect = ans?.type === 'mcq' && ans.selectedIndex === q.correctIndex;
      const earned = isCorrect ? q.points : 0;
      if (isCorrect) partScores.part1.correct += 1;
      partScores.part1.earned += earned;
      totalRaw += earned;
      resultsByQuestion[q.id] = {
        questionId: q.id,
        earned,
        maxPoints: q.points,
        isFullyCorrect: isCorrect,
        isAnswered: answered,
      };
    } else if (q.type === 'true_false') {
      partScores.part2.max += q.points;
      partScores.part2.total += 1;
      let correctCount = 0;
      if (ans?.type === 'true_false') {
        for (const st of q.statements) {
          if (ans.choices[st.label] === st.correct) {
            correctCount += 1;
          }
        }
      }
      const earned = (TRUE_FALSE_STEP_SCORE[correctCount] ?? 0) * q.points;
      const isFullyCorrect = correctCount === 4;
      if (isFullyCorrect) partScores.part2.fullyCorrect += 1;
      partScores.part2.earned += earned;
      totalRaw += earned;
      resultsByQuestion[q.id] = {
        questionId: q.id,
        earned,
        maxPoints: q.points,
        isFullyCorrect,
        isAnswered: answered,
        correctCount,
      };
    } else {
      partScores.part3.max += q.points;
      partScores.part3.total += 1;
      const studentNorm =
        ans?.type === 'short_answer' ? normalizeShortAnswer(ans.value) : '';
      const isCorrect =
        studentNorm.length > 0 &&
        q.acceptedAnswers.some((acc) => normalizeShortAnswer(acc) === studentNorm);
      const earned = isCorrect ? q.points : 0;
      if (isCorrect) partScores.part3.correct += 1;
      partScores.part3.earned += earned;
      totalRaw += earned;
      resultsByQuestion[q.id] = {
        questionId: q.id,
        earned,
        maxPoints: q.points,
        isFullyCorrect: isCorrect,
        isAnswered: answered,
      };
    }
  }

  // Tiểu học (TT 27/2020): số nguyên không thập phân
  // THCS (TT 22/2021): làm tròn 1 chữ số thập phân
  // THPT (QĐ 764): giữ 2 chữ số thập phân chuẩn xác
  const totalRounded =
    exam.scoringStyle === 'primary_integer'
      ? Math.round(totalRaw)
      : exam.scoringStyle === 'thcs_decimal'
        ? Math.round(totalRaw * 10) / 10
        : Math.round(totalRaw * 100) / 100;

  return {
    totalRaw: Math.round(totalRaw * 100) / 100,
    totalRounded,
    maxScore: Math.round(maxScore * 100) / 100,
    partScores,
    resultsByQuestion,
  };
}

const TERM_ORDER: Record<PracticeExam['term'], number> = {
  giua_hk1: 1,
  cuoi_hk1: 2,
  giua_hk2: 3,
  cuoi_hk2: 4,
};

export const ALL_PRACTICE_EXAMS: PracticeExam[] = [
  ...PRIMARY_EXAMS,
  ...GRADE4_EXTRA_EXAMS,
  ...MIDDLE_EXAMS,
  ...GRADE8_STEM_EXAMS,
  ...GRADE8_HUMANITIES_EXAMS,
  ...HIGH_EXAMS,
].sort((a, b) => {
  if (a.grade !== b.grade) return a.grade - b.grade;
  if (a.subject !== b.subject) return a.subject.localeCompare(b.subject, 'vi');
  if (a.term !== b.term) return TERM_ORDER[a.term] - TERM_ORDER[b.term];
  return a.examCode.localeCompare(b.examCode, 'vi');
});

export const THCS_PRACTICE_EXAMS = ALL_PRACTICE_EXAMS;
