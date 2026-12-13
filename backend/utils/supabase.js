const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config();

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://fawppqhuqihcafgszmje.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ FATAL ERROR: SUPABASE_SERVICE_ROLE_KEY tidak ditemukan di file .env!');
    console.error('Silakan cek konfigurasi .env Anda. Server dihentikan.');
    process.exit(1);
}

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

module.exports = supabaseAdmin;
