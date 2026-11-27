"use strict";
const PROMPT =
  "Ảnh chụp bàn hỗ trợ trong cửa hàng điện thoại ngay khi khách bấm nút gọi nhân viên. Viết đúng MỘT câu tiếng Việt, tối đa 25 từ, mô tả tình huống tại bàn cho nhân viên: có mấy người, khách có vẻ cần gì hoặc có gấp không. Không đoán danh tính, tuổi, giới tính hay dân tộc. Nếu không thấy người, nói rõ là bàn trống.";
class Gemini {
  constructor(config, { fetchImpl = global.fetch } = {}) {
    this.config = config.gemini;
    this.fetch = fetchImpl;
    this.lastError = null;
  }
  get enabled() {
    return Boolean(this.config.apiKey);
  }
  async describe(jpeg) {
    if (!this.enabled) return null;
    try {
      const r = await this.fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.config.model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.config.apiKey,
          },
          signal: AbortSignal.timeout(this.config.timeoutSeconds * 1000),
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: PROMPT },
                  {
                    inline_data: {
                      mime_type: "image/jpeg",
                      data: jpeg.toString("base64"),
                    },
                  },
                ],
              },
            ],
          }),
        },
      );
      if (!r.ok) {
        this.lastError = `GEMINI_HTTP_${r.status}`;
        return null;
      }
      const data = await r.json();
      const note = (data.candidates?.[0]?.content?.parts || [])
        .map((p) => (typeof p.text === "string" ? p.text : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 200);
      this.lastError = note ? null : "GEMINI_EMPTY";
      return note || null;
    } catch (error) {
      this.lastError = ["TimeoutError", "AbortError"].includes(error.name)
        ? "GEMINI_TIMEOUT"
        : "GEMINI_EMPTY";
      return null;
    }
  }
}
module.exports = { Gemini };
