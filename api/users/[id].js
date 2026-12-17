
import { sql } from "../_lib/db.js";

import {
    methodNotAllowed,
    sendJson
} from "../_lib/auth.js";

export default async function handler(req, res) {
    if (req.method !== "GET") {
        return methodNotAllowed(res, ["GET"]);
    }

    const id = req.query.id;

    if (
        typeof id !== "string" ||
        !/^[1-9]\d*$/.test(id)
    ) {
        return sendJson(res, 400, {
            error: "Некорректный ID"
        });
    }

    try {
        const users = await sql`
            SELECT
                id,
                nickname,
                role,
                bio,
                avatar,
                banned,
                created_at
            FROM users
            WHERE id = ${id}
            LIMIT 1
        `;

        if (!users.length) {
            return sendJson(res, 404, {
                error: "Пользователь не найден"
            });
        }

        const topics = await sql`
            SELECT
                id,
                title,
                content,
                created_at
            FROM topics
            WHERE user_id = ${id}
            ORDER BY created_at DESC
            LIMIT 100
        `;

        return sendJson(res, 200, {
            user: users[0],
            topics
        });

    } catch (error) {
        console.error("User profile error:", error);

        return sendJson(res, 500, {
            error: "Не удалось загрузить профиль"
        });
    }
}
