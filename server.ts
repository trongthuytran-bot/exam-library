import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

// Load .env.local first (if present, matching README), then .env as fallback
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config();

const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-helium';

// Simple in-memory rate limiter (no external dependencies)
function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        error: 'Bạn đang gửi yêu cầu quá nhanh. Vui lòng chờ một lát rồi thử lại.',
      });
      return;
    }
    recent.push(now);
    hits.set(ip, recent);
    if (hits.size > 1000) {
      for (const [key, timestamps] of hits.entries()) {
        if (timestamps.every((t) => now - t >= windowMs)) {
          hits.delete(key);
        }
      }
    }
    next();
  };
}

const advisorRateLimit = createRateLimiter(30, 10 * 60 * 1000);
const generateExamRateLimit = createRateLimiter(10, 10 * 60 * 1000);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const KB_JSON_PATH = path.resolve(
  __dirname,
  'public/assets/aistudio/gemini-code-1798079183915_988204ac.json'
);
const KB_CSV_PATH = path.resolve(
  __dirname,
  'public/assets/aistudio/gemini-code-1798079198461_d9bd666a.txt'
);

interface DomainWarning {
  domain: string;
  warning: string;
}

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

function loadKnowledgeFiles(): { jsonText: string; csvText: string; domainWarnings: DomainWarning[] } {
  const jsonText = fs.readFileSync(KB_JSON_PATH, 'utf-8');
  const csvText = fs.readFileSync(KB_CSV_PATH, 'utf-8');
  const parsed = JSON.parse(jsonText) as { domain_warnings?: DomainWarning[] };
  return {
    jsonText,
    csvText,
    domainWarnings: Array.isArray(parsed.domain_warnings) ? parsed.domain_warnings : [],
  };
}

const kb = loadKnowledgeFiles();

const ADVISOR_SYSTEM_INSTRUCTION = `Bạn là trợ lý tư vấn học tập cho phụ huynh Việt Nam (ưu tiên khu vực TP.HCM) tìm bộ đề kiểm tra học kỳ từ lớp 4 đến lớp 12 theo năm học 2026–2027.

QUY TẮC BẮT BUỘC (TUÂN THỦ TUYỆT ĐỐI):
1. CHỈ dựa trên dữ liệu trong hai tệp đính kèm dưới đây (cập nhật đến 23/12/2026). Nếu thông tin chưa có trong tệp hoặc nằm ngoài phạm vi đã xác minh (như bảng giá mới sau 23/12/2026, lịch thi chưa ghi, nguồn không có trong tệp), nói rõ "chưa có dữ liệu xác minh trong tệp" và nhắc phụ huynh kiểm tra trực tiếp trang chủ chính thức. KHÔNG tự bịa URL, giá tiền, số liệu hay cấu trúc đề.
2. Luôn bám sát 3 bối cảnh chính sách khi liên quan:
   - SGK thống nhất 'Kết nối tri thức với cuộc sống' (QĐ 3588/QĐ-BGDĐT).
   - Thông tư 89/2026/TT-BGDĐT (hiệu lực 01/12/2026, đề chung Sở GDĐT cho lớp 5, 9, 12; không thay thế hoàn toàn TT 27/2020 và TT 22/2021; bài cuối kỳ lớp 9, 12 vẫn hệ số 3).
   - 34 tỉnh/thành sau sáp nhập năm 2025 (hiệu lực 12/06/2025: 6 TP trực thuộc TW + 28 tỉnh; TP.HCM gồm TP.HCM + Bình Dương + Bà Rịa - Vũng Tàu).
3. Khi tư vấn chấm điểm TN THPT theo QĐ 764/QĐ-BGDĐT:
   - Áp dụng đúng thang điểm Phần II (1 ý đúng: 0,1; 2 ý đúng: 0,25; 3 ý đúng: 0,5; 4 ý đúng: 1,0) cho TỪNG CÂU riêng biệt (không chia đều 0,25/ý, không gộp tổng ý các câu).
   - Lưu ý Phần III môn Toán 0,5 điểm/câu (6 câu = 3,0 điểm), còn Vật lí/Hóa học/Sinh học/Địa lí chỉ 0,25 điểm/câu (6 câu = 1,5 điểm).
   - Với Tiểu học, luôn nhớ và nêu rõ TT 27/2020 đã BỎ quy định 'không cho điểm 0' (xác nhận bởi vksndtc.gov.vn và thkhuongmai.hanoi.edu.vn).
4. Khi câu hỏi hoặc câu trả lời có nhắc đến igiaoduc.vn, onluyen.hagapa.com/vip hoặc thuvienhoclieu (thuvienhoclieu.com / .io.vn / lms.thuvienhoclieu.vn), LUÔN đính kèm đầy đủ cảnh báo kiểm chứng tương ứng trong trường domain_warnings.
5. Trả lời ngắn gọn, rõ ràng, thực tế, dễ đọc (dùng gạch đầu dòng ngắn gọn, không dài dòng), tôn trọng tinh thần giảm áp lực học tập cho học sinh và bảo vệ dữ liệu cá nhân trẻ em theo Luật Bảo vệ dữ liệu cá nhân 2025 (Luật 91/2025/QH15).

=== DỮ LIỆU XÁC MINH ĐẾN 23/12/2026 (JSON) ===
${kb.jsonText}

=== DANH MỤC NGUỒN HỌC LIỆU ĐÃ XÁC MINH (CSV) ===
${kb.csvText}`;

function detectRelevantDomainWarnings(textToScan: string): DomainWarning[] {
  const lower = textToScan.toLowerCase();
  const matched: DomainWarning[] = [];
  for (const item of kb.domainWarnings) {
    const d = item.domain.toLowerCase();
    if (
      (d.includes('igiaoduc') && (lower.includes('igiaoduc') || lower.includes('khotientieuhoc'))) ||
      (d.includes('hagapa') && (lower.includes('hagapa') || lower.includes('onluyen.hagapa'))) ||
      (d.includes('thuvienhoclieu') && lower.includes('thuvienhoclieu'))
    ) {
      matched.push(item);
    }
  }
  return matched;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', updatedDate: '2026-12-23' });
  });

  app.post('/api/advisor', advisorRateLimit, async (req, res) => {
    try {
      const { message, history } = req.body as {
        message?: unknown;
        history?: unknown;
      };

      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Vui lòng nhập câu hỏi cần tư vấn.' });
        return;
      }

      const trimmedMessage = message.trim().slice(0, 1500);
      const safeHistory: ChatHistoryItem[] = Array.isArray(history)
        ? history
            .filter(
              (item): item is ChatHistoryItem =>
                typeof item === 'object' &&
                item !== null &&
                ((item as ChatHistoryItem).role === 'user' ||
                  (item as ChatHistoryItem).role === 'assistant') &&
                typeof (item as ChatHistoryItem).text === 'string' &&
                (item as ChatHistoryItem).text.trim().length > 0
            )
            .slice(-8)
            .map((item) => ({
              role: item.role,
              text: item.text.trim().slice(0, 1500),
            }))
        : [];

      const historyPrefix =
        safeHistory.length > 0
          ? `Lịch sử trao đổi gần đây:\n${safeHistory
              .map((h) => `${h.role === 'user' ? 'Phụ huynh' : 'Trợ lý'}: ${h.text}`)
              .join('\n')}\n\nCâu hỏi hiện tại của phụ huynh:\n`
          : '';

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'Chưa cấu hình khóa API Gemini trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
        });
        return;
      }

      let lastErr: unknown = null;
      let replyText = '';

      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const interaction = await ai.interactions.create({
            model: GEMINI_MODEL,
            input: `${historyPrefix}${trimmedMessage}`,
            system_instruction: ADVISOR_SYSTEM_INSTRUCTION,
            generation_config: {
              thinking_level: 'low',
            },
            store: false,
          });
          replyText = (interaction.output_text ?? '').trim();
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 450));
          }
        }
      }

      if (lastErr) {
        throw lastErr;
      }

      if (!replyText) {
        replyText =
          'Xin lỗi, hệ thống chưa nhận được phản hồi đầy đủ. Phụ huynh vui lòng thử đặt câu hỏi cụ thể hơn theo lớp học hoặc môn học.';
      }

      const warnings = detectRelevantDomainWarnings(`${trimmedMessage}\n${replyText}`);

      res.json({
        reply: replyText,
        domainWarnings: warnings,
        verifiedUntil: '23/12/2026',
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      console.error('Advisor API error:', errObj?.message ?? error);
      const statusCode =
        typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
          ? errObj.status
          : 500;

      if (statusCode === 401 || statusCode === 403 || statusCode === 400) {
        res.status(statusCode).json({
          error:
            'Không thể kết nối dịch vụ tư vấn AI do cấu hình khóa API. Vui lòng kiểm tra lại trong Settings > Secrets.',
        });
        return;
      }
      if (statusCode === 429) {
        res.status(429).json({
          error: 'Hệ thống tư vấn đang tạm quá tải lượt gọi. Vui lòng thử lại sau ít phút.',
        });
        return;
      }
      res.status(500).json({
        error: 'Không thể xử lý câu hỏi lúc này. Phụ huynh có thể tra cứu trực tiếp các mục bên cạnh hoặc thử lại.',
      });
    }
  });

  const VALID_TERMS: Record<string, string> = {
    giua_hk1: 'Giữa học kỳ 1',
    cuoi_hk1: 'Cuối học kỳ 1',
    giua_hk2: 'Giữa học kỳ 2',
    cuoi_hk2: 'Cuối học kỳ 2',
  };

  app.post('/api/generate-exam', generateExamRateLimit, async (req, res) => {
    try {
      const { grade, subject, term, variantNumber } = req.body as {
        grade?: unknown;
        subject?: unknown;
        term?: unknown;
        variantNumber?: unknown;
      };

      const gradeNum = Number(grade);
      if (!Number.isInteger(gradeNum) || gradeNum < 4 || gradeNum > 12) {
        res.status(400).json({ error: 'Khối lớp phải từ lớp 4 đến lớp 12.' });
        return;
      }
      if (typeof subject !== 'string' || !subject.trim() || subject.trim().length > 60) {
        res.status(400).json({ error: 'Vui lòng chọn môn học hợp lệ.' });
        return;
      }
      if (typeof term !== 'string' || !VALID_TERMS[term]) {
        res.status(400).json({ error: 'Vui lòng chọn kỳ kiểm tra hợp lệ (Giữa/Cuối HK1 hoặc HK2).' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'Chưa cấu hình khóa API Gemini trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
        });
        return;
      }

      const cleanSubject = subject.trim();
      const termLabel = VALID_TERMS[term];
      const variant =
        typeof variantNumber === 'number' && Number.isInteger(variantNumber) && variantNumber >= 1
          ? variantNumber
          : 2;

      const isPrimary = gradeNum <= 5;
      const isMiddle = gradeNum >= 6 && gradeNum <= 9;
      const isHigh = gradeNum >= 10;

      const isHighMath = isHigh && cleanSubject === 'Toán học';
      const isHighNatSciGeo =
        isHigh && ['Vật lí', 'Hóa học', 'Sinh học', 'Địa lí'].includes(cleanSubject);
      const isHighSocialCs =
        isHigh && ['Lịch sử', 'GDKT&PL', 'Tin học'].includes(cleanSubject);
      const isHighEnglish = isHigh && cleanSubject === 'Tiếng Anh';

      let blueprintSpec = '';
      let durationMinutes = 40;
      let mcqPoints = 0.5;
      let tfPoints = 1.0;
      let saPoints = 1.0;

      if (isPrimary) {
        durationMinutes = 35;
        mcqPoints = 1.0;
        saPoints = 1.0;
        blueprintSpec = `Đề Tiểu học (TT 27/2020 — 3 mức nhận thức Mức 1, Mức 2, Mức 3, thang 10 điểm nguyên):
- Chính xác 6 câu mcq (mỗi câu 1 điểm, ghi rõ Mức 1/2 trong topic).
- Chính xác 0 câu true_false (mảng rỗng).
- Chính xác 4 câu short_answer (mỗi câu 1 điểm, đáp án ngắn gọn chính xác 1 số hoặc 1-2 từ, ghi rõ Mức 2/3 trong topic).`;
      } else if (isMiddle) {
        durationMinutes = 45;
        mcqPoints = 0.5;
        tfPoints = 1.0;
        saPoints = 1.0;
        blueprintSpec = `Đề THCS (TT 22/2021 — thang 10 làm tròn 1 chữ số thập phân):
- Chính xác 6 câu mcq (mỗi câu 0,5 điểm = 3,0 điểm).
- Chính xác 3 câu true_false (mỗi câu 4 ý a,b,c,d; 1,0 điểm/câu theo bậc thang = 3,0 điểm).
- Chính xác 4 câu short_answer (mỗi câu 1,0 điểm = 4,0 điểm, đáp án ngắn gọn rõ ràng).`;
      } else if (isHighMath) {
        durationMinutes = 60;
        mcqPoints = 0.5;
        tfPoints = 1.0;
        saPoints = 0.5;
        blueprintSpec = `Đề Toán THPT theo cấu trúc QĐ 764:
- Chính xác 6 câu mcq (mỗi câu 0,5 điểm = 3,0 điểm).
- Chính xác 4 câu true_false (mỗi câu 4 ý a,b,c,d; 1,0 điểm/câu theo bậc thang 0,1/0,25/0,5/1,0 = 4,0 điểm).
- Chính xác 6 câu short_answer (mỗi câu 0,5 điểm = 3,0 điểm — đúng trọng số Phần III Toán QĐ 764).`;
      } else if (isHighNatSciGeo) {
        durationMinutes = 50;
        mcqPoints = 0.75;
        tfPoints = 1.0;
        saPoints = 0.25;
        blueprintSpec = `Đề THPT nhóm Lý/Hóa/Sinh/Địa theo cấu trúc QĐ 764:
- Chính xác 6 câu mcq (mỗi câu 0,75 điểm = 4,5 điểm).
- Chính xác 4 câu true_false (mỗi câu 4 ý a,b,c,d; 1,0 điểm/câu = 4,0 điểm).
- Chính xác 6 câu short_answer (mỗi câu 0,25 điểm = 1,5 điểm — đúng trọng số Phần III 0,25 điểm/câu của QĐ 764).`;
      } else if (isHighSocialCs) {
        durationMinutes = 50;
        mcqPoints = 0.75;
        tfPoints = 1.0;
        saPoints = 0;
        blueprintSpec = `Đề THPT nhóm Sử/GDKT&PL/Tin học theo QĐ 764 (KHÔNG có Phần III trả lời ngắn):
- Chính xác 8 câu mcq (mỗi câu 0,75 điểm = 6,0 điểm).
- Chính xác 4 câu true_false (mỗi câu 4 ý a,b,c,d; 1,0 điểm/câu = 4,0 điểm).
- Chính xác 0 câu short_answer (mảng rỗng).`;
      } else if (isHighEnglish) {
        durationMinutes = 50;
        mcqPoints = 1.0;
        tfPoints = 0;
        saPoints = 0;
        blueprintSpec = `Đề Tiếng Anh THPT theo QĐ 764 (trắc nghiệm 4 lựa chọn A–D):
- Chính xác 10 câu mcq (mỗi câu 1,0 điểm = 10,0 điểm) về ngữ pháp, từ vựng, đọc hiểu theo Global Success lớp ${gradeNum}.
- 0 câu true_false và 0 câu short_answer.`;
      } else {
        // Ngữ văn THPT (Đọc hiểu & Tiếng Việt luyện online)
        durationMinutes = 45;
        mcqPoints = 0.75;
        tfPoints = 1.0;
        saPoints = 0;
        blueprintSpec = `Đề luyện trực tuyến phần Đọc hiểu & Kiến thức Ngữ văn lớp ${gradeNum} (KNTT):
- Chính xác 8 câu mcq (mỗi câu 0,75 điểm = 6,0 điểm).
- Chính xác 4 câu true_false (mỗi câu 4 ý a,b,c,d; 1,0 điểm/câu = 4,0 điểm).
- 0 câu short_answer.`;
      }

      const prompt = `Hãy biên soạn một bộ đề kiểm tra tự luyện mô phỏng Đề số ${variant} cho:
- Lớp: Lớp ${gradeNum}
- Môn học: ${cleanSubject}
- Kỳ kiểm tra: ${termLabel}
- Chương trình: GDPT 2018, SGK thống nhất "Kết nối tri thức với cuộc sống" (QĐ 3588/QĐ-BGDĐT), năm học 2026–2027.

YÊU CẦU CHẤT LƯỢNG BẮT BUỘC:
1. Bám sát phạm vi kiến thức thực tế của ${termLabel} môn ${cleanSubject} lớp ${gradeNum} bộ Kết nối tri thức (không ra câu vượt cấp hoặc sai kiến thức).
2. Mọi phép tính toán học, vật lí, hóa học, sinh học, mốc lịch sử, địa lí phải kiểm tra cẩn thận để đáp án đúng 100%, không mập mờ.
3. Với câu mcq: mảng options có đúng 4 phương án rõ ràng; correctIndex là chỉ số 0..3 tương ứng phương án đúng.
4. Với câu true_false: statements có đúng 4 ý với label "a", "b", "c", "d", mỗi ý có text và boolean correct (nên xen kẽ Đúng và Sai hợp lí).
5. Với câu short_answer: đáp án cực ngắn (1 số hoặc 1-2 từ), cung cấp mảng acceptedAnswers chứa các cách viết hợp lệ (ví dụ có dấu phẩy và dấu chấm cho số thập phân).
6. Luôn có explanation ngắn gọn, dễ hiểu, khích lệ học sinh.

CẤU TRÚC SỐ CÂU CẦN TẠO:
${blueprintSpec}`;

      const examSchema = {
        type: 'object',
        properties: {
          textbookScope: { type: 'string' },
          description: { type: 'string' },
          mcqQuestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                topic: { type: 'string' },
                prompt: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                correctIndex: { type: 'integer' },
                explanation: { type: 'string' },
              },
              required: ['topic', 'prompt', 'options', 'correctIndex', 'explanation'],
            },
          },
          trueFalseQuestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                topic: { type: 'string' },
                prompt: { type: 'string' },
                statements: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      text: { type: 'string' },
                      correct: { type: 'boolean' },
                    },
                    required: ['label', 'text', 'correct'],
                  },
                },
                explanation: { type: 'string' },
              },
              required: ['topic', 'prompt', 'statements', 'explanation'],
            },
          },
          shortAnswerQuestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                topic: { type: 'string' },
                prompt: { type: 'string' },
                acceptedAnswers: { type: 'array', items: { type: 'string' } },
                displayAnswer: { type: 'string' },
                unitHint: { type: 'string' },
                explanation: { type: 'string' },
              },
              required: ['topic', 'prompt', 'acceptedAnswers', 'displayAnswer', 'explanation'],
            },
          },
        },
        required: [
          'textbookScope',
          'description',
          'mcqQuestions',
          'trueFalseQuestions',
          'shortAnswerQuestions',
        ],
      };

      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: prompt,
        system_instruction:
          'Bạn là chuyên gia biên soạn đề kiểm tra GDPT 2018 Việt Nam theo bộ SGK Kết nối tri thức với cuộc sống. Trả về đúng JSON hợp lệ theo schema, nội dung chuẩn xác khoa học và thân thiện với học sinh.',
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: examSchema,
        },
        store: false,
      });

      const rawJson = (interaction.output_text ?? '').trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Máy chủ tạo đề chưa trả về dữ liệu. Vui lòng thử lại.' });
        return;
      }

      const parsed = JSON.parse(rawJson) as {
        textbookScope?: string;
        description?: string;
        mcqQuestions?: Array<{
          topic: string;
          prompt: string;
          options: string[];
          correctIndex: number;
          explanation: string;
        }>;
        trueFalseQuestions?: Array<{
          topic: string;
          prompt: string;
          statements: Array<{ label: string; text: string; correct: boolean }>;
          explanation: string;
        }>;
        shortAnswerQuestions?: Array<{
          topic: string;
          prompt: string;
          acceptedAnswers: string[];
          displayAnswer: string;
          unitHint?: string;
          explanation: string;
        }>;
      };

      const prefix = `gen-${gradeNum}-${term}-${Date.now()}`;
      const questions: Array<Record<string, unknown>> = [];

      const mcqs = Array.isArray(parsed.mcqQuestions) ? parsed.mcqQuestions : [];
      mcqs.forEach((q, idx) => {
        if (!q || !Array.isArray(q.options) || q.options.length < 4) return;
        const safeIdx =
          typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
            ? q.correctIndex
            : 0;
        questions.push({
          id: `${prefix}-m${idx + 1}`,
          part: 1,
          type: 'mcq',
          topic: q.topic || 'Kiến thức trọng tâm',
          prompt: q.prompt,
          options: [q.options[0], q.options[1], q.options[2], q.options[3]],
          correctIndex: safeIdx,
          points: mcqPoints,
          explanation: q.explanation || '',
        });
      });

      const tfs = Array.isArray(parsed.trueFalseQuestions) ? parsed.trueFalseQuestions : [];
      const labels: Array<'a' | 'b' | 'c' | 'd'> = ['a', 'b', 'c', 'd'];
      tfs.forEach((q, idx) => {
        if (!q || !Array.isArray(q.statements) || q.statements.length < 4 || tfPoints <= 0) return;
        questions.push({
          id: `${prefix}-tf${idx + 1}`,
          part: 2,
          type: 'true_false',
          topic: q.topic || 'Đúng / Sai',
          prompt: q.prompt,
          statements: labels.map((lbl, sIdx) => ({
            label: lbl,
            text: q.statements[sIdx]?.text ?? '',
            correct: Boolean(q.statements[sIdx]?.correct),
          })),
          points: tfPoints,
          explanation: q.explanation || '',
        });
      });

      const sas = Array.isArray(parsed.shortAnswerQuestions) ? parsed.shortAnswerQuestions : [];
      sas.forEach((q, idx) => {
        if (!q || !q.displayAnswer || saPoints <= 0) return;
        const accepted =
          Array.isArray(q.acceptedAnswers) && q.acceptedAnswers.length > 0
            ? q.acceptedAnswers.filter((s) => typeof s === 'string' && s.trim().length > 0)
            : [q.displayAnswer];
        questions.push({
          id: `${prefix}-sa${idx + 1}`,
          part: 3,
          type: 'short_answer',
          topic: q.topic || 'Trả lời ngắn',
          prompt: q.prompt,
          acceptedAnswers: accepted,
          displayAnswer: q.displayAnswer,
          unitHint: q.unitHint || undefined,
          points: saPoints,
          explanation: q.explanation || '',
        });
      });

      if (questions.length < 4) {
        res.status(502).json({
          error: 'Đề tạo ra chưa đủ câu hỏi chuẩn. Phụ huynh và học sinh vui lòng bấm tạo lại.',
        });
        return;
      }

      const scoringStyle = isPrimary
        ? 'primary_integer'
        : isMiddle
          ? 'thcs_decimal'
          : 'thpt_qd764';

      const policyNote = isPrimary
        ? `Đề tự luyện mô phỏng tạo theo yêu cầu (không phải đề gốc Sở/Trường). Lớp ${gradeNum} áp dụng TT 27/2020 (thang 10 số nguyên, đã bỏ quy định "không cho điểm 0") & TT 89/2026.`
        : isMiddle
          ? `Đề tự luyện mô phỏng tạo theo yêu cầu (không phải đề gốc Sở/Trường). Lớp ${gradeNum} áp dụng TT 22/2021 (làm tròn 1 chữ số thập phân) & TT 89/2026.`
          : `Đề tự luyện mô phỏng tạo theo yêu cầu bám khuôn QĐ 764/CV 7991 & TT 89/2026 (lớp 12 đề chung Sở cuối kỳ hệ số 3).`;

      res.json({
        exam: {
          id: prefix,
          title: `${cleanSubject} ${gradeNum} — ${termLabel} (Đề tự tạo #${variant})`,
          grade: gradeNum,
          subject: cleanSubject,
          term,
          examCode: `Đề #${variant}`,
          durationMinutes,
          scoringStyle,
          textbookScope:
            parsed.textbookScope ||
            `SGK Kết nối tri thức với cuộc sống — ${cleanSubject} lớp ${gradeNum} (${termLabel})`,
          policyNote,
          description:
            parsed.description ||
            `Đề tự luyện mô phỏng ${cleanSubject} lớp ${gradeNum} kỳ ${termLabel} gồm ${questions.length} câu kèm đáp án và hướng dẫn giải chi tiết.`,
          isAiGenerated: true,
          questions,
        },
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      console.error('Generate exam API error:', errObj?.message ?? error);
      res.status(500).json({
        error: 'Không thể tạo thêm đề mới lúc này. Học sinh có thể chọn các bộ đề có sẵn hoặc thử lại sau.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
