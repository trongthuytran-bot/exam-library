import { useState, useRef, useEffect } from 'react';
import { AlertTriangle, ArrowUp, Loader2, RotateCcw, ShieldCheck } from 'lucide-react';
import type { KnowledgeBaseData } from '../types';

interface DomainWarning {
  domain: string;
  warning: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  domainWarnings?: DomainWarning[];
  error?: boolean;
}

interface ParentAdvisorPanelProps {
  kb: KnowledgeBaseData;
}

const STARTER_QUESTIONS = [
  'Con học lớp 9 ở TP.HCM, cuối HK1 2026–2027 thi chung môn nào và nên tìm đề ở đâu?',
  'Cách chấm điểm TN THPT môn Toán và Vật lí theo QĐ 764 khác nhau ở điểm nào?',
  'Trang igiaoduc.vn có phải kho học liệu chính thức do Bộ GDĐT thẩm định không?',
  'Học sinh lớp 4, lớp 5 có bị chấm điểm 0 theo Thông tư 27/2020 không?',
  'Phụ huynh cần làm gì để bảo vệ dữ liệu cá nhân của con theo Luật 91/2025/QH15?',
  'Bảng giá VioEdu năm 2027 hiện nay là bao nhiêu?',
];

function renderInlineBold(text: string) {
  const segments = text.split(/(\*\*.*?\*\*)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{seg}</span>;
  });
}

function renderFormattedReply(text: string) {
  const lines = text.split('\n');
  return (
    <div className="space-y-2 text-[15px] leading-relaxed text-slate-800">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
          return (
            <div key={i} className="flex items-start gap-2.5 pl-1">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export function ParentAdvisorPanel({ kb }: ParentAdvisorPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Chào phụ huynh. Tôi là trợ lý tư vấn bộ đề kiểm tra học kỳ lớp 4–12 năm học ${kb.metadata.academic_year} (ưu tiên khu vực TP.HCM), trả lời hoàn toàn dựa trên cơ sở dữ liệu đã xác minh đến 23/12/2026.\nPhụ huynh có thể hỏi về SGK Kết nối tri thức (QĐ 3588), đề chung Sở theo Thông tư 89/2026, cách chấm điểm QĐ 764, kiểm chứng nguồn tài liệu hoặc quyền riêng tư trẻ em theo Luật 91/2025/QH15.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isLoading]);

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: question,
    };

    const historyForServer = messages
      .filter((m) => m.id !== 'welcome' && !m.error)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: question,
          history: historyForServer,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        domainWarnings?: DomainWarning[];
        error?: string;
      };

      if (!response.ok || data.error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text:
              data.error ||
              (response.status === 404
                ? 'Tính năng hỏi đáp AI trực tuyến cần máy chủ backend. Khi chạy bản Web tĩnh/PWA, phụ huynh vẫn có thể tra cứu đầy đủ tại mục Kho nguồn, Chính sách và Tính điểm.'
                : 'Không thể nhận phản hồi từ máy chủ tư vấn lúc này. Phụ huynh vui lòng thử lại.'),
            error: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          role: 'assistant',
          text: data.reply || 'Chưa có nội dung phản hồi.',
          domainWarnings: data.domainWarnings ?? [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Lỗi kết nối mạng tới máy chủ tư vấn. Phụ huynh vẫn có thể tra cứu đầy đủ dữ liệu đã xác minh tại mục Kho nguồn, Chính sách và Tính điểm.',
          error: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const resetChat = () => {
    setMessages((prev) => prev.slice(0, 1));
    setInput('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="text-sm font-medium text-sky-700">
            Trợ lý tư vấn học tập · Dữ liệu xác minh đến 23/12/2026
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Hỏi đáp bộ đề &amp; chính sách năm học 2026–2027
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Mọi câu trả lời đều bám sát dữ liệu trong tệp đính kèm. Thông tin ngoài phạm vi xác
            minh (như giá mới sau 23/12/2026) sẽ được báo rõ để phụ huynh kiểm tra trực tiếp trang
            chủ.
          </p>
        </div>

        <button
          type="button"
          onClick={resetChat}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Làm mới hội thoại
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Main Chat Workspace */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white lg:col-span-8">
          <div className="max-h-[540px] min-h-[380px] space-y-5 overflow-y-auto p-5 sm:p-6">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3.5 sm:max-w-[85%] ${
                    msg.role === 'user'
                      ? 'bg-sky-600 text-white'
                      : msg.error
                        ? 'border border-rose-200 bg-rose-50 text-rose-900'
                        : 'border border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  <p
                    className={`mb-1 text-xs font-semibold ${
                      msg.role === 'user'
                        ? 'text-sky-100'
                        : msg.error
                          ? 'text-rose-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {msg.role === 'user' ? 'Phụ huynh' : 'Trợ lý tư vấn'}
                  </p>
                  {msg.role === 'user' ? (
                    <p className="text-sm leading-relaxed">{msg.text}</p>
                  ) : (
                    renderFormattedReply(msg.text)
                  )}
                </div>

                {msg.domainWarnings && msg.domainWarnings.length > 0 && (
                  <div className="mt-2.5 max-w-[90%] space-y-2 sm:max-w-[85%]">
                    {msg.domainWarnings.map((dw) => (
                      <div
                        key={dw.domain}
                        className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950"
                      >
                        <div className="mb-1 flex items-center gap-1.5 font-bold text-amber-900">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                          <span>Cảnh báo kiểm chứng tên miền: {dw.domain}</span>
                        </div>
                        <p>{dw.warning}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-sky-600" aria-hidden="true" />
                <span>Đang đối chiếu dữ liệu đã xác minh đến 23/12/2026...</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="border-t border-slate-200 p-4"
          >
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label htmlFor="advisor-input" className="sr-only">
                  Nhập câu hỏi tư vấn học tập
                </label>
                <textarea
                  id="advisor-input"
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendQuestion(input);
                    }
                  }}
                  placeholder="Ví dụ: Con học lớp 8 theo sách Kết nối tri thức, nên luyện đề ở nguồn nào miễn phí?"
                  className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                Gửi câu hỏi
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>

        {/* Right Side: Suggested Questions & Guardrail Summary */}
        <aside className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Câu hỏi phụ huynh thường gặp</h2>
            <div className="space-y-2">
              {STARTER_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isLoading}
                  onClick={() => void sendQuestion(q)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left text-xs leading-relaxed text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50/50 hover:text-slate-900 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-700">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-bold text-slate-900">Cam kết minh bạch nguồn</h2>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-600">
              <li>Chỉ sử dụng dữ liệu đã kiểm chứng đến 23/12/2026 trong tệp đính kèm.</li>
              <li>Không tự suy diễn đường dẫn, học phí mới hoặc cấu trúc đề chưa công bố.</li>
              <li>Tự động đính kèm cảnh báo kiểm chứng khi nhắc igiaoduc.vn, onluyen.hagapa.com/vip hoặc thuvienhoclieu.</li>
              <li>Không thu thập họ tên hay thông tin định danh của học sinh (Luật 91/2025/QH15).</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
