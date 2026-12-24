import type { DiagramKind } from '../types';

interface ExamDiagramProps {
  kind: DiagramKind;
}

export function ExamDiagram({ kind }: ExamDiagramProps) {
  if (kind === 'right_triangle_trig') {
    return (
      <figure className="my-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <svg
          viewBox="0 0 320 180"
          className="mx-auto h-40 w-full max-w-xs"
          role="img"
          aria-label="Tam giác ABC vuông tại A với AB = 6 cm, AC = 8 cm, BC = 10 cm"
        >
          <polygon
            points="55,145 255,145 55,35"
            fill="#e0f2fe"
            fillOpacity="0.45"
            stroke="#0284c7"
            strokeWidth="2.2"
          />
          <polyline
            points="55,130 70,130 70,145"
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.5"
          />
          <text x="38" y="156" fontSize="14" fontWeight="600" fill="#0f172a">
            A
          </text>
          <text x="263" y="156" fontSize="14" fontWeight="600" fill="#0f172a">
            B
          </text>
          <text x="40" y="28" fontSize="14" fontWeight="600" fill="#0f172a">
            C
          </text>
          <text x="135" y="166" fontSize="12" fill="#334155" fontFamily="'Be Vietnam Pro', system-ui, sans-serif">
            AB = 6 cm
          </text>
          <text x="8" y="95" fontSize="12" fill="#334155" fontFamily="'Be Vietnam Pro', system-ui, sans-serif">
            8 cm
          </text>
          <text x="165" y="78" fontSize="12" fill="#0369a1" fontFamily="'Be Vietnam Pro', system-ui, sans-serif">
            BC = 10 cm
          </text>
        </svg>
        <figcaption className="mt-2 text-center text-xs text-slate-500">
          Hình minh họa tam giác ABC vuông tại A
        </figcaption>
      </figure>
    );
  }

  if (kind === 'circle_chord_radius') {
    return (
      <figure className="my-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <svg
          viewBox="0 0 320 190"
          className="mx-auto h-44 w-full max-w-xs"
          role="img"
          aria-label="Đường tròn tâm O với dây cung và khoảng cách OH vuông góc dây cung"
        >
          <circle cx="160" cy="95" r="72" fill="#f8fafc" stroke="#0284c7" strokeWidth="2.2" />
          <line x1="103" y1="138" x2="217" y2="138" stroke="#0f172a" strokeWidth="2.2" />
          <line x1="160" y1="95" x2="160" y2="138" stroke="#d97706" strokeWidth="2" strokeDasharray="4 3" />
          <line x1="160" y1="95" x2="103" y2="138" stroke="#0284c7" strokeWidth="1.8" />
          <polyline points="160,127 171,127 171,138" fill="none" stroke="#0f172a" strokeWidth="1.4" />
          <circle cx="160" cy="95" r="3.2" fill="#0f172a" />
          <circle cx="160" cy="138" r="2.8" fill="#d97706" />
          <text x="165" y="90" fontSize="13" fontWeight="600" fill="#0f172a">
            O
          </text>
          <text x="165" y="155" fontSize="13" fontWeight="600" fill="#b45309">
            H
          </text>
          <text x="86" y="148" fontSize="13" fontWeight="600" fill="#0f172a">
            A / C
          </text>
          <text x="223" y="148" fontSize="13" fontWeight="600" fill="#0f172a">
            B / D
          </text>
          <text x="112" y="109" fontSize="12" fill="#0369a1" fontFamily="'Be Vietnam Pro', system-ui, sans-serif">
            R
          </text>
          <text x="167" y="119" fontSize="12" fill="#b45309" fontFamily="'Be Vietnam Pro', system-ui, sans-serif">
            OH
          </text>
        </svg>
        <figcaption className="mt-2 text-center text-xs text-slate-500">
          Hình minh họa tâm O, bán kính R và khoảng cách OH vuông góc với dây cung
        </figcaption>
      </figure>
    );
  }

  if (kind === 'thales_triangle') {
    return (
      <figure className="my-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <svg
          viewBox="0 0 320 185"
          className="mx-auto h-44 w-full max-w-xs"
          role="img"
          aria-label="Tam giác ABC có đoạn thẳng DE song song với cạnh đáy BC"
        >
          <polygon
            points="155,22 50,158 265,158"
            fill="#e0f2fe"
            fillOpacity="0.35"
            stroke="#0284c7"
            strokeWidth="2.2"
          />
          <line x1="112" y1="78" x2="200" y2="78" stroke="#059669" strokeWidth="2.4" />
          <text x="150" y="15" fontSize="14" fontWeight="600" fill="#0f172a">
            A
          </text>
          <text x="34" y="168" fontSize="14" fontWeight="600" fill="#0f172a">
            B
          </text>
          <text x="272" y="168" fontSize="14" fontWeight="600" fill="#0f172a">
            C
          </text>
          <text x="92" y="81" fontSize="13" fontWeight="600" fill="#047857">
            D
          </text>
          <text x="208" y="81" fontSize="13" fontWeight="600" fill="#047857">
            E
          </text>
          <text x="135" y="72" fontSize="11" fill="#047857" fontFamily="'Be Vietnam Pro', system-ui, sans-serif">
            DE // BC
          </text>
        </svg>
        <figcaption className="mt-2 text-center text-xs text-slate-500">
          Hình minh họa định lí Thalès trong tam giác ABC (DE // BC)
        </figcaption>
      </figure>
    );
  }

  const bars = [
    { name: 'An', val: 8, h: 72 },
    { name: 'Bình', val: 10, h: 90 },
    { name: 'Chi', val: 12, h: 108 },
    { name: 'Dũng', val: 6, h: 54 },
  ];

  return (
    <figure className="my-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <svg
        viewBox="0 0 340 175"
        className="mx-auto h-40 w-full max-w-sm"
        role="img"
        aria-label="Biểu đồ cột số giờ tự học trong tuần của An, Bình, Chi, Dũng"
      >
        <line x1="42" y1="140" x2="310" y2="140" stroke="#94a3b8" strokeWidth="1.5" />
        <line x1="42" y1="22" x2="42" y2="140" stroke="#94a3b8" strokeWidth="1.5" />
        {[0, 4, 8, 12].map((tick) => {
          const y = 140 - tick * 9;
          return (
            <g key={tick}>
              <line x1="42" y1={y} x2="306" y2={y} stroke="#e2e8f0" strokeWidth="1" />
              <text
                x="34"
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#64748b"
                fontFamily="'Be Vietnam Pro', system-ui, sans-serif"
              >
                {tick}
              </text>
            </g>
          );
        })}
        {bars.map((b, idx) => {
          const x = 66 + idx * 62;
          const y = 140 - b.h;
          return (
            <g key={b.name}>
              <rect x={x} y={y} width="36" height={b.h} rx="4" fill="#0284c7" fillOpacity="0.88" />
              <text
                x={x + 18}
                y={y - 6}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#0f172a"
                fontFamily="'Be Vietnam Pro', system-ui, sans-serif"
              >
                {b.val}
              </text>
              <text x={x + 18} y="158" textAnchor="middle" fontSize="12" fill="#334155">
                {b.name}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-center text-xs text-slate-500">
        Số giờ tự học trong tuần của 4 học sinh lớp 8 (đơn vị: giờ)
      </figcaption>
    </figure>
  );
}
