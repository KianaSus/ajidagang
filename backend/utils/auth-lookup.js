// Paginated and RPC-backed Supabase Auth user lookup helpers to avoid the default 50-user listUsers() cap.

async function findAuthUserByEmail(supabaseAdmin, rawEmail) {
    const email = String(rawEmail || '').toLowerCase().trim();
    if (!email || !supabaseAdmin) return null;

    if (typeof supabaseAdmin.rpc === 'function') {
        try {
            const { data: rpcRows, error: rpcErr } = await supabaseAdmin.rpc('get_auth_user_by_email', {
                lookup_email: email
            });
            if (!rpcErr && Array.isArray(rpcRows) && rpcRows.length > 0 && rpcRows[0].id) {
                if (
                    supabaseAdmin.auth &&
                    supabaseAdmin.auth.admin &&
                    typeof supabaseAdmin.auth.admin.getUserById === 'function'
                ) {
                    const { data: fullUser, error: fullErr } = await supabaseAdmin.auth.admin.getUserById(rpcRows[0].id);
                    if (!fullErr && fullUser && fullUser.user) {
                        return fullUser.user;
                    }
                }
                return rpcRows[0];
            }
        } catch (_) {
            // Fall back to paginated listUsers if migration 011 RPC has not been applied yet
        }
    }

    if (!supabaseAdmin.auth || !supabaseAdmin.auth.admin || typeof supabaseAdmin.auth.admin.listUsers !== 'function') {
        return null;
    }

    const perPage = 1000;
    const maxPages = 50;
    let previousFirstId = null;

    for (let page = 1; page <= maxPages; page++) {
        const { data: usersData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
        if (listErr || !usersData || !Array.isArray(usersData.users) || usersData.users.length === 0) {
            break;
        }

        const users = usersData.users;
        if (previousFirstId && users[0] && users[0].id === previousFirstId) {
            break;
        }
        previousFirstId = users[0] ? users[0].id : null;

        const match = users.find((u) => String(u.email || '').toLowerCase().trim() === email);
        if (match) return match;

        if (users.length < perPage) {
            break;
        }
    }

    return null;
}

async function buildAuthUserMap(supabaseAdmin) {
    const userMap = {};
    if (!supabaseAdmin || !supabaseAdmin.auth || !supabaseAdmin.auth.admin || typeof supabaseAdmin.auth.admin.listUsers !== 'function') {
        return userMap;
    }

    const perPage = 1000;
    const maxPages = 50;
    let previousFirstId = null;

    for (let page = 1; page <= maxPages; page++) {
        const { data: usersData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
        if (listErr || !usersData || !Array.isArray(usersData.users) || usersData.users.length === 0) {
            break;
        }

        const users = usersData.users;
        if (previousFirstId && users[0] && users[0].id === previousFirstId) {
            break;
        }
        previousFirstId = users[0] ? users[0].id : null;

        for (const u of users) {
            if (!u || !u.id) continue;
            userMap[u.id] = {
                is_active: !!u.email_confirmed_at,
                is_suspended: !!u.banned_until,
                email: u.email || null
            };
        }

        if (users.length < perPage) {
            break;
        }
    }

    return userMap;
}

module.exports = {
    findAuthUserByEmail,
    buildAuthUserMap
};

