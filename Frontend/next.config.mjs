// When the site runs on its own (not behind nginx or the hosting), it passes API
// and picture requests on to the backend itself.
const backend = process.env.BACKEND_URL;

/** @type {import('next').NextConfig} */
const nextConfig = {
    images: { unoptimized: true },
    reactStrictMode: false,
    skipTrailingSlashRedirect: true,
    async rewrites() {
        if (!backend) return [];
        return [
            { source: '/api/:path*/', destination: `${backend}/api/:path*/` },
            { source: '/media/:path*', destination: `${backend}/media/:path*` },
        ];
    },
};

export default nextConfig;
