export interface KnowledgeBaseData {
  metadata: {
    title: string;
    updated_date: string;
    academic_year: string;
    curriculum: string;
    unified_textbook: string;
    target_audience: string;
    intended_use: string;
    notes: string;
  };
  policy_updates_2026_2027: {
    unified_textbook: {
      decision: string;
      legal_basis: string[];
      book_series: string;
      legacy_books: string;
      price_adjustment: string;
      free_textbook_roadmap: {
        national: string;
        hcm_city: string;
      };
      math_vol1_scope_kntt: Record<string, string>;
    };
    circular_89_2026: {
      code: string;
      issued_date: string;
      effective_date: string;
      disambiguation: string;
      amends: string[];
      unchanged: string;
      common_final_exams: {
        grades: number[];
        owner: string;
        school_owned_grades: number[];
        recommended_subjects_cv_8677: {
          date: string;
          source: string;
          lop_5: string[];
          lop_9_12: string[];
        };
      };
      hk1_2026_2027_rollout: {
        hanoi: string;
        hcm: string;
        next_steps: string;
      };
      computer_based_testing: string;
      digital_transcript: string;
    };
  };
  exam_structures_by_level: Array<{
    level: string;
    regulations: string[];
    exam_author: string;
    duration_format: string;
    cognitive_levels?: string;
    scoring_note?: string;
    transfer_note?: string;
  }>;
  grade_10_entrance_reference: {
    policy_timeline: string;
    hcm_tb_3584_2026: {
      toan: string;
      ngu_van: string;
      tieng_anh: string;
    };
    hanoi_2024_2026: string;
    cnn_vnu_2026_via_tak12: string;
  };
  tn_thpt_qd_764_scoring: {
    subjects: Array<{
      subject: string;
      minutes: number;
      type: string;
      part_1: string | null;
      part_2: string | null;
      part_3: string | null;
      essay?: string;
    }>;
    true_false_step_scale: {
      '1_correct': number;
      '2_correct': number;
      '3_correct': number;
      '4_correct': number;
    };
    worked_example_math: {
      input: string;
      p1_score: number;
      p2_score: number;
      p3_score: number;
      total: number;
      common_errors: string[];
    };
  };
  merged_provinces_portals_2025: {
    effective_date: string;
    total_units: string;
    key_portals: Array<{
      province: string;
      merged_from: string;
      urls: string[];
    }>;
  };
  resource_directory: Array<{
    id: string;
    tier: string;
    name: string;
    urls: string[];
    grades: string;
    strengths: string;
    pricing_2026: string;
    trust_level: string;
  }>;
  domain_warnings: Array<{
    domain: string;
    warning: string;
  }>;
  child_data_privacy_law_91_2025: {
    law: string;
    key_articles: {
      dieu_24: string;
      dieu_9: string;
      dieu_4: string;
      dieu_8: string;
    };
    risk_stat: string;
    parent_rules: string[];
  };
  parent_checklists: {
    six_quality_criteria: string[];
    six_teacher_questions_grades_5_9_12: string[];
    exam_strategy_tips: {
      phan_1: string;
      phan_2: string;
      phan_3: string;
      phan_4: string;
    };
  };
  roadmap_3_weeks: Array<{
    week: number;
    goal: string;
    actions: string;
    sources: string[];
  }>;
}

export interface CsvResourceRow {
  id: string;
  tang_nguon: string;
  ten_nen_tang: string;
  url_chinh: string;
  khoi_lop: string;
  mon_hoc_the_manh: string;
  dinh_dang_chinh: string;
  mo_hinh_chi_phi: string;
  chi_phi_tham_khao_2026: string;
  do_tin_cay: string;
  luu_y_quan_trong: string;
}

export type AppSection = 'practice' | 'advisor' | 'resources' | 'policy' | 'scoring';

export type QuestionType = 'mcq' | 'true_false' | 'short_answer';

export type DiagramKind =
  | 'thales_triangle'
  | 'right_triangle_trig'
  | 'circle_chord_radius'
  | 'bar_chart_hours';

export interface McqQuestion {
  id: string;
  part: 1;
  type: 'mcq';
  topic: string;
  prompt: string;
  diagram?: DiagramKind;
  options: [string, string, string, string];
  correctIndex: number;
  points: number;
  explanation: string;
}

export interface TrueFalseStatement {
  label: 'a' | 'b' | 'c' | 'd';
  text: string;
  correct: boolean;
}

export interface TrueFalseQuestion {
  id: string;
  part: 2;
  type: 'true_false';
  topic: string;
  prompt: string;
  diagram?: DiagramKind;
  statements: [
    TrueFalseStatement,
    TrueFalseStatement,
    TrueFalseStatement,
    TrueFalseStatement,
  ];
  points: number;
  explanation: string;
}

export interface ShortAnswerQuestion {
  id: string;
  part: 3;
  type: 'short_answer';
  topic: string;
  prompt: string;
  diagram?: DiagramKind;
  acceptedAnswers: string[];
  displayAnswer: string;
  unitHint?: string;
  points: number;
  explanation: string;
}

export type ExamQuestion = McqQuestion | TrueFalseQuestion | ShortAnswerQuestion;

export type ExamTerm = 'giua_hk1' | 'cuoi_hk1' | 'giua_hk2' | 'cuoi_hk2';

export type GradeNumber = 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface PracticeExam {
  id: string;
  title: string;
  grade: GradeNumber;
  subject: string;
  term: ExamTerm;
  examCode: string;
  durationMinutes: number;
  scoringStyle: 'primary_integer' | 'thcs_decimal' | 'thpt_qd764';
  textbookScope: string;
  policyNote: string;
  description: string;
  isAiGenerated?: boolean;
  questions: ExamQuestion[];
}

export type StudentAnswer =
  | { type: 'mcq'; selectedIndex: number }
  | { type: 'true_false'; choices: Partial<Record<'a' | 'b' | 'c' | 'd', boolean>> }
  | { type: 'short_answer'; value: string };

export interface ExamAttemptRecord {
  id: string;
  examId: string;
  examTitle: string;
  grade: number;
  subject: string;
  term: ExamTerm;
  score: number;
  maxScore: number;
  elapsedSeconds: number;
  completedAt: string;
  mode: 'timed' | 'relaxed';
}
