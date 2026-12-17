
import { jwtVerify } from "jose";
import { sql } from "../_lib/db.js";

import {
    methodNotAllowed,
    requireUser,
    sendJson
} from "../_lib/auth.js";

const encoder = new TextEncoder();

async function checkAui(req, res, admin) {
    const token = req.cookies?.culture_admin_access;

    if (!token) {
        sendJson(res, 401, {
            error: "Сначала откройте AUI"
        });
        return false;
    }

    try {
        const { payload } = await jwtVerify(
            token,
            encoder.encode(process.env.SESSION_SECRET)
        );

        if (
            payload.purpose !== "aui" ||
            String(payload.sub) !== String(admin.id)
        ) {
            throw new Error("Invalid AUI token");
        }

        return true;

    } catch {
        sendJson(res, 401, {
            error: "Доступ к AUI истёк. Войдите повторно"
        });
        return false;
    }
}

export default async function handler(req, res) {
    if (req.method !== "GET") {
        return methodNotAllowed(res, ["GET"]);
    }

    const admin = await requireUser(req, res, sql);

    if (!admin) return;

    if (admin.role !== "Admin") {
        return sendJson(res, 403, {
            error: "Недостаточно прав"
        });
    }

    if (!(await checkAui(req, res, admin))) return;

    try {
        const users = await sql`
            SELECT
                id,
                nickname,
                email,
                role,
                bio,
                avatar,
                banned,
                created_at
            FROM users
            ORDER BY created_at DESC
            LIMIT 500
        `;

        return sendJson(res, 200, {
            users
        });

    } catch (error) {
        console.error("Admin users error:", error);

        return sendJson(res, 500, {
            error: "Не удалось загрузить пользователей"
        });
    }
}
