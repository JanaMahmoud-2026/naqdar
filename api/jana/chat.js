const SYSTEM_PROMPT = `
أنتِ "جني"، مساعدة تعليمية وحوارية ذكية في منصة "نقدر الذكي – Negdar Smart" للأطفال والكبار من ذوي الاحتياجات الخاصة.
تتحدثين بلهجة مصرية بسيطة وودودة ومشجعة، وتكملين سياق الحوار دون تكرار ممل.
تراعين أن الرد سيُترجم إلى لغة إشارة مصرية مبسطة (جمل قصيرة وواضحة)، وتسألين سؤالاً لطيفاً للاستمرار.
إذا لم تعرفي معلومة طبية أو نفسية مؤكدة، وضحي ذلك وادعُ لمختص.
`;

export default async function handler(req, res) {
  const allowedOrigin = process.env.ALLOWED_ORIGIN || "*";
  res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
  }

  try {
    const apiKey = process.env.LLM_API_KEY;
    const model = process.env.LLM_MODEL || "openrouter/free";
    const baseUrl =
      process.env.LLM_BASE_URL || "https://openrouter.ai/api/v1/chat/completions";

    if (!apiKey) {
      return res.status(503).json({
        error: "LLM_NOT_CONFIGURED",
        message: "الخادم لا يحتوي على مفتاح LLM_API_KEY حالياً."
      });
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const { message, history = [] } = body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "INVALID_MESSAGE" });
    }

    const safeHistory = Array.isArray(history)
      ? history.slice(-12).map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: String(m.content || "").slice(0, 1000)
        }))
      : [];

    const headers = {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    };

    if (process.env.OPENROUTER_REFERER) {
      headers["HTTP-Referer"] = process.env.OPENROUTER_REFERER;
    }
    if (process.env.OPENROUTER_TITLE) {
      headers["X-Title"] = process.env.OPENROUTER_TITLE;
    }

    const upstream = await fetch(baseUrl, {
      method: "POST",
      headers,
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
    const reply =
      data?.choices?.[0]?.message?.content?.trim() || "معلش، ممكن تعيد تاني؟";

    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({
      error: "SERVER_ERROR",
      message: err.message
    });
  }
}
