// Netlify Serverless Function Entrypoint for HatiTiga / Webdagang.id Express API
const serverless = require('serverless-http');

let cachedHandler = null;

function getHandler() {
    if (!cachedHandler) {
        const app = require('../../backend/index');
        cachedHandler = serverless(app, {
            binary: [
                'image/*',
                'multipart/form-data',
                'application/octet-stream',
                'application/pdf',
                'video/mp4'
            ]
        });
    }
    return cachedHandler;
}

exports.handler = async (event, context) => {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
        return {
            statusCode: 503,
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
            body: JSON.stringify({
                error: 'SUPABASE_SERVICE_ROLE_KEY belum diatur di Environment Variables Netlify.',
                hint: 'Buka Site configuration -> Environment variables di dashboard Netlify, tambahkan SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY, lalu Trigger deploy.'
            })
        };
    }

    if (event.path && event.path.startsWith('/.netlify/functions/api')) {
        event.path = event.path.replace(/^\/\.netlify\/functions\/api/, '/api') || '/api';
    }

    const handler = getHandler();
    return handler(event, context);
};
