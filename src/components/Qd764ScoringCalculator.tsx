import { useState } from 'react';
import { AlertTriangle, Calculator, RotateCcw } from 'lucide-react';
import type { KnowledgeBaseData } from '../types';

interface Qd764ScoringCalculatorProps {
  kb: KnowledgeBaseData;
}

type SubjectPresetId = 'math' | 'science_geo' | 'social_tech' | 'cs' | 'english' | 'literature';

interface SubjectPreset {
  id: SubjectPresetId;
  label: string;
  minutes: number;
  p1Count: number;
  p1Point: number;
  p2Count: number;
  p3Count: number;
  p3Point: number;
  isEssay?: boolean;
  note?: string;
}

const SUBJECT_PRESETS: SubjectPreset[] = [
  {
    id: 'math',
    label: 'Toán',
    minutes: 90,
    p1Count: 12,
    p1Point: 0.25,
    p2Count: 4,
    p3Count: 6,
    p3Point: 0.5,
    note: 'Phần III môn Toán tính 0,5 điểm/câu (6 câu = 3,0 điểm).',
  },
  {
    id: 'science_geo',
    label: 'Vật lí · Hóa · Sinh · Địa',
    minutes: 50,
    p1Count: 18,
    p1Point: 0.25,
    p2Count: 4,
    p3Count: 6,
    p3Point: 0.25,
    note: 'Chú ý: Phần III các môn này chỉ tính 0,25 điểm/câu (6 câu = 1,5 điểm), không phải 0,5 như môn Toán.',
  },
  {
    id: 'social_tech',
    label: 'Sử · GDKT&PL · Công nghệ',
    minutes: 50,
    p1Count: 24,
    p1Point: 0.25,
    p2Count: 4,
    p3Count: 0,
    p3Point: 0,
    note: 'Không có Phần III trả lời ngắn.',
  },
  {
    id: 'cs',
    label: 'Tin học',
    minutes: 50,
    p1Count: 24,
    p1Point: 0.25,
    p2Count: 4,
    p3Count: 0,
    p3Point: 0,
    note: 'Phần II tính điểm 4 câu (2 câu chung + 2 câu định hướng tự chọn; đề in 6 câu).',
  },
  {
    id: 'english',
    label: 'Tiếng Anh / Ngoại ngữ',
    minutes: 50,
    p1Count: 40,
    p1Point: 0.25,
    p2Count: 0,
    p3Count: 0,
    p3Point: 0,
    note: '40 câu A–D = 10,0 điểm (theo phiếu chấm snap-ai.app). Lưu ý: một tóm tắt thứ cấp liệt kê Ngoại ngữ ở điều khoản 0,25 điểm nên cần đối chiếu đề minh họa gốc.',
  },
  {
    id: 'literature',
    label: 'Ngữ văn (Tự luận)',
    minutes: 120,
    p1Count: 0,
    p1Point: 0,
    p2Count: 0,
    p3Count: 0,
    p3Point: 0,
    isEssay: true,
    note: 'Tự luận 100%: Đọc hiểu tối đa 4,0 điểm + Viết tối đa 6,0 điểm.',
  },
];

const STEP_MAP: Record<number, number> = {
  0: 0,
  1: 0.1,
  2: 0.25,
  3: 0.5,
  4: 1.0,
};

function vn2(val: number): string {
  return val.toFixed(2).replace('.', ',');
}

export function Qd764ScoringCalculator({ kb }: Qd764ScoringCalculatorProps) {
  const [presetId, setPresetId] = useState<SubjectPresetId>('math');
  const [p1Correct, setP1Correct] = useState(9);
  const [p2Counts, setP2Counts] = useState<[number, number, number, number]>([4, 3, 2, 1]);
  const [p3Correct, setP3Correct] = useState(3);
  const [litRead, setLitRead] = useState(3.25);
  const [litWrite, setLitWrite] = useState(4.5);

  const preset = SUBJECT_PRESETS.find((s) => s.id === presetId) ?? SUBJECT_PRESETS[0];

  const handleSelectSubject = (nextId: SubjectPresetId) => {
    const target = SUBJECT_PRESETS.find((s) => s.id === nextId) ?? SUBJECT_PRESETS[0];
    setPresetId(nextId);
    setP1Correct((prev) => Math.min(prev, target.p1Count));
    setP3Correct((prev) => Math.min(prev, target.p3Count));
  };

  const loadWorkedExample = () => {
    setPresetId('math');
    setP1Correct(9);
    setP2Counts([4, 3, 2, 1]);
    setP3Correct(3);
  };

  const resetInputs = () => {
    setP1Correct(0);
    setP2Counts([0, 0, 0, 0]);
    setP3Correct(0);
    setLitRead(0);
    setLitWrite(0);
  };

  const p1Score = preset.isEssay ? 0 : p1Correct * preset.p1Point;
  const p2Score = preset.isEssay || preset.p2Count === 0
    ? 0
    : p2Counts.reduce((acc, c) => acc + (STEP_MAP[c] ?? 0), 0);
  const p3Score = preset.isEssay ? 0 : p3Correct * preset.p3Point;
  const totalScore = preset.isEssay ? litRead + litWrite : p1Score + p2Score + p3Score;

  const worked = kb.tn_thpt_qd_764_scoring.worked_example_math;
  const primaryLevel4 = kb.exam_structures_by_level[0];

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="text-sm font-medium text-sky-700">
            Quyết định 764/QĐ-BGDĐT · Thang chấm chuẩn TN THPT &amp; Lưu ý Tiểu học
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Công cụ tính điểm chuẩn xác theo từng phần
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Tính điểm Phần II Đúng/Sai theo đúng mốc bậc thang cho từng câu riêng biệt (0,1 · 0,25 ·
            0,5 · 1,0) và phân biệt rõ trọng số Phần III giữa Toán (0,5 đ/câu) với Lý/Hóa/Sinh/Địa
            (0,25 đ/câu).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadWorkedExample}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 whitespace-nowrap shrink-0"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            Ví dụ chuẩn Toán (5,60 đ)
          </button>
          <button
            type="button"
            onClick={resetInputs}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Đặt lại
          </button>
        </div>
      </div>

      {/* Subject Selector Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1.5">
        {SUBJECT_PRESETS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => handleSelectSubject(s.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              presetId === s.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {s.label} ({s.minutes} phút)
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Interactive Controls */}
        <div className="space-y-5 lg:col-span-8">
          {preset.isEssay ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
              <h2 className="text-lg font-bold text-slate-900">Ngữ văn — Tự luận (120 phút)</h2>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="lit-read" className="font-semibold text-slate-800">
                      Phần Đọc hiểu (tối đa 4,0 điểm)
                    </label>
                    <span className="font-bold text-sky-700 tabular-nums">
                      {vn2(litRead)} đ
                    </span>
                  </div>
                  <input
                    id="lit-read"
                    type="range"
                    min={0}
                    max={4}
                    step={0.25}
                    value={litRead}
                    onChange={(e) => setLitRead(Number(e.target.value))}
                    className="mt-2 w-full accent-sky-600"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="lit-write" className="font-semibold text-slate-800">
                      Phần Viết (tối đa 6,0 điểm)
                    </label>
                    <span className="font-bold text-sky-700 tabular-nums">
                      {vn2(litWrite)} đ
                    </span>
                  </div>
                  <input
                    id="lit-write"
                    type="range"
                    min={0}
                    max={6}
                    step={0.25}
                    value={litWrite}
                    onChange={(e) => setLitWrite(Number(e.target.value))}
                    className="mt-2 w-full accent-sky-600"
                  />
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Part I */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Phần I · Trắc nghiệm A–D ({preset.p1Count} câu × 0,25 đ)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Số câu đúng: <strong className="font-mono text-slate-900">{p1Correct}/{preset.p1Count}</strong>
                    </p>
                  </div>
                  <span className="text-xl font-bold text-sky-700 tabular-nums">
                    {vn2(p1Score)} đ
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={preset.p1Count}
                  step={1}
                  value={p1Correct}
                  onChange={(e) => setP1Correct(Number(e.target.value))}
                  aria-label="Số câu đúng Phần I"
                  className="w-full accent-sky-600"
                />
              </div>

              {/* Part II */}
              {preset.p2Count > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Phần II · Đúng / Sai ({preset.p2Count} câu = 4,0 điểm)
                      </h2>
                      <p className="text-xs text-slate-500">
                        Tính riêng từng câu: 1 ý = 0,1 · 2 ý = 0,25 · 3 ý = 0,5 · 4 ý = 1,0
                      </p>
                    </div>
                    <span className="text-xl font-bold text-sky-700 tabular-nums">
                      {vn2(p2Score)} đ
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {p2Counts.map((count, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">Câu {idx + 1}</span>
                          <span className="font-semibold text-sky-700 tabular-nums">
                            {vn2(STEP_MAP[count] ?? 0)} đ
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-1">
                          {[0, 1, 2, 3, 4].map((val) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() =>
                                setP2Counts((prev) => {
                                  const next = [...prev] as [number, number, number, number];
                                  next[idx] = val;
                                  return next;
                                })
                              }
                              className={`rounded-md py-1.5 text-xs font-semibold transition-colors tabular-nums ${
                                count === val
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {val} ý
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Part III */}
              {preset.p3Count > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Phần III · Trả lời ngắn ({preset.p3Count} câu × {vn2(preset.p3Point)} đ)
                      </h2>
                      <p className="text-xs text-slate-500">
                        Số câu đúng: <strong className="font-mono text-slate-900">{p3Correct}/{preset.p3Count}</strong>
                      </p>
                    </div>
                    <span className="text-xl font-bold text-sky-700 tabular-nums">
                      {vn2(p3Score)} đ
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={preset.p3Count}
                    step={1}
                    value={p3Correct}
                    onChange={(e) => setP3Correct(Number(e.target.value))}
                    aria-label="Số câu đúng Phần III"
                    className="w-full accent-sky-600"
                  />
                </div>
              )}
            </>
          )}

          {preset.note && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
              <strong className="text-slate-900">Lưu ý cấu trúc môn {preset.label}: </strong>
              {preset.note}
            </div>
          )}
        </div>

        {/* Right Result Summary & Warnings */}
        <aside className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <p className="text-xs font-semibold text-slate-500">Tổng điểm ước tính ({preset.label})</p>
            <p className="text-5xl font-extrabold tracking-tight text-sky-700 tabular-nums">
              {vn2(totalScore)}
              <span className="text-lg font-semibold text-slate-400"> / 10</span>
            </p>
            {!preset.isEssay && (
              <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 tabular-nums">
                <div className="flex justify-between">
                  <span>Phần I (A–D)</span>
                  <strong className="text-slate-900">{vn2(p1Score)} đ</strong>
                </div>
                {preset.p2Count > 0 && (
                  <div className="flex justify-between">
                    <span>Phần II (Đúng/Sai bậc thang)</span>
                    <strong className="text-slate-900">{vn2(p2Score)} đ</strong>
                  </div>
                )}
                {preset.p3Count > 0 && (
                  <div className="flex justify-between">
                    <span>Phần III (Trả lời ngắn)</span>
                    <strong className="text-slate-900">{vn2(p3Score)} đ</strong>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 space-y-3">
            <div className="flex items-center gap-2 text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h3 className="text-sm font-bold">3 lỗi chấm điểm hay gặp</h3>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-amber-950">
              {worked.common_errors.map((err, i) => (
                <li key={i}>• {err}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">Lưu ý riêng cho Tiểu học (Lớp 4–5)</h3>
            <p className="text-xs leading-relaxed text-slate-700">
              {primaryLevel4?.scoring_note}
            </p>
          </div>
        </aside>
      </div>

      {/* Reference Table of All QĐ 764 Subjects */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Bảng tổng hợp cấu trúc &amp; thang điểm QĐ 764/QĐ-BGDĐT
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Môn thi</th>
                <th className="py-2.5 pr-4 font-semibold">Thời gian</th>
                <th className="py-2.5 pr-4 font-semibold">Phần I</th>
                <th className="py-2.5 pr-4 font-semibold">Phần II</th>
                <th className="py-2.5 font-semibold">Phần III / Tự luận</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {kb.tn_thpt_qd_764_scoring.subjects.map((sub) => (
                <tr key={sub.subject}>
                  <td className="py-3 pr-4 font-semibold text-slate-900">{sub.subject}</td>
                  <td className="py-3 pr-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {sub.minutes} phút
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-700">{sub.part_1 ?? '—'}</td>
                  <td className="py-3 pr-4 text-xs text-slate-700">{sub.part_2 ?? '—'}</td>
                  <td className="py-3 text-xs text-slate-700">
                    {sub.part_3 ?? sub.essay ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
