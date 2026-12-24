import type { ExamTerm, GradeNumber } from '../../types';

export const ALL_GRADES: GradeNumber[] = [4, 5, 6, 7, 8, 9, 10, 11, 12];

export const TERM_LABELS: Record<ExamTerm, string> = {
  giua_hk1: 'Giữa học kỳ 1',
  cuoi_hk1: 'Cuối học kỳ 1',
  giua_hk2: 'Giữa học kỳ 2',
  cuoi_hk2: 'Cuối học kỳ 2',
};

export const ALL_TERMS: ExamTerm[] = ['giua_hk1', 'cuoi_hk1', 'giua_hk2', 'cuoi_hk2'];

export const PRIMARY_SUBJECTS = [
  'Toán học',
  'Tiếng Việt',
  'Tiếng Anh',
  'Khoa học',
  'Lịch sử và Địa lí',
  'Tin học và Công nghệ',
] as const;

export const MIDDLE_SUBJECTS = [
  'Toán học',
  'Ngữ văn',
  'Tiếng Anh',
  'Khoa học tự nhiên',
  'Lịch sử và Địa lí',
  'GDCD',
  'Tin học',
] as const;

export const HIGH_SUBJECTS = [
  'Toán học',
  'Ngữ văn',
  'Tiếng Anh',
  'Vật lí',
  'Hóa học',
  'Sinh học',
  'Lịch sử',
  'Địa lí',
  'GDKT&PL',
  'Tin học',
] as const;

export function getSubjectsForGrade(grade: GradeNumber): readonly string[] {
  if (grade <= 5) return PRIMARY_SUBJECTS;
  if (grade <= 9) return MIDDLE_SUBJECTS;
  return HIGH_SUBJECTS;
}

export function getLevelName(grade: GradeNumber): 'Tiểu học' | 'THCS' | 'THPT' {
  if (grade <= 5) return 'Tiểu học';
  if (grade <= 9) return 'THCS';
  return 'THPT';
}

export function getScoringStyleForGrade(
  grade: GradeNumber
): 'primary_integer' | 'thcs_decimal' | 'thpt_qd764' {
  if (grade <= 5) return 'primary_integer';
  if (grade <= 9) return 'thcs_decimal';
  return 'thpt_qd764';
}

export function getPolicyNoteForExam(
  grade: GradeNumber,
  subject: string,
  term: ExamTerm
): string {
  const isFinal = term === 'cuoi_hk1' || term === 'cuoi_hk2';
  if (grade === 4) {
    return 'Đề tự luyện mô phỏng bám SGK Kết nối tri thức (lớp 4 do tổ chuyên môn nhà trường ra đề theo TT 27/2020 & TT 89/2026). Thang điểm 10 số nguyên; TT 27/2020 đã bỏ quy định "không cho điểm 0".';
  }
  if (grade === 5) {
    if (isFinal && (subject === 'Toán học' || subject === 'Tiếng Việt')) {
      return 'Đề tự luyện mô phỏng tại nhà (không phải đề gốc Sở GDĐT). Lớp 5 thi chung đề Sở môn Toán & Tiếng Việt cuối kỳ theo TT 89/2026. Thang điểm 10 số nguyên; TT 27/2020 đã bỏ quy định "không cho điểm 0".';
    }
    return 'Đề tự luyện mô phỏng bám SGK Kết nối tri thức theo TT 27/2020 & TT 89/2026. Thang điểm 10 số nguyên; TT 27/2020 đã bỏ quy định "không cho điểm 0".';
  }
  if (grade <= 8) {
    return `Đề tự luyện mô phỏng bám SGK Kết nối tri thức (lớp ${grade} do nhà trường ra đề theo TT 22/2021 & TT 89/2026). Thang điểm 10 làm tròn 1 chữ số thập phân.`;
  }
  if (grade === 9) {
    if (isFinal && (subject === 'Toán học' || subject === 'Ngữ văn' || subject === 'Tiếng Anh')) {
      return 'Đề tự luyện mô phỏng tại nhà (không phải đề gốc Sở GDĐT). Lớp 9 thuộc diện thi chung đề Sở cuối kỳ theo TT 89/2026 và giữ nguyên hệ số 3 (TT 22/2021).';
    }
    return 'Đề tự luyện mô phỏng bám SGK Kết nối tri thức lớp 9 theo TT 22/2021 & TT 89/2026. Bài cuối kỳ tính hệ số 3.';
  }
  if (grade <= 11) {
    return `Đề tự luyện mô phỏng lớp ${grade} theo SGK Kết nối tri thức và khuôn 4 phần CV 7991/BGDĐT-GDTrH (do nhà trường ra đề theo TT 89/2026). Phần II áp dụng bậc thang 0,1 · 0,25 · 0,5 · 1,0 cho từng câu.`;
  }
  return 'Đề tự luyện mô phỏng lớp 12 theo SGK Kết nối tri thức, TT 89/2026 (đề chung Sở cuối kỳ, hệ số 3) và cấu trúc QĐ 764/QĐ-BGDĐT (Phần II bậc thang 0,1/0,25/0,5/1,0; Phần III Toán 0,5 đ/câu, Lý/Hóa/Sinh/Địa 0,25 đ/câu).';
}
