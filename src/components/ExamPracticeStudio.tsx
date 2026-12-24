import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  LayoutList,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ExamAttemptRecord,
  ExamQuestion,
  ExamTerm,
  GradeNumber,
  KnowledgeBaseData,
  PracticeExam,
  StudentAnswer,
} from '../types';
import {
  ALL_PRACTICE_EXAMS,
  gradeExam,
  isQuestionAnswered,
} from '../data/thcsExams';
import {
  loadManifestExternalExams,
  normalizeExamPayload,
} from '../data/externalExams';
import {
  exportAttemptHistoryCsv,
  exportExamResultCsv,
} from '../utils/csvExport';
import {
  ALL_GRADES,
  ALL_TERMS,
  HIGH_SUBJECTS,
  MIDDLE_SUBJECTS,
  PRIMARY_SUBJECTS,
  TERM_LABELS,
  getLevelName,
  getSubjectsForGrade,
} from '../data/exams/curriculumMeta';
import { ExamDiagram } from './ExamDiagram';
import { MathText } from './MathText';

const ATTEMPTS_STORAGE_KEY = 'onthi2026_thcs_attempts_v1';
const CUSTOM_EXAMS_STORAGE_KEY = 'onthi2026_generated_exams_v1';
const MAX_SAVED_ATTEMPTS = 15;
const MAX_CUSTOM_EXAMS = 30;

const ALL_UNIQUE_SUBJECTS: string[] = Array.from(
  new Set<string>([...PRIMARY_SUBJECTS, ...MIDDLE_SUBJECTS, ...HIGH_SUBJECTS])
);

interface ExamPracticeStudioProps {
  kb: KnowledgeBaseData;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatVnDecimal(value: number, digits: number): string {
  return value.toFixed(digits).replace('.', ',');
}

function formatPoints(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2).replace(/0$/, '').replace('.', ',');
}

function formatScoreByStyle(
  score: number,
  style: PracticeExam['scoringStyle']
): string {
  if (style === 'primary_integer') return String(Math.round(score));
  if (style === 'thpt_qd764') return formatVnDecimal(score, 2);
  return formatVnDecimal(score, 1);
}

function formatScoreByGrade(score: number, grade: number): string {
  if (grade <= 5) return String(Math.round(score));
  if (grade >= 10) return formatVnDecimal(score, 2);
  return formatVnDecimal(score, 1);
}

function loadSavedAttempts(): ExamAttemptRecord[] {
  try {
    const raw = localStorage.getItem(ATTEMPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExamAttemptRecord[]).slice(0, MAX_SAVED_ATTEMPTS) : [];
  } catch {
    return [];
  }
}

function loadCustomExams(): PracticeExam[] {
  try {
    const raw = localStorage.getItem(CUSTOM_EXAMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PracticeExam[]).slice(0, MAX_CUSTOM_EXAMS) : [];
  } catch {
    return [];
  }
}

export function ExamPracticeStudio({ kb }: ExamPracticeStudioProps) {
  const [gradeFilter, setGradeFilter] = useState<'all' | GradeNumber>('all');
  const [termFilter, setTermFilter] = useState<'all' | ExamTerm>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [examMode, setExamMode] = useState<'timed' | 'relaxed'>('timed');

  const [customExams, setCustomExams] = useState<PracticeExam[]>(() => loadCustomExams());
  const [manifestExams, setManifestExams] = useState<PracticeExam[]>([]);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);
  const [genGrade, setGenGrade] = useState<GradeNumber>(9);
  const [genSubject, setGenSubject] = useState<string>('Toán học');
  const [genTerm, setGenTerm] = useState<ExamTerm>('cuoi_hk1');
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [lastCreatedExamId, setLastCreatedExamId] = useState<string | null>(null);
  const [showGenerateModal, setShowGenerateModal] = useState(false);

  const [activeExam, setActiveExam] = useState<PracticeExam | null>(null);
  const [phase, setPhase] = useState<'catalog' | 'taking' | 'submitted'>('catalog');

  const [answers, setAnswers] = useState<Record<string, StudentAnswer>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong' | 'flagged'>('all');
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>(() => loadSavedAttempts());

  useEffect(() => {
    let mounted = true;
    loadManifestExternalExams().then((loaded) => {
      if (mounted && loaded.length > 0) {
        setManifestExams(loaded);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const allExams = useMemo(() => {
    const seen = new Set<string>();
    const combined: PracticeExam[] = [];
    for (const exam of [...customExams, ...manifestExams, ...ALL_PRACTICE_EXAMS]) {
      if (!seen.has(exam.id)) {
        seen.add(exam.id);
        combined.push(exam);
      }
    }
    return combined;
  }, [customExams, manifestExams]);

  const availableSubjectsForFilter = useMemo(() => {
    if (gradeFilter === 'all') return ALL_UNIQUE_SUBJECTS;
    return [...getSubjectsForGrade(gradeFilter)];
  }, [gradeFilter]);

  const generatorSubjects = useMemo(() => [...getSubjectsForGrade(genGrade)], [genGrade]);

  const handleGradeFilterChange = (nextGrade: 'all' | GradeNumber) => {
    setGradeFilter(nextGrade);
    if (nextGrade !== 'all') {
      const validSubjects = getSubjectsForGrade(nextGrade);
      if (subjectFilter !== 'all' && !validSubjects.includes(subjectFilter)) {
        setSubjectFilter('all');
      }
      setGenGrade(nextGrade);
      if (!validSubjects.includes(genSubject)) {
        setGenSubject(validSubjects[0]);
      }
    }
  };

  const handleTermFilterChange = (nextTerm: 'all' | ExamTerm) => {
    setTermFilter(nextTerm);
    if (nextTerm !== 'all') {
      setGenTerm(nextTerm);
    }
  };

  const handleSubjectFilterChange = (nextSubject: string) => {
    setSubjectFilter(nextSubject);
    if (nextSubject !== 'all' && generatorSubjects.includes(nextSubject)) {
      setGenSubject(nextSubject);
    }
  };

  const handleGenGradeChange = (nextGrade: GradeNumber) => {
    setGenGrade(nextGrade);
    const valid = getSubjectsForGrade(nextGrade);
    if (!valid.includes(genSubject)) {
      setGenSubject(valid[0]);
    }
  };

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allExams.filter((exam) => {
      if (gradeFilter !== 'all' && exam.grade !== gradeFilter) return false;
      if (termFilter !== 'all' && exam.term !== termFilter) return false;
      if (subjectFilter !== 'all' && exam.subject !== subjectFilter) return false;
      if (q) {
        const hay = `${exam.title} ${exam.subject} ${exam.textbookScope} ${exam.description} lớp ${exam.grade}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allExams, gradeFilter, termFilter, subjectFilter, searchQuery]);

  const generateExtraExam = async (
    targetGrade: GradeNumber,
    targetSubject: string,
    targetTerm: ExamTerm
  ) => {
    setIsGenerating(true);
    setGenError(null);
    setLastCreatedExamId(null);

    try {
      const existingSameCombo = allExams.filter(
        (e) => e.grade === targetGrade && e.subject === targetSubject && e.term === targetTerm
      ).length;
      const variantNumber = existingSameCombo + 1;

      const resp = await fetch('/api/generate-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade: targetGrade,
          subject: targetSubject,
          term: targetTerm,
          variantNumber,
        }),
      });

      const payload = (await resp.json().catch(() => ({}))) as {
        exam?: PracticeExam;
        error?: string;
      };

      if (!resp.ok || !payload.exam) {
        throw new Error(
          payload.error ||
            (resp.status === 404
              ? 'Tính năng tạo đề bằng AI cần máy chủ backend. Khi dùng bản Web tĩnh/PWA, bạn vẫn làm được toàn bộ đề có sẵn và có thể bấm "Nhập file .json" để nạp thêm đề cục bộ.'
              : 'Không thể tạo thêm đề mới lúc này. Vui lòng thử lại sau.')
        );
      }

      const created = payload.exam;
      setCustomExams((prev) => {
        const next = [created, ...prev].slice(0, MAX_CUSTOM_EXAMS);
        try {
          localStorage.setItem(CUSTOM_EXAMS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });

      setGradeFilter(targetGrade);
      setSubjectFilter(targetSubject);
      setTermFilter(targetTerm);
      setSearchQuery('');
      setLastCreatedExamId(created.id);
      setShowGenerateModal(false);
    } catch (err: unknown) {
      setGenError(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối máy chủ tạo đề. Học sinh có thể chọn bộ đề có sẵn hoặc nhập file .json cục bộ.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImportJsonFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setGenError(null);
    setImportNotice(null);

    const imported: PracticeExam[] = [];
    const errors: string[] = [];

    for (const file of Array.from(fileList)) {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as unknown;
        const examsFromFile = normalizeExamPayload(parsed, file.name, true);
        imported.push(...examsFromFile);
      } catch (err: unknown) {
        errors.push(
          `${file.name}: ${err instanceof Error ? err.message : 'Tệp JSON không hợp lệ.'}`
        );
      }
    }

    if (jsonFileInputRef.current) {
      jsonFileInputRef.current.value = '';
    }

    if (imported.length > 0) {
      setCustomExams((prev) => {
        const next = [...imported, ...prev].slice(0, MAX_CUSTOM_EXAMS);
        try {
          localStorage.setItem(CUSTOM_EXAMS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
      const first = imported[0];
      setGradeFilter(first.grade);
      setSubjectFilter(first.subject);
      setTermFilter(first.term);
      setSearchQuery('');
      setLastCreatedExamId(first.id);
      setImportNotice(`Đã nhập thành công ${imported.length} bộ đề từ tệp .json cục bộ.`);
    }

    if (errors.length > 0) {
      setGenError(errors.join(' '));
    }
  };

  const deleteCustomExam = (examId: string) => {
    setCustomExams((prev) => {
      const next = prev.filter((e) => e.id !== examId);
      try {
        localStorage.setItem(CUSTOM_EXAMS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (lastCreatedExamId === examId) {
      setLastCreatedExamId(null);
    }
  };

  const startExam = (exam: PracticeExam) => {
    setActiveExam(exam);
    setAnswers({});
    setFlaggedIds({});
    setCurrentIndex(0);
    setViewMode('single');
    setRemainingSeconds(exam.durationMinutes * 60);
    setElapsedSeconds(0);
    setIsPaused(false);
    setShowSubmitModal(false);
    setShowExitModal(false);
    setReviewFilter('all');
    setPhase('taking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const finalizeSubmission = (
    examToGrade: PracticeExam,
    currentAnswers: Record<string, StudentAnswer>,
    spent: number
  ) => {
    const summary = gradeExam(examToGrade, currentAnswers);
    const record: ExamAttemptRecord = {
      id: `${examToGrade.id}-${Date.now()}`,
      examId: examToGrade.id,
      examTitle: examToGrade.title,
      grade: examToGrade.grade,
      subject: examToGrade.subject,
      term: examToGrade.term,
      score: summary.totalRounded,
      maxScore: summary.maxScore,
      elapsedSeconds: spent,
      completedAt: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      mode: examMode,
    };
    setAttempts((prev) => {
      const next = [record, ...prev].slice(0, MAX_SAVED_ATTEMPTS);
      try {
        localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    setShowSubmitModal(false);
    setPhase('submitted');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (phase !== 'taking' || !activeExam || isPaused) return;

    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (examMode === 'timed') {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            window.clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, activeExam, isPaused, examMode]);

  useEffect(() => {
    if (
      phase === 'taking' &&
      activeExam &&
      examMode === 'timed' &&
      remainingSeconds === 0 &&
      elapsedSeconds > 0
    ) {
      finalizeSubmission(activeExam, answers, elapsedSeconds);
    }
  }, [phase, activeExam, examMode, remainingSeconds, elapsedSeconds, answers]);

  const answeredCount = useMemo(() => {
    if (!activeExam) return 0;
    return activeExam.questions.filter((q) => isQuestionAnswered(q, answers[q.id])).length;
  }, [activeExam, answers]);

  const flaggedCount = useMemo(() => {
    return Object.values(flaggedIds).filter(Boolean).length;
  }, [flaggedIds]);

  const summary = useMemo(() => {
    if (!activeExam || phase !== 'submitted') return null;
    return gradeExam(activeExam, answers);
  }, [activeExam, phase, answers]);

  const setMcqAnswer = (questionId: string, selectedIndex: number) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { type: 'mcq', selectedIndex },
    }));
  };

  const setTrueFalseChoice = (
    questionId: string,
    label: 'a' | 'b' | 'c' | 'd',
    value: boolean
  ) => {
    setAnswers((prev) => {
      const existing = prev[questionId];
      const prevChoices = existing?.type === 'true_false' ? existing.choices : {};
      return {
        ...prev,
        [questionId]: {
          type: 'true_false',
          choices: { ...prevChoices, [label]: value },
        },
      };
    });
  };

  const setShortAnswer = (questionId: string, value: string) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { type: 'short_answer', value },
    }));
  };

  const toggleFlag = (questionId: string) => {
    setFlaggedIds((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  };

  const clearHistory = () => {
    setAttempts([]);
    try {
      localStorage.removeItem(ATTEMPTS_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const resetAllFilters = () => {
    setGradeFilter('all');
    setTermFilter('all');
    setSubjectFilter('all');
    setSearchQuery('');
  };

  const getPartStrategyTip = (part: 1 | 2 | 3) => {
    if (part === 1) return kb.parent_checklists.exam_strategy_tips.phan_1;
    if (part === 2) return kb.parent_checklists.exam_strategy_tips.phan_2;
    return kb.parent_checklists.exam_strategy_tips.phan_3;
  };

  const getPartLabel = (part: 1 | 2 | 3) => {
    if (part === 1) return 'Phần I · Trắc nghiệm 4 lựa chọn';
    if (part === 2) return 'Phần II · Trắc nghiệm Đúng / Sai';
    return 'Phần III · Trả lời ngắn';
  };

  const openGenerateModal = () => {
    const nextGrade: GradeNumber = gradeFilter === 'all' ? genGrade : gradeFilter;
    const validSubjects = getSubjectsForGrade(nextGrade);
    const nextSubject =
      subjectFilter !== 'all' && validSubjects.includes(subjectFilter)
        ? subjectFilter
        : validSubjects.includes(genSubject)
          ? genSubject
          : validSubjects[0];
    const nextTerm: ExamTerm = termFilter === 'all' ? genTerm : termFilter;

    setGenGrade(nextGrade);
    setGenSubject(nextSubject);
    setGenTerm(nextTerm);
    setGenError(null);
    setShowGenerateModal(true);
  };

  useEffect(() => {
    if (!showGenerateModal && !showSubmitModal && !showExitModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showGenerateModal && !isGenerating) {
        setShowGenerateModal(false);
      } else if (showSubmitModal) {
        setShowSubmitModal(false);
      } else if (showExitModal) {
        setShowExitModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGenerateModal, showSubmitModal, showExitModal, isGenerating]);

  const lastCreatedExam = useMemo(
    () => (lastCreatedExamId ? customExams.find((e) => e.id === lastCreatedExamId) ?? null : null),
    [lastCreatedExamId, customExams]
  );

  if (phase === 'catalog' || !activeExam) {
    const quickGenGrade: GradeNumber = gradeFilter === 'all' ? genGrade : gradeFilter;
    const quickGenTerm: ExamTerm = termFilter === 'all' ? genTerm : termFilter;
    const quickGenValidSubjects = getSubjectsForGrade(quickGenGrade);
    const quickGenSubject =
      subjectFilter !== 'all' && quickGenValidSubjects.includes(subjectFilter)
        ? subjectFilter
        : quickGenValidSubjects.includes(genSubject)
          ? genSubject
          : quickGenValidSubjects[0];

    return (
      <div className="space-y-8">
        <div className="flex flex-col gap-6 border-b border-slate-200 pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <p className="text-sm font-medium text-sky-700">
              Ngân hàng luyện đề trực tuyến · Lớp 4 đến Lớp 12 · Chương trình GDPT 2018 (SGK Kết nối tri thức)
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Luyện đề giữa kỳ &amp; cuối kỳ tất cả môn học
            </h1>
            <p className="text-base leading-relaxed text-slate-600">
              Tự chọn theo khối lớp (4–12), kỳ kiểm tra (Giữa/Cuối HK1 &amp; HK2) và môn học. Hệ
              thống tự động bấm giờ, chấm điểm đúng chuẩn từng cấp (TT 27/2020, TT 22/2021, QĐ 764)
              và cho phép tạo thêm nhiều đề luyện tập bất cứ lúc nào.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
              role="group"
              aria-label="Chọn chế độ thời gian"
            >
              <button
                type="button"
                onClick={() => setExamMode('timed')}
                className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  examMode === 'timed'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bấm giờ chuẩn
              </button>
              <button
                type="button"
                onClick={() => setExamMode('relaxed')}
                className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  examMode === 'relaxed'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Luyện không áp lực
              </button>
            </div>
          </div>
        </div>

        {/* Filter Bar: Grade + Term + Subject + Search */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">1. Chọn khối lớp (Lớp 4 – Lớp 12)</span>
              <span className="text-xs text-slate-500">
                {gradeFilter === 'all'
                  ? 'Tiểu học (4–5) · THCS (6–9) · THPT (10–12)'
                  : `${getLevelName(gradeFilter)} · Lớp ${gradeFilter}`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo lớp">
              <button
                type="button"
                onClick={() => handleGradeFilterChange('all')}
                className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  gradeFilter === 'all'
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Tất cả lớp
              </button>
              {ALL_GRADES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleGradeFilterChange(g)}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    gradeFilter === g
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Lớp {g}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 border-t border-slate-100 pt-4 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-6">
              <span className="block text-xs font-semibold text-slate-700">
                2. Chọn kỳ kiểm tra
              </span>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo kỳ kiểm tra">
                <button
                  type="button"
                  onClick={() => handleTermFilterChange('all')}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    termFilter === 'all'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Tất cả kỳ
                </button>
                {ALL_TERMS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTermFilterChange(t)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      termFilter === t
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {TERM_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 lg:col-span-3">
              <label htmlFor="subject-filter-select" className="block text-xs font-semibold text-slate-700">
                3. Chọn môn học
              </label>
              <select
                id="subject-filter-select"
                value={subjectFilter}
                onChange={(e) => handleSubjectFilterChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="all">Tất cả môn học ({availableSubjectsForFilter.length} môn)</option>
                {availableSubjectsForFilter.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 lg:col-span-3">
              <label htmlFor="exam-search-input" className="block text-xs font-semibold text-slate-700">
                Tìm theo chủ đề / mã đề
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="exam-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="VD: Phân số, Thales, QĐ 764..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <input
                  ref={jsonFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  multiple
                  onChange={(e) => void handleImportJsonFiles(e.target.files)}
                  className="sr-only"
                  aria-label="Chọn tệp đề thi .json từ máy"
                />
                <button
                  type="button"
                  onClick={() => jsonFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Nhập file .json
                </button>
                <button
                  type="button"
                  onClick={openGenerateModal}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-600 bg-sky-50 px-3.5 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Tạo đề mới
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-800 tabular-nums">
                Đang hiển thị {filteredExams.length}/{allExams.length} đề
              </span>
              {(gradeFilter !== 'all' || termFilter !== 'all' || subjectFilter !== 'all' || searchQuery) && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="font-medium text-sky-700 hover:text-sky-800"
                  >
                    Đặt lại bộ lọc
                  </button>
                </>
              )}
            </div>
            <span>
              Lưu ý: Đây là đề tự luyện mô phỏng bám SGK Kết nối tri thức, không phải đề gốc Sở GDĐT.
            </span>
          </div>
        </section>

        {genError && !showGenerateModal && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
            <span>{genError}</span>
            <button
              type="button"
              onClick={() => setGenError(null)}
              className="text-rose-700 hover:text-rose-900"
              aria-label="Đóng thông báo lỗi"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {lastCreatedExam && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
            <span>
              {importNotice ? `${importNotice} ` : 'Đã tạo thành công: '}
              <strong>{lastCreatedExam.title}</strong> ({lastCreatedExam.questions.length} câu).
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => startExam(lastCreatedExam)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
              >
                Làm ngay
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setLastCreatedExamId(null);
                  setImportNotice(null);
                }}
                className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
                aria-label="Đóng thông báo"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Exam Grid */}
        {filteredExams.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-slate-900">
                Chưa có đề có sẵn đúng bộ lọc này
              </h2>
              <p className="mx-auto max-w-lg text-sm text-slate-600">
                Học sinh có thể bấm nút bên dưới để biên soạn ngay một bộ đề chuẩn chương trình Kết
                nối tri thức cho <strong>{quickGenSubject} lớp {quickGenGrade} ({TERM_LABELS[quickGenTerm]})</strong>,
                hoặc đặt lại bộ lọc để xem toàn bộ {allExams.length} đề hiện có.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => generateExtraExam(quickGenGrade, quickGenSubject, quickGenTerm)}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Đang tạo đề...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Tạo ngay đề {quickGenSubject} lớp {quickGenGrade} ({TERM_LABELS[quickGenTerm]})
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={resetAllFilters}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Xem tất cả bộ đề
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {filteredExams.map((exam) => (
              <article
                key={exam.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-sky-300"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                      <span className="font-semibold text-sky-700">Lớp {exam.grade}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-700">{exam.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>{TERM_LABELS[exam.term]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{exam.examCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{exam.durationMinutes} phút</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{exam.questions.length} câu</span>
                    </div>

                    {exam.isAiGenerated && (
                      <button
                        type="button"
                        onClick={() => deleteCustomExam(exam.id)}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-600 whitespace-nowrap shrink-0"
                        title="Xóa đề tự tạo này khỏi máy"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Xóa
                      </button>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">{exam.title}</h2>
                  <p className="text-sm leading-relaxed text-slate-600">{exam.description}</p>

                  <div className="rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
                    <p className="font-semibold text-slate-800">Phạm vi kiến thức:</p>
                    <p className="mt-1">{exam.textbookScope}</p>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">
                    {exam.scoringStyle === 'primary_integer'
                      ? 'Thang 10 điểm nguyên (TT 27/2020)'
                      : exam.scoringStyle === 'thpt_qd764'
                        ? 'Cấu trúc QĐ 764 (THPT)'
                        : 'Làm tròn 0,1 điểm (TT 22/2021)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => startExam(exam)}
                    className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0"
                  >
                    Bắt đầu làm bài
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Local history & privacy card */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">Lịch sử tự luyện trên máy này</h2>
              {attempts.length > 0 && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => exportAttemptHistoryCsv(attempts)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Xuất CSV
                  </button>
                  <button
                    type="button"
                    onClick={clearHistory}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0"
                  >
                    Xóa lịch sử cục bộ
                  </button>
                </div>
              )}
            </div>

            {attempts.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                Chưa có bài làm nào được lưu. Học sinh chọn một đề phía trên để bắt đầu làm thử.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-4 font-medium">Đề luyện tập</th>
                      <th className="py-2 pr-4 font-medium">Kỳ</th>
                      <th className="py-2 pr-4 font-medium">Điểm</th>
                      <th className="py-2 pr-4 font-medium">Thời gian</th>
                      <th className="py-2 font-medium">Lúc nộp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attempts.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-4 font-medium text-slate-900">{a.examTitle}</td>
                        <td className="py-2.5 pr-4 text-xs text-slate-600 whitespace-nowrap">
                          {a.term && TERM_LABELS[a.term] ? TERM_LABELS[a.term] : 'Học kỳ'}
                        </td>
                        <td className="py-2.5 pr-4 font-mono font-semibold text-sky-700 tabular-nums whitespace-nowrap">
                          {formatScoreByGrade(a.score, a.grade)} / {a.maxScore}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {formatClock(a.elapsedSeconds)}
                        </td>
                        <td className="py-2.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {a.completedAt}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
            <div className="flex items-center gap-2 text-emerald-700">
              <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900">Riêng tư &amp; Giảm áp lực</h2>
            </div>
            <p className="text-sm leading-relaxed text-slate-600">
              Không yêu cầu nhập họ tên, lớp học hay số điện thoại của học sinh. Lịch sử làm bài và
              các đề tự tạo chỉ lưu cục bộ trên trình duyệt này và có thể xóa bất cứ lúc nào theo
              tinh thần Luật Bảo vệ dữ liệu cá nhân 2025 (91/2025/QH15).
            </p>
          </div>
        </div>

        {/* Dedicated Create Exam Modal */}
        {showGenerateModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="generate-exam-modal-title"
            onClick={() => {
              if (!isGenerating) setShowGenerateModal(false);
            }}
          >
            <div
              className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="space-y-1">
                  <h2
                    id="generate-exam-modal-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    Tạo đề mới theo yêu cầu
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Chọn lớp, môn học và kỳ kiểm tra để biên soạn thêm đề tự luyện mô phỏng bám SGK
                    Kết nối tri thức kèm đáp án chi tiết.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => setShowGenerateModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                  aria-label="Đóng cửa sổ tạo đề mới"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="modal-gen-grade" className="block text-xs font-semibold text-slate-700">
                    1. Chọn khối lớp
                  </label>
                  <select
                    id="modal-gen-grade"
                    value={genGrade}
                    disabled={isGenerating}
                    onChange={(e) => handleGenGradeChange(Number(e.target.value) as GradeNumber)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-sky-600 focus:outline-none disabled:bg-slate-50"
                  >
                    {ALL_GRADES.map((g) => (
                      <option key={g} value={g}>
                        Lớp {g} ({getLevelName(g)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="modal-gen-subject" className="block text-xs font-semibold text-slate-700">
                    2. Chọn môn học ({getLevelName(genGrade)})
                  </label>
                  <select
                    id="modal-gen-subject"
                    value={genSubject}
                    disabled={isGenerating}
                    onChange={(e) => setGenSubject(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-sky-600 focus:outline-none disabled:bg-slate-50"
                  >
                    {generatorSubjects.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="modal-gen-term" className="block text-xs font-semibold text-slate-700">
                    3. Chọn kỳ kiểm tra
                  </label>
                  <select
                    id="modal-gen-term"
                    value={genTerm}
                    disabled={isGenerating}
                    onChange={(e) => setGenTerm(e.target.value as ExamTerm)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-sky-600 focus:outline-none disabled:bg-slate-50"
                  >
                    {ALL_TERMS.map((t) => (
                      <option key={t} value={t}>
                        {TERM_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                {genError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
                    {genError}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => setShowGenerateModal(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => generateExtraExam(genGrade, genSubject, genTerm)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Đang biên soạn đề...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Tạo đề mới
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (phase === 'submitted' && summary) {
    const percentage = Math.round((summary.totalRounded / summary.maxScore) * 100);
    const feedback =
      summary.totalRounded >= 8.5
        ? 'Làm bài rất vững! Em hãy xem lại các câu còn phân vân để giữ phong độ ổn định nhé.'
        : summary.totalRounded >= 6.5
          ? 'Kết quả khá tốt! Xem kỹ hướng dẫn giải các câu sai sẽ giúp em cải thiện rất nhanh.'
          : 'Khởi đầu đáng khích lệ! Luyện đề để phát hiện lỗ hổng sớm mới là mục tiêu quan trọng nhất, đừng tạo áp lực điểm số nhé.';

    const reviewQuestions = activeExam.questions.filter((q) => {
      const res = summary.resultsByQuestion[q.id];
      if (reviewFilter === 'wrong') return !res?.isFullyCorrect;
      if (reviewFilter === 'flagged') return Boolean(flaggedIds[q.id]);
      return true;
    });

    const visiblePartsCount =
      (summary.partScores.part1.total > 0 ? 1 : 0) +
      (summary.partScores.part2.total > 0 ? 1 : 0) +
      (summary.partScores.part3.total > 0 ? 1 : 0);

    const partsGridClass =
      visiblePartsCount >= 3
        ? 'sm:grid-cols-3'
        : visiblePartsCount === 2
          ? 'sm:grid-cols-2'
          : 'sm:grid-cols-1';

    const scoreHeadingLabel =
      activeExam.scoringStyle === 'primary_integer'
        ? 'Điểm nguyên (TT 27/2020 — không thập phân)'
        : activeExam.scoringStyle === 'thpt_qd764'
          ? 'Điểm chuẩn QĐ 764 (THPT)'
          : 'Điểm làm tròn 0,1 (TT 22/2021)';

    return (
      <div className="space-y-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                <span>Kết quả bài làm</span>
                <span aria-hidden="true">·</span>
                <span>Lớp {activeExam.grade}</span>
                <span aria-hidden="true">·</span>
                <span>{TERM_LABELS[activeExam.term]}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Thời gian: {formatClock(elapsedSeconds)}</span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                {activeExam.title}
              </h1>
              <p className="max-w-2xl text-[15px] leading-relaxed text-slate-600">{feedback}</p>
            </div>

            <div className="flex items-center gap-6 border-t border-slate-100 pt-4 lg:border-t-0 lg:pt-0">
              <div className="text-left lg:text-right">
                <p className="text-xs font-medium text-slate-500">{scoreHeadingLabel}</p>
                <p className="mt-1 text-4xl font-extrabold tracking-tight text-sky-700 tabular-nums">
                  {formatScoreByStyle(summary.totalRounded, activeExam.scoringStyle)}
                  <span className="text-lg font-semibold text-slate-400">
                    {' '}/ {formatPoints(summary.maxScore)}
                  </span>
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {activeExam.scoringStyle === 'primary_integer'
                    ? `TT 27/2020 đã bỏ quy định "không cho điểm 0" (${percentage}%)`
                    : `Điểm gốc: ${formatVnDecimal(summary.totalRaw, 2)} (${percentage}%)`}
                </p>
              </div>
            </div>
          </div>

          <div className={`mt-6 grid gap-4 border-t border-slate-100 pt-6 ${partsGridClass}`}>
            {summary.partScores.part1.total > 0 && (
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">Phần I · Trắc nghiệm A–D</p>
                <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                  {activeExam.scoringStyle === 'primary_integer'
                    ? `${summary.partScores.part1.earned} / ${summary.partScores.part1.max} đ`
                    : `${formatVnDecimal(summary.partScores.part1.earned, 2)} / ${formatVnDecimal(summary.partScores.part1.max, 2)} đ`}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                  Đúng {summary.partScores.part1.correct}/{summary.partScores.part1.total} câu
                </p>
              </div>
            )}
            {summary.partScores.part2.total > 0 && (
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">
                  Phần II · Đúng / Sai (bậc thang 0,1 · 0,25 · 0,5 · 1,0)
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                  {formatVnDecimal(summary.partScores.part2.earned, 2)} / {formatVnDecimal(summary.partScores.part2.max, 2)} đ
                </p>
                <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                  Đúng trọn 4 ý: {summary.partScores.part2.fullyCorrect}/{summary.partScores.part2.total} câu
                </p>
              </div>
            )}
            {summary.partScores.part3.total > 0 && (
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">
                  {activeExam.scoringStyle === 'primary_integer'
                    ? 'Phần điền đáp số / Trả lời ngắn'
                    : 'Phần III · Trả lời ngắn'}
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                  {activeExam.scoringStyle === 'primary_integer'
                    ? `${summary.partScores.part3.earned} / ${summary.partScores.part3.max} đ`
                    : `${formatVnDecimal(summary.partScores.part3.earned, 2)} / ${formatVnDecimal(summary.partScores.part3.max, 2)} đ`}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                  Đúng {summary.partScores.part3.correct}/{summary.partScores.part3.total} câu
                </p>
              </div>
            )}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-500">{activeExam.policyNote}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => startExam(activeExam)}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Làm lại đề này
            </button>
            <button
              type="button"
              onClick={() => exportExamResultCsv(activeExam, summary, answers, elapsedSeconds)}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Xuất kết quả CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setPhase('catalog');
                setActiveExam(null);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Chọn đề khác
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl font-bold text-slate-900">Xem lại đáp án &amp; hướng dẫn giải</h2>
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'all', label: `Tất cả (${activeExam.questions.length})` },
                  {
                    id: 'wrong',
                    label: `Chưa trọn điểm (${
                      activeExam.questions.filter(
                        (q) => !summary.resultsByQuestion[q.id]?.isFullyCorrect
                      ).length
                    })`,
                  },
                  { id: 'flagged', label: `Đã đánh dấu (${flaggedCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReviewFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    reviewFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {reviewQuestions.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Không có câu hỏi nào thuộc bộ lọc này.
            </div>
          ) : (
            <div className="space-y-4">
              {reviewQuestions.map((q) => {
                const idx = activeExam.questions.findIndex((item) => item.id === q.id);
                const result = summary.resultsByQuestion[q.id];
                const ans = answers[q.id];
                return (
                  <article
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                        <span className="font-bold text-slate-900 tabular-nums">Câu {idx + 1}</span>
                        <span aria-hidden="true">·</span>
                        <span>{q.topic}</span>
                        <span aria-hidden="true">·</span>
                        <span>{getPartLabel(q.part)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        {result?.isFullyCorrect ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Đạt {formatPoints(result.earned)}/{formatPoints(result.maxPoints)} đ
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700">
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            Đạt {formatPoints(result?.earned ?? 0)}/{formatPoints(q.points)} đ
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-base font-medium leading-relaxed text-slate-900">
                      <MathText text={q.prompt} />
                    </div>
                    {q.diagram && <ExamDiagram kind={q.diagram} />}

                    {q.type === 'mcq' && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {q.options.map((opt, optIdx) => {
                          const isStudent = ans?.type === 'mcq' && ans.selectedIndex === optIdx;
                          const isRight = q.correctIndex === optIdx;
                          const letter = ['A', 'B', 'C', 'D'][optIdx];
                          return (
                            <div
                              key={letter}
                              className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${
                                isRight
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950 font-medium'
                                  : isStudent
                                    ? 'border-rose-300 bg-rose-50 text-rose-950'
                                    : 'border-slate-200 bg-white text-slate-600'
                              }`}
                            >
                              <span className="min-w-0">
                                <strong className="mr-2 font-mono">{letter}.</strong>
                                <MathText text={opt} />
                              </span>
                              {isRight && (
                                <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                                  Đáp án đúng
                                </span>
                              )}
                              {!isRight && isStudent && (
                                <span className="text-xs font-semibold text-rose-700 whitespace-nowrap shrink-0">
                                  Bạn chọn
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {q.type === 'true_false' && (
                      <div className="space-y-2">
                        {q.statements.map((st) => {
                          const studentVal =
                            ans?.type === 'true_false' ? ans.choices[st.label] : undefined;
                          const matched = studentVal === st.correct;
                          return (
                            <div
                              key={st.label}
                              className={`flex flex-col gap-2 rounded-xl border p-3.5 text-sm sm:flex-row sm:items-center sm:justify-between ${
                                matched
                                  ? 'border-emerald-200 bg-emerald-50/50'
                                  : 'border-rose-200 bg-rose-50/50'
                              }`}
                            >
                              <p className="min-w-0 text-slate-800">
                                <strong className="mr-1.5 font-mono">{st.label})</strong>
                                <MathText text={st.text} />
                              </p>
                              <div className="flex items-center gap-3 text-xs font-medium whitespace-nowrap shrink-0">
                                <span className="text-slate-600">
                                  Bạn chọn:{' '}
                                  <strong>
                                    {studentVal === undefined
                                      ? 'Chưa chọn'
                                      : studentVal
                                        ? 'Đúng'
                                        : 'Sai'}
                                  </strong>
                                </span>
                                <span className={matched ? 'text-emerald-700' : 'text-rose-700'}>
                                  Đáp án: <strong>{st.correct ? 'Đúng' : 'Sai'}</strong>
                                </span>
                              </div>
                            </div>
                          );
                        })}
                        <p className="text-xs text-slate-500">
                          Số ý đúng: {result?.correctCount ?? 0}/4 ý (Thang bậc: 1 ý = 0,1 · 2 ý = 0,25 · 3 ý = 0,5 · 4 ý = 1,0)
                        </p>
                      </div>
                    )}

                    {q.type === 'short_answer' && (
                      <div className="flex flex-wrap items-center gap-6 rounded-xl bg-slate-50 p-4 text-[15px]">
                        <div>
                          <span className="text-slate-500">Câu trả lời của em: </span>
                          <strong className="font-semibold text-slate-900 tabular-nums">
                            {ans?.type === 'short_answer' && ans.value.trim()
                              ? ans.value
                              : 'Chưa điền'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Đáp án chuẩn: </span>
                          <strong className="font-semibold text-emerald-700 tabular-nums">
                            <MathText text={q.displayAnswer} />
                          </strong>
                        </div>
                      </div>
                    )}

                    <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
                      <span className="font-semibold text-slate-900">Hướng dẫn giải: </span>
                      <MathText text={q.explanation} />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Active exam-taking phase
  const currentQuestion = activeExam.questions[currentIndex];
  const isUrgent = examMode === 'timed' && remainingSeconds <= 60;
  const isWarning = examMode === 'timed' && remainingSeconds > 60 && remainingSeconds <= 300;
  const unansweredCount = activeExam.questions.length - answeredCount;

  const renderQuestionCard = (q: ExamQuestion, index: number) => {
    const ans = answers[q.id];
    const isFlagged = Boolean(flaggedIds[q.id]);

    return (
      <article
        key={q.id}
        className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
            <span className="text-sm font-bold text-slate-900 tabular-nums">
              Câu {index + 1}/{activeExam.questions.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-sky-700">{getPartLabel(q.part)}</span>
            <span aria-hidden="true">·</span>
            <span>{q.topic}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatPoints(q.points)} điểm</span>
          </div>

          <button
            type="button"
            onClick={() => toggleFlag(q.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isFlagged
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            {isFlagged ? 'Đã đánh dấu xem lại' : 'Đánh dấu xem lại'}
          </button>
        </div>

        <div className="text-base font-semibold leading-relaxed text-slate-900 sm:text-lg">
          <MathText text={q.prompt} />
        </div>

        {q.diagram && <ExamDiagram kind={q.diagram} />}

        {q.type === 'mcq' && (
          <div
            className="grid gap-3 sm:grid-cols-2"
            role="radiogroup"
            aria-label={`Lựa chọn cho câu ${index + 1}`}
          >
            {q.options.map((opt, optIdx) => {
              const selected = ans?.type === 'mcq' && ans.selectedIndex === optIdx;
              const letter = ['A', 'B', 'C', 'D'][optIdx];
              return (
                <button
                  key={letter}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setMcqAnswer(q.id, optIdx)}
                  className={`flex min-h-13 items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-[15px] transition-colors ${
                    selected
                      ? 'border-sky-600 bg-sky-50 text-sky-950 font-semibold'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                      selected ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="min-w-0 leading-relaxed">
                    <MathText text={opt} />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {q.type === 'true_false' && (
          <div className="space-y-3">
            {q.statements.map((st) => {
              const chosen = ans?.type === 'true_false' ? ans.choices[st.label] : undefined;
              return (
                <div
                  key={st.label}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="min-w-0 text-[15px] leading-relaxed text-slate-800">
                    <strong className="mr-1.5 font-mono text-slate-900">{st.label})</strong>
                    <MathText text={st.text} />
                  </p>
                  <div className="inline-flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTrueFalseChoice(q.id, st.label, true)}
                      className={`min-h-10 rounded-lg border px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        chosen === true
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Đúng
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrueFalseChoice(q.id, st.label, false)}
                      className={`min-h-10 rounded-lg border px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        chosen === false
                          ? 'border-rose-600 bg-rose-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Sai
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {q.type === 'short_answer' && (
          <div className="space-y-2">
            <label htmlFor={`input-${q.id}`} className="block text-xs font-semibold text-slate-700">
              Nhập đáp số của em {q.unitHint ? `(${q.unitHint})` : ''}
            </label>
            <input
              id={`input-${q.id}`}
              type="text"
              value={ans?.type === 'short_answer' ? ans.value : ''}
              onChange={(e) => setShortAnswer(q.id, e.target.value)}
              placeholder="Gõ đáp số ngắn gọn tại đây..."
              className="w-full max-w-md rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-medium text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
            />
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Compact exam control strip */}
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-slate-900">{activeExam.title}</p>
            <p className="text-xs text-slate-500">
              Lớp {activeExam.grade} · {activeExam.subject} · {TERM_LABELS[activeExam.term]}
              <span className="mx-1.5" aria-hidden="true">·</span>
              Đã làm {answeredCount}/{activeExam.questions.length} câu
              <span className="mx-1.5" aria-hidden="true">·</span>
              Đánh dấu: {flaggedCount}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-semibold tabular-nums ${
                isUrgent
                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                  : isWarning
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-slate-50 text-slate-900'
              }`}
              aria-live="polite"
            >
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              {examMode === 'timed' ? (
                <span>
                  <span className="font-mono">{formatClock(remainingSeconds)}</span>
                  {isUrgent ? ' · Sắp hết giờ' : isWarning ? ' · Còn dưới 5 phút' : ''}
                </span>
              ) : (
                <span>
                  <span className="font-mono">{formatClock(elapsedSeconds)}</span> · Tự do
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {isPaused ? (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Tiếp tục
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  Tạm dừng
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setViewMode((v) => (v === 'single' ? 'all' : 'single'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {viewMode === 'single' ? (
                <>
                  <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
                  Xem cả đề
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Xem từng câu
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0"
            >
              Nộp bài
            </button>
          </div>
        </div>
      </div>

      {isPaused ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Đang tạm dừng làm bài</h2>
          <p className="mx-auto max-w-md text-sm text-slate-600">
            Đồng hồ đã tạm nghỉ để em uống nước hoặc thư giãn mắt. Bài làm hiện tại vẫn được giữ
            nguyên.
          </p>
          <button
            type="button"
            onClick={() => setIsPaused(false)}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Quay lại làm bài
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left Stage (67%) */}
          <div className="space-y-5 lg:col-span-8">
            {viewMode === 'single' ? (
              <>
                {renderQuestionCard(currentQuestion, currentIndex)}
                <div className="flex items-center justify-between gap-4">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Câu trước
                  </button>

                  {currentIndex < activeExam.questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentIndex((i) => Math.min(activeExam.questions.length - 1, i + 1))
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      Câu tiếp theo
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowSubmitModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0"
                    >
                      Hoàn thành &amp; Nộp bài
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-5">
                {activeExam.questions.map((q, idx) => renderQuestionCard(q, idx))}
              </div>
            )}
          </div>

          {/* Right Control & Palette Deck (33%) */}
          <aside className="space-y-5 lg:col-span-4 lg:sticky lg:top-24">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Phiếu câu hỏi</h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {answeredCount}/{activeExam.questions.length}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {activeExam.questions.map((q, idx) => {
                  const done = isQuestionAnswered(q, answers[q.id]);
                  const flagged = Boolean(flaggedIds[q.id]);
                  const isCurrent = viewMode === 'single' && idx === currentIndex;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setViewMode('single');
                        setCurrentIndex(idx);
                      }}
                      className={`relative flex h-10 items-center justify-center rounded-lg border font-mono text-sm font-semibold transition-colors tabular-nums ${
                        isCurrent
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : done
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                      aria-label={`Câu ${idx + 1}${done ? ', đã trả lời' : ', chưa trả lời'}${flagged ? ', đã đánh dấu' : ''}`}
                    >
                      {idx + 1}
                      {flagged && (
                        <Bookmark
                          className="absolute -top-1 -right-1 h-3.5 w-3.5 fill-amber-500 text-amber-600"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>Ô xanh: Đã làm</span>
                <span>Ô trắng: Chưa làm</span>
                <span>Cờ vàng: Xem lại</span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">Mẹo làm bài cho phần này</h3>
              <p className="text-xs leading-relaxed text-slate-600">
                {getPartStrategyTip(currentQuestion.part)}
              </p>
              <p className="border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                {activeExam.policyNote}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                if (answeredCount > 0 || elapsedSeconds > 10) {
                  setShowExitModal(true);
                } else {
                  setPhase('catalog');
                  setActiveExam(null);
                }
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Thoát về danh sách đề
            </button>
          </aside>
        </div>
      )}

      {/* Exit Confirmation Modal */}
      {showExitModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-dialog-title"
          onClick={() => setShowExitModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h2 id="exit-dialog-title" className="text-lg font-bold text-slate-900">
                  Thoát khỏi bài đang làm?
                </h2>
                <p className="text-sm text-slate-600">
                  Em đã làm{' '}
                  <strong className="font-mono">
                    {answeredCount}/{activeExam.questions.length}
                  </strong>{' '}
                  câu. Nếu thoát ngay bây giờ, câu trả lời chưa nộp sẽ không được lưu lại.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitModal(false);
                  setPhase('catalog');
                  setActiveExam(null);
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Thoát không lưu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-dialog-title"
          onClick={() => setShowSubmitModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h2 id="submit-dialog-title" className="text-lg font-bold text-slate-900">
                  Xác nhận nộp bài?
                </h2>
                <p className="text-sm text-slate-600">
                  Em đã trả lời{' '}
                  <strong className="font-mono">
                    {answeredCount}/{activeExam.questions.length}
                  </strong>{' '}
                  câu.
                  {unansweredCount > 0 && ` Còn ${unansweredCount} câu chưa điền đáp án.`}
                  {flaggedCount > 0 && ` Có ${flaggedCount} câu đang đánh dấu xem lại.`}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Kiểm tra thêm
              </button>
              <button
                type="button"
                onClick={() => finalizeSubmission(activeExam, answers, elapsedSeconds)}
                className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
              >
                Nộp bài ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
