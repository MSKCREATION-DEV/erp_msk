import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // OCR charges : packages natifs / WASM hors bundle webpack.
  serverExternalPackages: [
    "tesseract.js",
    "tesseract.js-core",
    "@napi-rs/canvas",
    "unpdf",
  ],
  // Inclure les .wasm Tesseract dans le lambda OCR (sinon ENOENT en prod).
  outputFileTracingIncludes: {
    "/api/suivi/charges/ocr": [
      "./node_modules/tesseract.js/**/*",
      "./node_modules/tesseract.js-core/**/*",
      "./node_modules/@napi-rs/canvas/**/*",
    ],
    "/suivi/charges/nouveau": [
      "./node_modules/tesseract.js/**/*",
      "./node_modules/tesseract.js-core/**/*",
      "./node_modules/@napi-rs/canvas/**/*",
    ],
  },
  experimental: {
    serverActions: {
      // Défaut Next = 1 Mo → 413 sur photos / PDF charges (OCR max 12 Mo).
      bodySizeLimit: "13mb",
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
