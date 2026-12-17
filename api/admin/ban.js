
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
            error: "Недостаточно прав"
        });
    }

    if (!(await checkAui(req, res, admin))) return;

    const body = getBody(req);

    const userId = String(body.userId ?? "");

    if (
        !/^[1-9]\d*$/.test(userId) ||
        typeof body.banned !== "boolean"
    ) {
        return sendJson(res, 400, {
            error: "Укажите корректный ID и статус блокировки"
        });
    }

    if (String(admin.id) === userId) {
        return sendJson(res, 400, {
            error: "Нельзя заблокировать собственный аккаунт"
        });
    }

    try {
        const users = await sql`
            UPDATE users
            SET banned = ${body.banned}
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
            user: users[0],
            message: body.banned
                ? "Пользователь заблокирован"
                : "Пользователь разблокирован"
        });

    } catch (error) {
        console.error("Admin ban error:", error);

        return sendJson(res, 500, {
            error: "Не удалось изменить блокировку"
        });
    }
}
