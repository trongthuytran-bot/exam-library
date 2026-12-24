import type {
  ExamAttemptRecord,
  ExamQuestion,
  PracticeExam,
  StudentAnswer,
} from '../types';
import type { ExamGradeSummary } from '../data/thcsExams';
import { TERM_LABELS } from '../data/exams/curriculumMeta';

export function csvEscape(value: string | number | null | undefined): string {
  let str = String(value ?? '');
  // Neutralize CSV formula injection (=, +, @, leading tab/CR, or '-' when not a plain negative number)
  if (/^[=+@\t\r]/.test(str) || (/^-/.test(str) && !/^-\d+([.,]\d+)?$/.test(str.trim()))) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatVnNumber(num: number, digits = 2): string {
  if (Number.isInteger(num)) return String(num);
  return num.toFixed(digits).replace(/0$/, '').replace('.', ',');
}

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function describeStudentAnswer(q: ExamQuestion, ans?: StudentAnswer): string {
  if (!ans) return 'Chưa trả lời';
  if (q.type === 'mcq' && ans.type === 'mcq') {
    const letters = ['A', 'B', 'C', 'D'];
    const letter = letters[ans.selectedIndex] ?? '';
    const optText = q.options[ans.selectedIndex] ?? '';
    return letter ? `${letter}. ${optText}` : 'Chưa trả lời';
  }
  if (q.type === 'true_false' && ans.type === 'true_false') {
    return q.statements
      .map((st) => {
        const v = ans.choices[st.label];
        return `${st.label}: ${v === undefined ? '-' : v ? 'Đúng' : 'Sai'}`;
      })
      .join(' | ');
  }
  if (q.type === 'short_answer' && ans.type === 'short_answer') {
    return ans.value.trim() || 'Chưa trả lời';
  }
  return 'Chưa trả lời';
}

function describeCorrectAnswer(q: ExamQuestion): string {
  if (q.type === 'mcq') {
    const letters = ['A', 'B', 'C', 'D'];
    return `${letters[q.correctIndex] ?? 'A'}. ${q.options[q.correctIndex] ?? ''}`;
  }
  if (q.type === 'true_false') {
    return q.statements
      .map((st) => `${st.label}: ${st.correct ? 'Đúng' : 'Sai'}`)
      .join(' | ');
  }
  return q.displayAnswer;
}

function triggerCsvDownload(filename: string, rows: Array<Array<string | number>>): void {
  const csvBody = rows.map((row) => row.map(csvEscape).join(',')).join('\r\n');
  // UTF-8 BOM ensures Microsoft Excel renders Vietnamese diacritics properly
  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportExamResultCsv(
  exam: PracticeExam,
  summary: ExamGradeSummary,
  answers: Record<string, StudentAnswer>,
  elapsedSeconds: number
): void {
  const nowStr = new Date().toLocaleString('vi-VN');
  const rows: Array<Array<string | number>> = [
    ['THÔNG TIN BÀI LÀM', exam.title],
    ['Khối lớp', `Lớp ${exam.grade}`],
    ['Môn học', exam.subject],
    ['Kỳ kiểm tra', TERM_LABELS[exam.term] ?? exam.term],
    ['Thời gian làm bài', formatDuration(elapsedSeconds)],
    ['Điểm tổng kết', `${formatVnNumber(summary.totalRounded)} / ${summary.maxScore}`],
    ['Điểm gốc', `${formatVnNumber(summary.totalRaw)} / ${summary.maxScore}`],
    ['Xuất lúc', nowStr],
    [],
    [
      'Câu',
      'Phần',
      'Chủ đề',
      'Nội dung câu hỏi',
      'Bài làm của học sinh',
      'Đáp án chuẩn',
      'Kết quả',
      'Điểm đạt',
      'Điểm tối đa',
    ],
  ];

  exam.questions.forEach((q, idx) => {
    const res = summary.resultsByQuestion[q.id];
    const partName =
      q.part === 1 ? 'Phần I (Trắc nghiệm)' : q.part === 2 ? 'Phần II (Đúng/Sai)' : 'Phần III (Trả lời ngắn)';
    const status = res?.isFullyCorrect
      ? 'Đúng hoàn toàn'
      : res && res.earned > 0
        ? `Đúng một phần (${res.correctCount ?? 0}/4 ý)`
        : res?.isAnswered
          ? 'Chưa đúng'
          : 'Bỏ trống';

    rows.push([
      idx + 1,
      partName,
      q.topic,
      q.prompt,
      describeStudentAnswer(q, answers[q.id]),
      describeCorrectAnswer(q),
      status,
      formatVnNumber(res?.earned ?? 0),
      formatVnNumber(q.points),
    ]);
  });

  const safeSlug = exam.id.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48);
  triggerCsvDownload(`ket-qua-${safeSlug}.csv`, rows);
}

export function exportAttemptHistoryCsv(attempts: ExamAttemptRecord[]): void {
  const rows: Array<Array<string | number>> = [
    ['Đề luyện tập', 'Khối lớp', 'Môn học', 'Kỳ kiểm tra', 'Điểm đạt', 'Điểm tối đa', 'Thời gian', 'Chế độ', 'Lúc nộp'],
    ...attempts.map((a) => [
      a.examTitle,
      `Lớp ${a.grade}`,
      a.subject,
      TERM_LABELS[a.term] ?? a.term,
      formatVnNumber(a.score),
      formatVnNumber(a.maxScore),
      formatDuration(a.elapsedSeconds),
      a.mode === 'timed' ? 'Bấm giờ chuẩn' : 'Luyện tự do',
      a.completedAt,
    ]),
  ];

  const dateTag = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`lich-su-luyen-de-${dateTag}.csv`, rows);
}
