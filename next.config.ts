import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 온라인 크로키 신청 페이지 — 앱 껍데기(390px)를 쓰지 않는 독립 화면이라 public 의 HTML 을 그대로 내보낸다
  async rewrites() {
    return [
      { source: '/croquis', destination: '/croquis.html' },
      { source: '/croquis/live', destination: '/croquis-live.html' },
    ];
  },
};

export default nextConfig;
