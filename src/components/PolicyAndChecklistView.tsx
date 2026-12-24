import { useState } from 'react';
import { CheckSquare, ExternalLink, ShieldCheck, Square } from 'lucide-react';
import type { KnowledgeBaseData } from '../types';

const CHECKLIST_STORAGE_KEY = 'onthi2026_parent_checklist_v1';

interface PolicyAndChecklistViewProps {
  kb: KnowledgeBaseData;
}

function loadCheckedState(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function PolicyAndChecklistView({ kb }: PolicyAndChecklistViewProps) {
  const [selectedLevelIdx, setSelectedLevelIdx] = useState(2); // Default to THCS 6-8
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>(() =>
    loadCheckedState()
  );

  const toggleItem = (key: string) => {
    setCheckedItems((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const textbook = kb.policy_updates_2026_2027.unified_textbook;
  const c89 = kb.policy_updates_2026_2027.circular_89_2026;
  const provinces = kb.merged_provinces_portals_2025;
  const activeLevel = kb.exam_structures_by_level[selectedLevelIdx];
  const g10 = kb.grade_10_entrance_reference;
  const privacy = kb.child_data_privacy_law_91_2025;

  return (
    <div className="space-y-10">
      <div className="max-w-3xl space-y-2 border-b border-slate-200 pb-6">
        <p className="text-sm font-medium text-sky-700">
          Cập nhật chính sách năm học {kb.metadata.academic_year} · Xác minh đến 23/12/2026
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          3 trụ cột chính sách, cấu trúc đề và cẩm nang phụ huynh
        </h1>
        <p className="text-sm leading-relaxed text-slate-600">
          Tổng hợp ngắn gọn quy định SGK thống nhất, đề chung cấp Sở theo Thông tư 89/2026, danh
          bạ cổng Sở GDĐT sau sáp nhập 34 tỉnh/thành và quy tắc bảo vệ dữ liệu trẻ em.
        </p>
      </div>

      {/* 3 Policy Pillars */}
      <section className="grid gap-6 lg:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-sky-700">01. Sách giáo khoa thống nhất</p>
            <h2 className="text-lg font-bold text-slate-900">{textbook.book_series}</h2>
          </div>
          <p className="text-xs text-slate-500">{textbook.decision}</p>
          <ul className="space-y-2 text-sm leading-relaxed text-slate-700">
            <li>Cơ sở pháp lý: {textbook.legal_basis.join(', ')}.</li>
            <li>{textbook.price_adjustment}.</li>
            <li>{textbook.legacy_books}.</li>
            <li>
              <strong>Lộ trình TP.HCM:</strong> {textbook.free_textbook_roadmap.hcm_city}.
            </li>
            <li>
              <strong>Toàn quốc:</strong> {textbook.free_textbook_roadmap.national}.
            </li>
          </ul>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-sky-700">02. Đánh giá &amp; Đề chung Sở</p>
            <h2 className="text-lg font-bold text-slate-900">Thông tư {c89.code}</h2>
          </div>
          <p className="text-xs text-slate-500">
            Ban hành {c89.issued_date} · Hiệu lực {c89.effective_date}
          </p>
          <ul className="space-y-2 text-sm leading-relaxed text-slate-700">
            <li>
              <strong>Lớp thi đề chung Sở:</strong> Lớp {c89.common_final_exams.grades.join(', ')} (
              {c89.common_final_exams.owner}). Lớp {c89.common_final_exams.school_owned_grades.join(', ')} do trường ra đề.
            </li>
            <li>
              <strong>TP.HCM HK1:</strong> {c89.hk1_2026_2027_rollout.hcm}.
            </li>
            <li>
              <strong>Lưu ý quan trọng:</strong> {c89.unchanged}. {c89.disambiguation}.
            </li>
            <li>
              <strong>Thi trên máy tính:</strong> {c89.computer_based_testing}.
            </li>
          </ul>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-sky-700">03. Địa giới hành chính mới</p>
            <h2 className="text-lg font-bold text-slate-900">{provinces.total_units}</h2>
          </div>
          <p className="text-xs text-slate-500">Hiệu lực từ {provinces.effective_date}</p>
          <div className="space-y-2.5 text-sm text-slate-700">
            {provinces.key_portals.slice(0, 5).map((p) => (
              <div key={p.province} className="border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{p.province}</span>
                  <div className="flex flex-wrap gap-2">
                    {p.urls.map((u) => (
                      <a
                        key={u}
                        href={u}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline"
                      >
                        Cổng Sở
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-500">{p.merged_from}</p>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Exam Structure by Grade Level */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-900">
            Cấu trúc đề kiểm tra theo từng cấp học (Lớp 4–12)
          </h2>
          <p className="text-sm text-slate-600">
            Chọn khối lớp của con để xem đơn vị ra đề, định dạng bài thi và lưu ý chấm điểm.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1.5">
          {kb.exam_structures_by_level.map((item, idx) => (
            <button
              key={item.level}
              type="button"
              onClick={() => setSelectedLevelIdx(idx)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedLevelIdx === idx
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.level}
            </button>
          ))}
        </div>

        {activeLevel && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">Văn bản áp dụng</p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {activeLevel.regulations.join(' · ')}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Đơn vị ra đề</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-800">{activeLevel.exam_author}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Định dạng &amp; thời lượng</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-800">
                  {activeLevel.duration_format}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {activeLevel.cognitive_levels && (
                <div>
                  <p className="text-xs font-semibold text-slate-500">Mức độ nhận thức</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-800">
                    {activeLevel.cognitive_levels}
                  </p>
                </div>
              )}
              {activeLevel.scoring_note && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <p className="text-xs font-bold text-amber-900">Lưu ý chấm điểm</p>
                  <p className="mt-1 text-sm leading-relaxed text-amber-950">
                    {activeLevel.scoring_note}
                  </p>
                </div>
              )}
              {activeLevel.transfer_note && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold text-slate-800">Chuyển cấp vào lớp 6</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">
                    {activeLevel.transfer_note}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Grade 10 Entrance + 3-Week Roadmap */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Tham chiếu Tuyển sinh vào lớp 10</h2>
          <p className="text-sm leading-relaxed text-slate-700">{g10.policy_timeline}</p>
          <div className="space-y-3 border-t border-slate-100 pt-4 text-sm text-slate-700">
            <p>
              <strong>TP.HCM (TB 3584/2026) — Toán:</strong> {g10.hcm_tb_3584_2026.toan}
            </p>
            <p>
              <strong>Ngữ văn:</strong> {g10.hcm_tb_3584_2026.ngu_van}
            </p>
            <p>
              <strong>Tiếng Anh:</strong> {g10.hcm_tb_3584_2026.tieng_anh}
            </p>
            <p className="text-xs text-slate-500">
              <strong>Hà Nội 2024–2026:</strong> {g10.hanoi_2024_2026}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Lộ trình ôn tập 3 tuần nhẹ nhàng</h2>
          <div className="space-y-4">
            {kb.roadmap_3_weeks.map((step) => (
              <div key={step.week} className="rounded-xl bg-slate-50 p-4 space-y-1.5">
                <p className="text-xs font-bold text-sky-700">
                  Tuần {step.week} · {step.goal}
                </p>
                <p className="text-sm leading-relaxed text-slate-800">{step.actions}</p>
                <p className="text-xs text-slate-500">Nguồn gợi ý: {step.sources.join(' · ')}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Parent Checklists */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">6 tiêu chí chọn bộ đề chuẩn</h2>
            <p className="mt-1 text-xs text-slate-500">
              Đánh dấu kiểm tra khi chọn tải đề cho con (lưu cục bộ trên trình duyệt).
            </p>
          </div>
          <div className="space-y-2.5">
            {kb.parent_checklists.six_quality_criteria.map((item, idx) => {
              const key = `crit-${idx}`;
              const checked = Boolean(checkedItems[key]);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleItem(key)}
                  className="flex w-full items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-left text-sm text-slate-800 transition-colors hover:bg-slate-100/70"
                >
                  {checked ? (
                    <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  )}
                  <span className={checked ? 'line-through text-slate-400' : ''}>{item}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              6 câu hỏi phụ huynh lớp 5, 9, 12 nên hỏi giáo viên
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Chủ động xác nhận thông tin đề chung cấp Sở theo Thông tư 89/2026.
            </p>
          </div>
          <div className="space-y-2.5">
            {kb.parent_checklists.six_teacher_questions_grades_5_9_12.map((item, idx) => {
              const key = `q-${idx}`;
              const checked = Boolean(checkedItems[key]);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleItem(key)}
                  className="flex w-full items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-left text-sm text-slate-800 transition-colors hover:bg-slate-100/70"
                >
                  {checked ? (
                    <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  )}
                  <span className={checked ? 'line-through text-slate-400' : ''}>{item}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Child Data Privacy Law 91/2025/QH15 */}
      <section className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900">
              Bảo vệ dữ liệu cá nhân trẻ em khi ôn thi trực tuyến
            </h2>
            <p className="text-sm text-slate-600">{privacy.law}</p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-3 text-sm leading-relaxed text-slate-700">
            <p>
              <strong>Điều 24:</strong> {privacy.key_articles.dieu_24}.
            </p>
            <p>
              <strong>Điều 9:</strong> {privacy.key_articles.dieu_9}.
            </p>
            <p>
              <strong>Điều 4:</strong> {privacy.key_articles.dieu_4}.
            </p>
            <p>
              <strong>Điều 8:</strong> {privacy.key_articles.dieu_8}.
            </p>
            <p className="text-xs text-slate-500">Bối cảnh rủi ro: {privacy.risk_stat}.</p>
          </div>

          <div className="rounded-xl bg-slate-50 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">4 nguyên tắc thực hành cho phụ huynh</h3>
            <ul className="space-y-2.5 text-sm leading-relaxed text-slate-700">
              {privacy.parent_rules.map((rule, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-bold text-emerald-700">0{i + 1}.</span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
