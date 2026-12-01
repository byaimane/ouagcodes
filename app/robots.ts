export const dynamic = 'force-dynamic';

export default function Robots() {
  return null;
}

export async function generateRobots() {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'https://ouag.codes';
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/dashboard/', '/admin/', '/api/', '/auth/'],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
