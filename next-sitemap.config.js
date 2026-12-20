/** @type {import('next-sitemap').IConfig} */
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://vskestates.com').replace(/\/$/, '');

module.exports = {
    siteUrl,
    generateRobotsTxt: true,
    sitemapSize: 5000,
    // Pages that shouldn't be indexed; listings, builders and each country's
    // pages (/in, /ae/browse, ...) come from /server-sitemap.xml
    // (pages/server-sitemap.xml.js), built from the database. The unprefixed
    // country pages only redirect to a country, so they are left out.
    exclude: [
        '/api/*', '/admin', '/admin/*', '/login', '/register', '/profile', '/server-sitemap.xml',
        '/', '/browse', '/new-projects', '/area-converter',
    ],
    robotsTxtOptions: {
        policies: [
            { userAgent: '*', allow: '/', disallow: ['/admin', '/admin/*'] },
        ],
        additionalSitemaps: [`${siteUrl}/server-sitemap.xml`],
    },
    transform: async (config, path) => {
        return {
            loc: path,
            changefreq: 'weekly',
            priority: path === '/' ? 1.0 : 0.7,
            lastmod: new Date().toISOString(),
        };
    },
};
