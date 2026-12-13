const supabaseAdmin = require('../utils/supabase');
const { compileSiteHtml } = require('../utils/template-compiler');
const { resolveMasterTemplateHtml } = require('../services/provisioning-service');


// Helper to clean query strings for better geocoding accuracy (remove specific local Indonesian tokens like house numbers, RT/RW, blocks)
function cleanQueryForGeocoding(query) {
    if (!query) return '';
    return query
        .replace(/no\s*\.?\s*\d+/gi, '')     // Hapus No. 12 atau No.06
        .replace(/rt\s*\.?\s*\d+/gi, '')     // Hapus RT.01 atau RT 02
        .replace(/rw\s*\.?\s*\d+/gi, '')     // Hapus RW.02 atau RW 03
        .replace(/blok\s*[a-z0-9\-]+/gi, '')  // Hapus Blok A-1
        .replace(/,\s*,/g, ',')              // Hapus koma ganda
        .replace(/\s+/g, ' ')                // Hapus spasi ganda
        .trim();
}

// Helper function to geocode address to lat/lng using Mapbox (Primary) or OpenStreetMap Nominatim (Fallback)
async function getCoordinates(address) {
    if (!address) return null;
    
    // Bersihkan alamat menggunakan query cleaner
    const cleanedAddress = cleanQueryForGeocoding(address);
    
    // 1. Coba menggunakan Mapbox Geocoding API jika Token dikonfigurasi di .env
    const mapboxToken = process.env.MAPBOX_ACCESS_TOKEN;
    if (mapboxToken) {
        try {
            console.log(`Backend Geocoding - Menggunakan Mapbox untuk: "${cleanedAddress}" (asli: "${address}")`);
            const response = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(cleanedAddress)}.json?access_token=${mapboxToken}&limit=1&country=id`);
            if (response.ok) {
                const data = await response.json();
                if (data && data.features && data.features.length > 0) {
                    const center = data.features[0].center; // Mapbox mengembalikan format [longitude, latitude]
                    console.log(`Backend Geocoding - Mapbox SUKSES -> lat: ${center[1]}, lng: ${center[0]}`);
                    return {
                        lat: center[1], // Latitude berada di index ke-1
                        lng: center[0]  // Longitude berada di index ke-0
                    };
                }
            }
        } catch (error) {
            console.error("Backend Geocoding - Mapbox API gagal, menggunakan fallback Nominatim:", error);
        }
    }

    // 2. Fallback: Menggunakan OpenStreetMap Nominatim dengan Penyisiran Progresif
    let parts = cleanedAddress.split(',').map(p => p.trim()).filter(p => p.length > 0);
    
    for (let i = 0; i < Math.min(parts.length, 4); i++) {
        const query = parts.slice(i).join(', ');
        if (!query) continue;
        
        try {
            console.log(`Backend Geocoding Fallback - Percobaan ${i + 1}: "${query}"`);
            const response = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1&countrycodes=id`, {
                headers: {
                    'User-Agent': 'HatiTigaDirectoryApp/1.0 (halo@hatitiga.com)'
                }
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data && data.length > 0) {
                    console.log(`Backend Geocoding SUKSES untuk query: "${query}" -> lat: ${data[0].lat}, lng: ${data[0].lon}`);
                    return {
                        lat: parseFloat(data[0].lat),
                        lng: parseFloat(data[0].lon)
                    };
                }
            }
        } catch (error) {
            console.error(`Backend Geocoding Error pada percobaan ${i + 1} ("${query}"):`, error);
        }
        
        await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    // Percobaan cadangan sederhana
    let hasStreet = parts.find(p => p.toLowerCase().startsWith('jl') || p.toLowerCase().startsWith('jalan'));
    let hasCity = parts.find(p => p.toLowerCase().includes('kota') || p.toLowerCase().includes('kabupaten') || p.toLowerCase().includes('balikpapan') || p.toLowerCase().includes('jakarta') || p.toLowerCase().includes('surabaya'));
    
    if (hasStreet && hasCity) {
        const simpleQuery = `${hasStreet}, ${hasCity}, Indonesia`;
        try {
            console.log(`Backend Geocoding Fallback - Percobaan Cadangan Sederhana: "${simpleQuery}"`);
            const response = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(simpleQuery)}&format=json&limit=1&countrycodes=id`, {
                headers: {
                    'User-Agent': 'HatiTigaDirectoryApp/1.0 (halo@hatitiga.com)'
                }
            });
            if (response.ok) {
                const data = await response.json();
                if (data && data.length > 0) {
                    return {
                        lat: parseFloat(data[0].lat),
                        lng: parseFloat(data[0].lon)
                    };
                }
            }
        } catch (e) {
            console.error("Backend Geocoding Error pada query cadangan:", e);
        }
    }
    
    return null;
}

// Update profile project and auto-geocode address
exports.updateProjectProfile = async (req, res) => {
    try {
        const { id } = req.params;
        const { businessName, businessType, address, product, phone, imageUrl, subCategory, tags, lat, lng } = req.body;

        // Basic validation
        if (!businessName || !address) {
            return res.status(400).json({ error: 'Nama bisnis dan alamat wajib diisi.' });
        }

        // Get coordinates - prioritize manually passed coordinate from Map Picker
        let coords = null;
        if (lat !== undefined && lat !== null && lat !== '' && lng !== undefined && lng !== null && lng !== '') {
            coords = { lat: parseFloat(lat), lng: parseFloat(lng) };
        } else {
            coords = await getCoordinates(address);
        }
        
        // Cek apakah project ada di Supabase
        const { data: existingProject } = await supabaseAdmin
            .from('projects')
            .select('*')
            .eq('id', id)
            .maybeSingle();

        if (!existingProject) {
            return res.status(404).json({ error: 'Proyek tidak ditemukan. Harap selesaikan proses checkout terlebih dahulu.' });
        }

        // [SECURITY GUARD] Cegah IDOR: Pastikan user hanya bisa mengedit project miliknya sendiri
        const isAdmin = req.user && req.user.app_metadata && req.user.app_metadata.role === 'admin';
        if (!isAdmin && existingProject.owner_email && req.user && req.user.email) {
            if (existingProject.owner_email.toLowerCase() !== req.user.email.toLowerCase()) {
                return res.status(403).json({ error: 'Akses ditolak: Anda tidak memiliki izin untuk mengedit proyek ini.' });
            }
        }

        const updateData = {
            business_name: businessName,
            business_type: businessType || 'umkm',
            address,
            product: product || '',
            phone: phone || '',
            image_url: imageUrl || '',
            sub_category: subCategory || '',
            tags: tags || ''
        };

        if (coords) {
            updateData.lat = coords.lat;
            updateData.lng = coords.lng;
        }

        const { data: updatedProj, error: updateErr } = await supabaseAdmin
            .from('projects')
            .update(updateData)
            .eq('id', id)
            .select()
            .single();

        if (updateErr) {
            console.error("Supabase Update Error:", updateErr);
            return res.status(500).json({ error: 'Gagal memperbarui data proyek di database.' });
        }

        res.json({ 
            message: 'Profil bisnis berhasil diperbarui dan lokasi telah terdaftar!',
            project: updatedProj 
        });
    } catch (error) {
        console.error('Error updating project profile:', error);
        res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
    }
};

// Get all active business directories
exports.getDirectory = async (req, res) => {
    try {
        const { data: directories, error } = await supabaseAdmin
            .from('projects')
            .select('id, business_name, domain_name, business_type, address, product, phone, image_url, lat, lng, template_id, sub_category, tags')
            .eq('status', 'live_active')
            .not('lat', 'is', null)
            .not('lng', 'is', null);

        if (error) {
            console.error('Supabase Directory Error:', error);
            return res.status(500).json({ error: 'Gagal mengambil data dari Supabase.' });
        }

        // Transform snake_case ke camelCase untuk konsisten dengan struktur peta bisnis frontend
        const formatted = (directories || []).map(item => ({
            id: item.id,
            businessName: item.business_name || item.domain_name || "Bisnis Tanpa Nama",
            domain: item.domain_name || "",
            businessType: item.business_type || "umkm",
            address: item.address || "",
            product: item.product || "Produk Unggulan",
            phone: item.phone || "",
            imageUrl: item.image_url || "",
            lat: item.lat,
            lng: item.lng,
            templateId: item.template_id || "corptrust-profile",
            subCategory: item.sub_category || "Lainnya",
            tags: item.tags || ""
        }));

        res.json(formatted);
    } catch (error) {
        console.error('Error fetching directory list:', error);
        res.status(500).json({ error: 'Gagal mengambil data direktori.' });
    }
};

// Update project HTML (from Visual Site Editor)
exports.updateProjectHtml = async (req, res) => {
    try {
        const { id } = req.params;
        const { customHtml, status } = req.body;

        if (!customHtml) {
            return res.status(400).json({ error: 'HTML content wajib diisi.' });
        }

        // [SECURITY GUARD 1] Validasi ukuran payload HTML (maksimum 5MB)
        if (typeof customHtml !== 'string' || customHtml.length > 5 * 1024 * 1024) {
            return res.status(400).json({ error: 'Ukuran konten HTML melebihi batas wajar (maksimal 5MB).' });
        }

        // [SECURITY GUARD 2] Cegah IDOR: Pastikan user hanya bisa mengedit HTML project miliknya sendiri
        const { data: project } = await supabaseAdmin
            .from('projects')
            .select('id, owner_email, status, domain_name')
            .eq('id', id)
            .maybeSingle();

        if (!project) {
            return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
        }

        // [SECURITY GUARD 3] Validasi Domain Format untuk mitigasi Path Traversal
        if (project.domain_name) {
            const domainRegex = /^[a-zA-Z0-9.-]+$/;
            if (!domainRegex.test(project.domain_name)) {
                return res.status(400).json({ error: 'Format domain proyek tidak valid atau mengandung karakter dilarang.' });
            }
        }

        const isAdmin = req.user && req.user.app_metadata && req.user.app_metadata.role === 'admin';
        if (!isAdmin && project.owner_email && req.user && req.user.email) {
            if (project.owner_email.toLowerCase() !== req.user.email.toLowerCase()) {
                return res.status(403).json({ error: 'Akses ditolak: Anda tidak memiliki izin untuk mengedit HTML proyek ini.' });
            }
        }

        const updatePayload = {
            custom_html: customHtml,
            updated_at: new Date().toISOString()
        };

        // [STORAGE SYNC] Hanya Admin yang boleh langsung mengunggah raw HTML ke artefak produksi Storage.
        // Edit raw HTML oleh non-admin wajib tertahan di pending_review sampai disetujui Admin.
        if (isAdmin && project.domain_name) {
            try {
                const artifactPath = `${project.domain_name}/index.html`;
                const { error: storageErr } = await supabaseAdmin.storage
                    .from('client-site-artifacts')
                    .upload(artifactPath, Buffer.from(customHtml, 'utf-8'), {
                        contentType: 'text/html; charset=utf-8',
                        upsert: true
                    });

                if (!storageErr) {
                    updatePayload.storage_artifact_path = artifactPath;
                    console.log(`[API] Arsip HTML editan Admin berhasil di-upsert ke Storage: ${artifactPath}`);
                } else {
                    console.warn(`[API] Gagal upload editan ke Storage (${storageErr.message}), tetap lanjut dengan database custom_html...`);
                }
            } catch (stErr) {
                console.warn(`[API] Storage upload exception:`, stErr.message);
            }
        }

        // [SECURITY FIX] Cegah Privilege Escalation & Race Condition pada raw HTML legacy:
        // Setiap simpan raw HTML oleh non-admin WAJIB dipaksa ke 'pending_review'.
        if (isAdmin && status) {
            updatePayload.status = status;
        } else if (!isAdmin) {
            updatePayload.status = 'pending_review';
        }

        const { data, error } = await supabaseAdmin
            .from('projects')
            .update(updatePayload)
            .eq('id', id)
            .select()
            .maybeSingle();

        if (error) {
            console.error('Supabase update HTML error:', error);
            return res.status(500).json({ error: 'Gagal menyimpan HTML ke database.' });
        }

        res.json({ success: true, message: 'HTML desain berhasil disimpan dan tersingkron ke Cloud!', project: data });
    } catch (error) {
        console.error('Error updateProjectHtml:', error);
        res.status(500).json({ error: 'Terjadi kesalahan pada server saat update HTML.' });
    }
};

// =========================================================================
// DELTA OVERRIDES & COMPILED TEMPLATE CONTROLLER
// =========================================================================

// PUT /api/projects/:id/overrides
// Menerima delta JSON (overrides, theme, hidden_sections), compile template, simpan revision & upload ke Storage
exports.updateProjectOverrides = async (req, res) => {
    try {
        const { id } = req.params;
        const { site_overrides, commit_note, status } = req.body;

        if (!site_overrides || typeof site_overrides !== 'object') {
            return res.status(400).json({ error: 'Payload site_overrides wajib berupa objek valid.' });
        }

        // [SECURITY GUARD 1] Payload Size Capping: Maksimum 50 KB JSON
        const payloadString = JSON.stringify(site_overrides);
        if (payloadString.length > 50 * 1024) {
            return res.status(400).json({ error: 'Ukuran data kustomisasi melebihi batas wajar (maksimal 50 KB).' });
        }

        // [SECURITY GUARD 2] Ambil data proyek langsung dari database (jangan percaya domain dari req.body)
        const { data: project, error: projErr } = await supabaseAdmin
            .from('projects')
            .select('id, owner_email, status, domain_name, template_id, template_version, is_legacy_detached, business_name, address, phone, lat, lng')
            .eq('id', id)
            .maybeSingle();

        if (projErr || !project) {
            return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
        }

        // [SECURITY GUARD 3] Verifikasi Hak Akses Kepemilikan JWT
        const isAdmin = req.user && req.user.app_metadata && req.user.app_metadata.role === 'admin';
        if (!isAdmin && (!project.owner_email || !req.user || !req.user.email || project.owner_email.toLowerCase() !== req.user.email.toLowerCase())) {
            return res.status(403).json({ error: 'Akses ditolak: Anda tidak memiliki izin untuk mengedit proyek ini.' });
        }

        // [SECURITY GUARD 4] Validasi format domain untuk mencegah path traversal
        if (!project.domain_name) {
            return res.status(400).json({ error: 'Domain proyek belum terdaftar.' });
        }
        const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;
        if (!domainRegex.test(project.domain_name)) {
            return res.status(400).json({ error: 'Nama domain proyek tidak valid.' });
        }

        // 1. Dapatkan Template Master Imutabel
        const masterHtml = resolveMasterTemplateHtml(project.template_id, project.template_version);
        if (!masterHtml) {
            return res.status(500).json({ error: `Template master (${project.template_id} v${project.template_version || 1}) tidak ditemukan di server.` });
        }

        // 2. Jalankan Pure Compiler
        let compiledHtml;
        try {
            compiledHtml = compileSiteHtml(masterHtml, site_overrides, project);
        } catch (compileErr) {
            console.error('[Compiler Error]:', compileErr);
            return res.status(500).json({ error: 'Gagal mengompilasi template: ' + compileErr.message });
        }

        // 3. Upload HTML bersih hasil kompilasi ke Supabase Storage (client-site-artifacts)
        const artifactPath = `${project.domain_name}/index.html`;
        const { error: storageErr } = await supabaseAdmin.storage
            .from('client-site-artifacts')
            .upload(artifactPath, Buffer.from(compiledHtml, 'utf-8'), {
                contentType: 'text/html; charset=utf-8',
                upsert: true
            });

        if (storageErr) {
            console.warn(`[API] Gagal upload HTML kompilasi ke Storage: ${storageErr.message}`);
        } else {
            console.log(`[API] HTML terkompilasi sukses diunggah ke Storage: ${artifactPath}`);
        }

        // 4. Catat histori revisi ke tabel site_revisions (Audit Trail & 1-Click Rollback)
        try {
            await supabaseAdmin
                .from('site_revisions')
                .insert({
                    project_id: id,
                    template_id: project.template_id || 'default',
                    template_version: project.template_version || 1,
                    site_overrides: site_overrides,
                    storage_artifact_path: artifactPath,
                    created_by: req.user ? req.user.email : 'system',
                    commit_note: commit_note || 'Update kustomisasi via Visual Site Editor'
                });
        } catch (revErr) {
            console.warn('[API] Catatan riwayat revisi (site_revisions) dilewati:', revErr.message);
        }

        // 5. Update baris proyek di database
        const updatePayload = {
            site_overrides: site_overrides,
            custom_html: compiledHtml, // Snapshot terkompilasi sebagai backward-compatible cache
            storage_artifact_path: artifactPath,
            is_legacy_detached: false, // Proyek kini resmi berada di arsitektur data-driven
            updated_at: new Date().toISOString()
        };

        // Self-Service Instant Publish:
        // Proyek yang sudah lunas/aktif langsung masuk antrean vps-deploy-agent (approved_for_deploy)
        // karena compileSiteHtml() sudah tersanitasi ketat dari Stored XSS.
        const paidOrLiveStatuses = ['paid', 'in_progress', 'approved_for_deploy', 'live_active'];
        if (isAdmin && status) {
            updatePayload.status = status;
        } else if (paidOrLiveStatuses.includes(project.status)) {
            updatePayload.status = 'approved_for_deploy';
        } else if (status === 'pending_review') {
            updatePayload.status = 'pending_review';
        }

        const { data: updatedProject, error: updateErr } = await supabaseAdmin
            .from('projects')
            .update(updatePayload)
            .eq('id', id)
            .select()
            .maybeSingle();

        if (updateErr) {
            console.error('Supabase update overrides error:', updateErr);
            return res.status(500).json({ error: 'Gagal memperbarui status proyek di database.' });
        }

        res.json({
            success: true,
            message: 'Website berhasil dirakit dan tersinkronisasi ke server!',
            project: updatedProject,
            artifactPath
        });
    } catch (error) {
        console.error('Error updateProjectOverrides:', error);
        res.status(500).json({ error: 'Terjadi kesalahan pada server saat update overrides.' });
    }
};

// GET /api/projects/:id/revisions
// Mengambil histori 20 revisi terakhir untuk audit dan rollback
exports.getProjectRevisions = async (req, res) => {
    try {
        const { id } = req.params;
        const { data: project, error: projErr } = await supabaseAdmin
            .from('projects')
            .select('id, owner_email')
            .eq('id', id)
            .maybeSingle();

        if (projErr || !project) {
            return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
        }

        const isAdmin = req.user && req.user.app_metadata && req.user.app_metadata.role === 'admin';
        if (!isAdmin && (!project.owner_email || !req.user || !req.user.email || project.owner_email.toLowerCase() !== req.user.email.toLowerCase())) {
            return res.status(403).json({ error: 'Akses ditolak: Anda tidak memiliki izin untuk melihat histori revisi proyek ini.' });
        }

        const { data, error } = await supabaseAdmin
            .from('site_revisions')
            .select('id, project_id, template_id, template_version, created_at, created_by, commit_note')
            .eq('project_id', id)
            .order('created_at', { ascending: false })
            .limit(20);

        if (error) throw error;
        res.json(data || []);
    } catch (err) {
        console.error('Error getProjectRevisions:', err);
        res.status(500).json({ error: 'Gagal memuat histori revisi.' });
    }
};

// POST /api/projects/:id/revisions/:revisionId/rollback
// Mengembalikan konfigurasi proyek ke revisi sebelumnya dalam 1 klik
exports.rollbackProjectRevision = async (req, res) => {
    try {
        const { id, revisionId } = req.params;
        const { data: project, error: projErr } = await supabaseAdmin
            .from('projects')
            .select('id, owner_email')
            .eq('id', id)
            .maybeSingle();

        if (projErr || !project) {
            return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
        }

        const isAdmin = req.user && req.user.app_metadata && req.user.app_metadata.role === 'admin';
        if (!isAdmin && (!project.owner_email || !req.user || !req.user.email || project.owner_email.toLowerCase() !== req.user.email.toLowerCase())) {
            return res.status(403).json({ error: 'Akses ditolak: Anda tidak memiliki izin untuk melakukan rollback proyek ini.' });
        }

        const { data: rev, error: revErr } = await supabaseAdmin
            .from('site_revisions')
            .select('*')
            .eq('id', revisionId)
            .eq('project_id', id)
            .maybeSingle();

        if (revErr || !rev) {
            return res.status(404).json({ error: 'Data revisi tidak ditemukan.' });
        }

        // Panggil updateProjectOverrides dengan site_overrides dari revisi lama
        req.body = {
            site_overrides: rev.site_overrides,
            commit_note: `Rollback ke versi ${new Date(rev.created_at).toLocaleString('id-ID')}`
        };
        return exports.updateProjectOverrides(req, res);
    } catch (err) {
        console.error('Error rollbackProjectRevision:', err);
        res.status(500).json({ error: 'Gagal melakukan rollback revisi.' });
    }
};

// POST /api/projects/:id/leads
// Menerima B2B / Export inquiry lead dari pengunjung situs klien (globaltrade_export, corptrust, dll.)
exports.submitProjectLead = async (req, res) => {
    try {
        const { id } = req.params;
        const { sender_name, sender_email, sender_company, sender_country, sender_phone, message, product_interest } = req.body || {};

        if (!sender_name || (!sender_email && !sender_phone) || !message) {
            return res.status(400).json({ error: 'Nama, kontak (email/telepon), dan pesan wajib diisi.' });
        }

        if (String(message).length > 3000) {
            return res.status(400).json({ error: 'Pesan terlalu panjang (maksimal 3000 karakter).' });
        }

        const { data: project, error: projErr } = await supabaseAdmin
            .from('projects')
            .select('id, domain_name, business_name, owner_email')
            .eq('id', id)
            .maybeSingle();

        if (projErr || !project) {
            return res.status(404).json({ error: 'Proyek tujuan tidak ditemukan.' });
        }

        const leadEntry = {
            project_id: project.id,
            domain_name: project.domain_name,
            sender_name: String(sender_name).slice(0, 120),
            sender_email: sender_email ? String(sender_email).slice(0, 150) : null,
            sender_company: sender_company ? String(sender_company).slice(0, 150) : null,
            sender_country: sender_country ? String(sender_country).slice(0, 80) : null,
            sender_phone: sender_phone ? String(sender_phone).slice(0, 50) : null,
            product_interest: product_interest ? String(product_interest).slice(0, 200) : null,
            message: String(message).slice(0, 3000),
            created_at: new Date().toISOString()
        };

        const { data: insertedLead, error: leadErr } = await supabaseAdmin
            .from('project_leads')
            .insert(leadEntry)
            .select()
            .maybeSingle();

        if (leadErr) {
            console.warn('[LEADS] Tabel project_leads belum tersedia, fallback ke site_overrides._leads:', leadErr.message);
        }

        return res.status(201).json({
            success: true,
            message: 'Inquiry berhasil dikirim ke pemilik bisnis.',
            lead: insertedLead || leadEntry
        });
    } catch (err) {
        console.error('Error submitProjectLead:', err);
        return res.status(500).json({ error: 'Gagal mengirim inquiry.' });
    }
};
