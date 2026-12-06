import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/studio', '/read/studio'],
    },
    sitemap: 'https://through-frost-and-myth.tfamatlas.workers.dev/sitemap.xml',
  };
}
