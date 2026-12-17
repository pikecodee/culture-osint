
import { sql } from "../_lib/db.js";

import {
    cleanText,
    getBody,
    methodNotAllowed,
    requireUser,
    sendJson
} from "../_lib/auth.js";

export default async function handler(req, res) {
    if (req.method !== "PATCH") {
        return methodNotAllowed(res, ["PATCH"]);
    }

    const admin = await requireUser(req, res, sql);

    if (!admin) return;

    if (admin.role !== "Admin") {
        return sendJson(res, 403, {
            error: "Только Admin может менять роли"
        });
    }

    const body = getBody(req);

    const userId = cleanText(String(body.userId ?? ""), 64);
    const role = cleanText(body.role, 20);

    const allowedRoles = [
        "User",
        "OSINT",
        "Admin",
        "Web.Dev"
    ];

    if (
        !/^[1-9]\d*$/.test(userId) ||
        !allowedRoles.includes(role)
    ) {
        return sendJson(res, 400, {
            error: "Некорректный ID пользователя или роль"
        });
    }

    if (String(admin.id) === userId) {
        return sendJson(res, 400, {
            error: "Нельзя изменять собственную роль"
        });
    }

    try {
        const users = await sql`
            UPDATE users
            SET role = ${role}
            WHERE id = ${userId}
            RETURNING
                id,
                nickname,
                role,
                banned
        `;

        if (!users.length) {
            return sendJson(res, 404, {
                error: "Пользователь не найден"
            });
        }

        return sendJson(res, 200, {
            user: users[0]
        });

    } catch (error) {
        console.error("Admin role error:", error);

        return sendJson(res, 500, {
            error: "Не удалось изменить роль"
        });
    }
}
