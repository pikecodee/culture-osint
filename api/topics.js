
import { sql } from "./_lib/db.js";

import {
    cleanText,
    getBody,
    isStaff,
    methodNotAllowed,
    requireUser,
    sendJson
} from "./_lib/auth.js";

export default async function handler(req, res) {

    // Получение списка тем
    if (req.method === "GET") {
        try {
            const topics = await sql`
                SELECT
                    t.id,
                    t.title,
                    t.content,
                    t.created_at,
                    u.id AS user_id,
                    u.nickname,
                    u.role,
                    u.banned
                FROM topics t
                JOIN users u ON u.id = t.user_id
                ORDER BY t.created_at DESC
                LIMIT 100
            `;

            return sendJson(res, 200, { topics });

        } catch (error) {
            console.error("Topics GET error:", error);

            return sendJson(res, 500, {
                error: "Не удалось загрузить темы"
            });
        }
    }

    // Создание темы
    if (req.method === "POST") {
        const user = await requireUser(req, res, sql);

        if (!user) return;

        if (!isStaff(user)) {
            return sendJson(res, 403, {
                error: "Недостаточно прав для создания темы"
            });
        }

        const body = getBody(req);

        const title = cleanText(body.title, 120);
        const content = cleanText(body.content, 10000);

        if (title.length < 3 || content.length < 3) {
            return sendJson(res, 400, {
                error: "Название и текст должны содержать минимум 3 символа"
            });
        }

        try {
            const topics = await sql`
                INSERT INTO topics (
                    user_id,
                    title,
                    content
                )
                VALUES (
                    ${user.id},
                    ${title},
                    ${content}
                )
                RETURNING
                    id,
                    title,
                    content,
                    created_at
            `;

            return sendJson(res, 201, {
                topic: topics[0]
            });

        } catch (error) {
            console.error("Topics POST error:", error);

            return sendJson(res, 500, {
                error: "Не удалось создать тему"
            });
        }
    }

    return methodNotAllowed(res, ["GET", "POST"]);
}
