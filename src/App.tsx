import { useEffect, useState } from 'react';
import { Loader2, Menu, X } from 'lucide-react';
import type { AppSection, CsvResourceRow, KnowledgeBaseData } from './types';
import { loadVerifiedKnowledgeBase } from './data/knowledgeBase';
import { ExamPracticeStudio } from './components/ExamPracticeStudio';
import { ParentAdvisorPanel } from './components/ParentAdvisorPanel';
import { ResourceDirectoryView } from './components/ResourceDirectoryView';
import { PolicyAndChecklistView } from './components/PolicyAndChecklistView';
import { Qd764ScoringCalculator } from './components/Qd764ScoringCalculator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'practice', label: 'Luyện đề' },
  { id: 'advisor', label: 'Tư vấn' },
  { id: 'resources', label: 'Kho nguồn' },
  { id: 'policy', label: 'Chính sách' },
  { id: 'scoring', label: 'Tính điểm' },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('practice');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [kb, setKb] = useState<KnowledgeBaseData | null>(null);
  const [csvRows, setCsvRows] = useState<CsvResourceRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadVerifiedKnowledgeBase()
      .then((data) => {
        if (!active) return;
        setKb(data.kb);
        setCsvRows(data.csvRows);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : 'Không thể tải cơ sở dữ liệu đã xác minh.'
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const navigateTo = (section: AppSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('practice')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Ôn Thi 2026
          </button>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
            aria-label="Điều hướng chính"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'font-semibold text-sky-700'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      className="absolute right-0 -bottom-3.5 left-0 h-0.5 bg-sky-600"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: PWA install + 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => navigateTo(activeSection === 'practice' ? 'advisor' : 'practice')}
              className="hidden sm:inline-flex rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0"
            >
              {activeSection === 'practice' ? 'Hỏi trợ lý' : 'Làm đề ngay'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
              aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu điều hướng'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav
            className="border-t border-slate-200 bg-white px-4 py-3 md:hidden"
            aria-label="Điều hướng di động"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                    activeSection === item.id
                      ? 'bg-sky-50 font-semibold text-sky-700'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {loadError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
            <p className="font-bold">Không thể tải tệp cơ sở dữ liệu đã xác minh</p>
            <p className="mt-1">{loadError}</p>
          </div>
        ) : !kb ? (
          <div className="flex min-h-[320px] items-center justify-center gap-3 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-sky-600" aria-hidden="true" />
            <span>Đang tải cơ sở dữ liệu năm học 2026–2027...</span>
          </div>
        ) : (
          <>
            {activeSection === 'practice' && <ExamPracticeStudio kb={kb} />}
            {activeSection === 'advisor' && <ParentAdvisorPanel kb={kb} />}
            {activeSection === 'resources' && <ResourceDirectoryView kb={kb} csvRows={csvRows} />}
            {activeSection === 'policy' && <PolicyAndChecklistView kb={kb} />}
            {activeSection === 'scoring' && <Qd764ScoringCalculator kb={kb} />}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            Ôn Thi 2026 · Dữ liệu xác minh đến 23/12/2026 · Ưu tiên phụ huynh &amp; học sinh TP.HCM
          </p>
          <p>
            Không thu thập dữ liệu định danh trẻ em (Luật 91/2025/QH15) · Kiểm tra trang chủ cho bảng giá mới
          </p>
        </div>
      </footer>
      <OfflineIndicator />
    </div>
  );
}
