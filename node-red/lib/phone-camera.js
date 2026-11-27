"use strict";
class PhoneCamera {
  constructor(config, { fetchImpl = global.fetch } = {}) {
    this.config = config.phoneCamera;
    this.fetch = fetchImpl;
  }
  get configured() {
    return Boolean(this.config.url);
  }
  async capture() {
    const fail = (code) => {
      const error = new Error(code);
      error.code = code;
      throw error;
    };
    if (!this.configured) fail("CAMERA_DISABLED");
    try {
      const headers = {};
      if (this.config.user)
        headers.Authorization = `Basic ${Buffer.from(`${this.config.user}:${this.config.password}`).toString("base64")}`;
      const response = await this.fetch(this.config.url, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(this.config.timeoutSeconds * 1000),
      });
      if (!response.ok) fail(`CAMERA_HTTP_${response.status}`);
      if (Number(response.headers.get("content-length")) > this.config.maxBytes)
        fail("CAMERA_TOO_LARGE");
      const jpeg = Buffer.from(await response.arrayBuffer());
      if (jpeg.length > this.config.maxBytes) fail("CAMERA_TOO_LARGE");
      if (jpeg[0] !== 255 || jpeg[1] !== 216 || jpeg[2] !== 255)
        fail("CAMERA_NOT_JPEG");
      return jpeg;
    } catch (error) {
      if (/^CAMERA_(HTTP_\d+|TOO_LARGE|NOT_JPEG)$/.test(error.code || ""))
        fail(error.code);
      fail(
        ["TimeoutError", "AbortError"].includes(error.name)
          ? "CAMERA_TIMEOUT"
          : "CAMERA_UNREACHABLE",
      );
    }
  }
}
module.exports = { PhoneCamera };
