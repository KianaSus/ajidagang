// Vercel Serverless Function Entrypoint for HatiTiga / Webdagang.id Express API
let cachedApp = null;

module.exports = (req, res) => {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
        res.statusCode = 503;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.end(JSON.stringify({
            error: 'SUPABASE_SERVICE_ROLE_KEY belum diatur di Environment Variables Vercel.',
            hint: 'Buka Project Settings -> Environment Variables di dashboard Vercel, tambahkan SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY, lalu lakukan Redeploy.'
        }));
    }

    if (!cachedApp) {
        cachedApp = require('../backend/index');
    }

    return cachedApp(req, res);
};
