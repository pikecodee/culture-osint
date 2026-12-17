
import { jwtVerify } from "jose";
import { sql } from "../_lib/db.js";

import {
    getBody,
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
            error: "Доступ к AUI истёк"
        });
        return false;
    }
}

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

    if (!(await checkAui(req, res, admin))) return;

    const body = getBody(req);

    const userId = String(body.userId ?? "");
    const role = body.role;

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
