import { useMemo, useState } from 'react';
import { AlertTriangle, ExternalLink, Search } from 'lucide-react';
import type { CsvResourceRow, KnowledgeBaseData } from '../types';

interface ResourceDirectoryViewProps {
  kb: KnowledgeBaseData;
  csvRows: CsvResourceRow[];
}

export function ResourceDirectoryView({ kb, csvRows }: ResourceDirectoryViewProps) {
  const [tierFilter, setTierFilter] = useState<'all' | 'Tầng 1' | 'Tầng 2' | 'Tầng 3' | 'Tầng 4'>('all');
  const [costFilter, setCostFilter] = useState<'all' | 'free'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const csvById = useMemo(() => {
    const map = new Map<string, CsvResourceRow>();
    for (const row of csvRows) {
      map.set(row.id, row);
    }
    return map;
  }, [csvRows]);

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return kb.resource_directory.filter((item) => {
      if (tierFilter !== 'all' && !item.tier.startsWith(tierFilter)) {
        return false;
      }
      if (costFilter === 'free') {
        const lowerPrice = item.pricing_2026.toLowerCase();
        if (!lowerPrice.includes('0 vnđ') && !lowerPrice.includes('miễn phí')) {
          return false;
        }
      }
      if (q) {
        const csvExtra = csvById.get(item.id);
        const blob = [
          item.name,
          item.tier,
          item.grades,
          item.strengths,
          item.pricing_2026,
          csvExtra?.luu_y_quan_trong ?? '',
          csvExtra?.dinh_dang_chinh ?? '',
        ]
          .join(' ')
          .toLowerCase();
        return blob.includes(q);
      }
      return true;
    });
  }, [kb.resource_directory, csvById, tierFilter, costFilter, searchQuery]);

  return (
    <div className="space-y-10">
      <div className="max-w-3xl space-y-2 border-b border-slate-200 pb-6">
        <p className="text-sm font-medium text-sky-700">
          Danh mục 15 nguồn học liệu (R01–R15) · Cập nhật đến 23/12/2026
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Kho nguồn bộ đề &amp; cảnh báo kiểm chứng tên miền
        </h1>
        <p className="text-sm leading-relaxed text-slate-600">
          Ưu tiên nguồn chính thống Tầng 1–2 (NXBGDVN, Sở GDĐT TP.HCM) trước khi dùng kho cộng đồng.
          Bảng giá tham khảo chỉ xác minh đến 23/12/2026 — phụ huynh vui lòng kiểm tra trực tiếp
          trang chủ khi đăng ký sau thời điểm này.
        </p>
      </div>

      {/* Prominent Domain Warnings Section */}
      <section className="rounded-2xl border border-amber-300 bg-amber-50/70 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-amber-950">
              Cảnh báo kiểm chứng 3 tên miền dễ gây nhầm lẫn
            </h2>
            <p className="text-xs text-amber-900">
              Luôn đối chiếu kỹ thông tin pháp nhân và tên miền trước khi tải tài liệu hoặc thanh toán.
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {kb.domain_warnings.map((dw) => (
            <article
              key={dw.domain}
              className="rounded-xl border border-amber-200 bg-white p-4 space-y-2"
            >
              <h3 className="font-mono text-sm font-bold text-amber-900">{dw.domain}</h3>
              <p className="text-xs leading-relaxed text-slate-700">{dw.warning}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Filters & Search */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { value: 'all', label: 'Tất cả (15)' },
                { value: 'Tầng 1', label: 'Tầng 1 · Quốc gia' },
                { value: 'Tầng 2', label: 'Tầng 2 · Sở TP.HCM' },
                { value: 'Tầng 3', label: 'Tầng 3 · EdTech' },
                { value: 'Tầng 4', label: 'Tầng 4 · Cộng đồng' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setTierFilter(tab.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  tierFilter === tab.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCostFilter((c) => (c === 'all' ? 'free' : 'all'))}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              costFilter === 'free'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Chỉ xem nguồn miễn phí / có bản miễn phí
          </button>
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo môn, khối lớp, nền tảng..."
            aria-label="Tìm kiếm trong danh mục nguồn học liệu"
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Resource Cards */}
      {filteredResources.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Không tìm thấy nguồn học liệu phù hợp trong dữ liệu đã xác minh đến 23/12/2026.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredResources.map((item) => {
            const csvExtra = csvById.get(item.id);
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-700">{item.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-sky-700">{item.tier}</span>
                    <span aria-hidden="true">·</span>
                    <span>Tin cậy: {item.trust_level}</span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">{item.name}</h3>

                  <div className="space-y-1.5 text-sm text-slate-700">
                    <p>
                      <strong>Khối lớp:</strong> {item.grades}
                    </p>
                    <p>
                      <strong>Thế mạnh:</strong> {item.strengths}
                    </p>
                    {csvExtra?.dinh_dang_chinh && (
                      <p>
                        <strong>Định dạng:</strong> {csvExtra.dinh_dang_chinh}
                      </p>
                    )}
                    <p className="tabular-nums">
                      <strong>Chi phí tham khảo (đến 23/12/2026):</strong> {item.pricing_2026}
                    </p>
                  </div>

                  {csvExtra?.luu_y_quan_trong && (
                    <p className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                      <strong className="text-slate-800">Lưu ý: </strong>
                      {csvExtra.luu_y_quan_trong}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                  {item.urls.map((url) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
                    >
                      {url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Merged Provinces Portals Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900">
            Cổng thông tin Sở GDĐT tiêu biểu ({kb.merged_provinces_portals_2025.total_units})
          </h2>
          <p className="text-xs text-slate-500">
            Hiệu lực sáp nhập từ {kb.merged_provinces_portals_2025.effective_date}. Các tỉnh chưa
            có đường dẫn trong bảng này chưa có dữ liệu xác minh trong tệp.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Tỉnh / Thành phố</th>
                <th className="py-2.5 pr-4 font-semibold">Sáp nhập từ</th>
                <th className="py-2.5 font-semibold">Đường dẫn chính thức</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {kb.merged_provinces_portals_2025.key_portals.map((portal) => (
                <tr key={portal.province}>
                  <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                    {portal.province}
                  </td>
                  <td className="py-3 pr-4 text-slate-600">{portal.merged_from}</td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-3">
                      {portal.urls.map((url) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-xs text-sky-700 hover:underline"
                        >
                          {url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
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
