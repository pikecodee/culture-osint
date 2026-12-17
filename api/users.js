
import { sql } from "./_lib/db.js";

import {
    methodNotAllowed,
    sendJson
} from "./_lib/auth.js";

export default async function handler(req, res) {
    if (req.method !== "GET") {
        return methodNotAllowed(res, ["GET"]);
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
            ORDER BY created_at DESC
            LIMIT 200
        `;

        return sendJson(res, 200, {
            users
        });

    } catch (error) {
        console.error("Users GET error:", error);

        return sendJson(res, 500, {
            error: "Не удалось загрузить пользователей"
        });
    }
}
