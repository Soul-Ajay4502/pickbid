import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Prevent Next.js from bundling these packages — Sequelize's dialect loader
  // uses dynamic require() internally which webpack cannot resolve at build time.
  serverExternalPackages: ['sequelize', 'pg', 'pg-hstore', 'pg-pool'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // No other site may frame us: the owner console, the auction screen
          // and every management action would otherwise be clickjackable. Only
          // `frame-ancestors`, not a full CSP: the inline theme script and
          // Next's own inline scripts would need nonces first.
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      // Player photos uploaded via Cloudinary
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      // Google account avatars shown in the nav
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
};

export default nextConfig;
