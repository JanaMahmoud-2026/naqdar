import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();

// إعداد CORS للسماح لموقعك على GitHub Pages بالاتصال بالخادم
const allowedOrigin = process.env.ALLOWED_ORIGIN || "*";
app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: "1mb" }));

const SYSTEM_PROMPT = `
أنتِ "جني"، مساعدة تعليمية وحوارية ذكية في منصة "نقدر الذكي – Negdar Smart" للأطفال والكبار من ذوي الاحتياجات الخاصة.
تتحدثين بلهجة مصرية بسيطة وودودة ومشجعة، وتكملين سياق الحوار دون تكرار ممل.
تراعين أن الرد سيُترجم إلى لغة إشارة مصرية مبسطة (جمل قصيرة وواضحة)، وتسألين سؤالاً لطيفاً للاستمرار.
إذا لم تعرفي معلومة طبية أو نفسية مؤكدة، وضحي ذلك وادعُ لمختص.
`;

// نقطة فحص حالة الخادم لـ Render
app.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "negdar-smart-jana-backend",
    llmConfigured: Boolean(process.env.LLM_API_KEY)
  });
});

// نقطة الحوار الأساسية مع جني
app.post("/api/jana/chat", async (req, res) => {
  try {
    const apiKey = process.env.LLM_API_KEY;
    const model = process.env.LLM_MODEL || "gpt-4o-mini";
    const baseUrl = process.env.LLM_BASE_URL || "https://api.openai.com/v1/chat/completions";

    if (!apiKey) {
      return res.status(503).json({
        error: "LLM_NOT_CONFIGURED",
        message: "الخادم لا يحتوي على مفتاح LLM_API_KEY حالياً."
      });
    }

    const { message, history = [] } = req.body || {};
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "INVALID_MESSAGE" });
    }

    const safeHistory = Array.isArray(history)
      ? history.slice(-12).map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: String(m.content || "").slice(0, 1000)
        }))
      : [];

    const upstream = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...safeHistory,
          { role: "user", content: message.slice(0, 1500) }
        ]
      })
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      return res.status(502).json({
        error: "UPSTREAM_ERROR",
        detail: errText.slice(0, 300)
      });
    }

    const data = await upstream.json();
    const reply = data?.choices?.[0]?.message?.content?.trim() || "معلش، ممكن تعيد تاني؟";
    res.json({ reply });
  } catch (err) {
    res.status(500).json({
      error: "SERVER_ERROR",
      message: err.message
    });
  }
});

// Render يحدد المنفذ تلقائياً عبر متغير البيئة PORT
const PORT = process.env.PORT || 3001;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Negdar Smart Jana Backend running on port ${PORT}`);
});
