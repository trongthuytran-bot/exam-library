import type {
  ExamQuestion,
  ExamTerm,
  GradeNumber,
  PracticeExam,
  TrueFalseStatement,
} from '../types';

export const DATA_MANIFEST_URL = './data/manifest.json';

interface ManifestExamEntry {
  id?: string;
  file: string;
}

interface DataManifest {
  version?: string;
  exams?: ManifestExamEntry[];
}

const VALID_GRADES = new Set<number>([4, 5, 6, 7, 8, 9, 10, 11, 12]);
const VALID_TERMS = new Set<string>(['giua_hk1', 'cuoi_hk1', 'giua_hk2', 'cuoi_hk2']);

function normalizeTerm(raw: unknown): ExamTerm {
  if (typeof raw === 'string' && VALID_TERMS.has(raw)) {
    return raw as ExamTerm;
  }
  return 'cuoi_hk1';
}

function normalizeGrade(raw: unknown): GradeNumber {
  const n = Number(raw);
  if (Number.isInteger(n) && VALID_GRADES.has(n)) {
    return n as GradeNumber;
  }
  return 8;
}

function normalizeQuestion(raw: unknown, idx: number, prefix: string): ExamQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const q = raw as Record<string, unknown>;
  const prompt = typeof q.prompt === 'string' ? q.prompt.trim() : '';
  if (!prompt) return null;

  const id = typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `${prefix}-q${idx + 1}`;
  const topic = typeof q.topic === 'string' && q.topic.trim() ? q.topic.trim() : 'Kiến thức trọng tâm';
  const explanation = typeof q.explanation === 'string' ? q.explanation.trim() : '';
  const points = typeof q.points === 'number' && q.points > 0 ? q.points : 0.5;
  const type = q.type;

  if (type === 'mcq' && Array.isArray(q.options) && q.options.length >= 4) {
    const opts = q.options.slice(0, 4).map((o) => String(o));
    const ci =
      typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
        ? q.correctIndex
        : 0;
    return {
      id,
      part: 1,
      type: 'mcq',
      topic,
      prompt,
      options: [opts[0], opts[1], opts[2], opts[3]],
      correctIndex: ci,
      points,
      explanation,
    };
  }

  if (type === 'true_false' && Array.isArray(q.statements) && q.statements.length >= 4) {
    const labels: Array<'a' | 'b' | 'c' | 'd'> = ['a', 'b', 'c', 'd'];
    const stmts = labels.map((lbl, sIdx): TrueFalseStatement => {
      const s = (q.statements as unknown[])[sIdx] as Record<string, unknown> | undefined;
      return {
        label: lbl,
        text: typeof s?.text === 'string' ? s.text : '',
        correct: Boolean(s?.correct),
      };
    });
    return {
      id,
      part: 2,
      type: 'true_false',
      topic,
      prompt,
      statements: [stmts[0], stmts[1], stmts[2], stmts[3]],
      points: typeof q.points === 'number' && q.points > 0 ? q.points : 1.0,
      explanation,
    };
  }

  if (type === 'short_answer') {
    const displayAnswer =
      typeof q.displayAnswer === 'string' && q.displayAnswer.trim()
        ? q.displayAnswer.trim()
        : Array.isArray(q.acceptedAnswers) && q.acceptedAnswers.length > 0
          ? String(q.acceptedAnswers[0])
          : '';
    if (!displayAnswer) return null;
    const acceptedAnswers =
      Array.isArray(q.acceptedAnswers) && q.acceptedAnswers.length > 0
        ? q.acceptedAnswers.map((a) => String(a)).filter((a) => a.trim().length > 0)
        : [displayAnswer];
    return {
      id,
      part: 3,
      type: 'short_answer',
      topic,
      prompt,
      acceptedAnswers,
      displayAnswer,
      unitHint: typeof q.unitHint === 'string' ? q.unitHint : undefined,
      points,
      explanation,
    };
  }

  return null;
}

export function normalizeExamPayload(
  raw: unknown,
  fallbackName = 'Đề nhập từ JSON',
  markAsImported = false
): PracticeExam[] {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Nội dung tệp JSON không phải đối tượng đề thi hợp lệ.');
  }

  let candidates: unknown[] = [];
  if (Array.isArray(raw)) {
    candidates = raw;
  } else {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.exams)) {
      candidates = obj.exams;
    } else if (obj.exam && typeof obj.exam === 'object') {
      candidates = [obj.exam];
    } else if (Array.isArray(obj.questions)) {
      candidates = [obj];
    }
  }

  const normalized: PracticeExam[] = [];

  candidates.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const e = item as Record<string, unknown>;
    const rawQuestions = Array.isArray(e.questions) ? e.questions : [];
    const baseId =
      typeof e.id === 'string' && e.id.trim()
        ? e.id.trim()
        : `json-${Date.now()}-${idx + 1}`;
    const questions = rawQuestions
      .map((q, qIdx) => normalizeQuestion(q, qIdx, baseId))
      .filter((q): q is ExamQuestion => q !== null);

    if (questions.length === 0) return;

    const grade = normalizeGrade(e.grade);
    const defaultStyle: PracticeExam['scoringStyle'] =
      grade <= 5 ? 'primary_integer' : grade >= 10 ? 'thpt_qd764' : 'thcs_decimal';
    const scoringStyle =
      e.scoringStyle === 'primary_integer' ||
      e.scoringStyle === 'thcs_decimal' ||
      e.scoringStyle === 'thpt_qd764'
        ? e.scoringStyle
        : defaultStyle;

    normalized.push({
      id: markAsImported ? `import-${baseId}-${Date.now()}` : baseId,
      title:
        typeof e.title === 'string' && e.title.trim()
          ? e.title.trim()
          : fallbackName.replace(/\.json$/i, ''),
      grade,
      subject:
        typeof e.subject === 'string' && e.subject.trim() ? e.subject.trim() : 'Toán học',
      term: normalizeTerm(e.term),
      examCode:
        typeof e.examCode === 'string' && e.examCode.trim()
          ? e.examCode.trim()
          : markAsImported
            ? 'Đề JSON nhập'
            : 'Đề JSON',
      durationMinutes:
        typeof e.durationMinutes === 'number' && e.durationMinutes >= 5 && e.durationMinutes <= 180
          ? Math.round(e.durationMinutes)
          : grade <= 5
            ? 35
            : grade >= 10
              ? 50
              : 45,
      scoringStyle,
      textbookScope:
        typeof e.textbookScope === 'string' && e.textbookScope.trim()
          ? e.textbookScope.trim()
          : 'SGK Kết nối tri thức với cuộc sống (nạp từ tệp .json)',
      policyNote:
        typeof e.policyNote === 'string' && e.policyNote.trim()
          ? e.policyNote.trim()
          : 'Đề luyện tập nạp từ tệp .json cục bộ (không phải đề gốc Sở GDĐT).',
      description:
        typeof e.description === 'string' && e.description.trim()
          ? e.description.trim()
          : `Đề luyện tập gồm ${questions.length} câu hỏi nạp từ tệp .json.`,
      isAiGenerated: markAsImported ? true : Boolean(e.isAiGenerated),
      questions,
    });
  });

  if (normalized.length === 0) {
    throw new Error(
      'Không tìm thấy câu hỏi hợp lệ trong tệp .json (cần trường questions với loại mcq, true_false hoặc short_answer).'
    );
  }

  return normalized;
}

export async function loadManifestExternalExams(): Promise<PracticeExam[]> {
  try {
    const manifestRes = await fetch(DATA_MANIFEST_URL);
    if (!manifestRes.ok) return [];
    const manifest = (await manifestRes.json()) as DataManifest;
    if (!Array.isArray(manifest.exams) || manifest.exams.length === 0) {
      return [];
    }

    const loaded = await Promise.allSettled(
      manifest.exams.map(async (entry) => {
        if (!entry || typeof entry.file !== 'string' || !entry.file.trim()) return [];
        const fileUrl = entry.file.startsWith('./') || entry.file.startsWith('http')
          ? entry.file
          : `./${entry.file.replace(/^\/+/, '')}`;
        const res = await fetch(fileUrl);
        if (!res.ok) return [];
        const json = (await res.json()) as unknown;
        return normalizeExamPayload(json, entry.file, false);
      })
    );

    const results: PracticeExam[] = [];
    for (const item of loaded) {
      if (item.status === 'fulfilled') {
        results.push(...item.value);
      }
    }
    return results;
  } catch {
    return [];
  }
}
