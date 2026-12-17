import { sql } from "../_lib/db.js";

import {
    cleanText,
    getBody,
    methodNotAllowed,
    requireUser,
    sendJson
} from "../_lib/auth.js";

export default async function handler(req, res) {
    const id = req.query.id;

    if (typeof id !== "string") {
        return sendJson(res, 400, {
            error: "Некорректный ID темы"
        });
    }

    // Получение темы и комментариев
    if (req.method === "GET") {
        try {
            const topics = await sql`
                SELECT
                    t.id,
                    t.title,
                    t.body,
                    t.created_at,
                    u.nickname,
                    u.role
                FROM topics t
                JOIN users u ON u.id = t.user_id
                WHERE t.id = ${id}
                LIMIT 1
            `;

            if (!topics.length) {
                return sendJson(res, 404, {
                    error: "Тема не найдена"
                });
            }

            const comments = await sql`
                SELECT
                    c.id,
                    c.body,
                    c.created_at,
                    u.nickname,
                    u.role
                FROM comments c
                JOIN users u ON u.id = c.user_id
                WHERE c.topic_id = ${id}
                ORDER BY c.created_at ASC
                LIMIT 300
            `;

            return sendJson(res, 200, {
                topic: topics[0],
                comments
            });

        } catch (error) {
            console.error(error);

            return sendJson(res, 500, {
                error: "Не удалось загрузить тему"
            });
        }
    }

    // Добавление комментария
    if (req.method === "POST") {
        const user = await requireUser(req, res, sql);

        if (!user) {
            return;
        }

        const content = cleanText(
            getBody(req).body,
            3000
        );

        if (!content) {
            return sendJson(res, 400, {
                error: "Комментарий не может быть пустым"
            });
        }

        try {
            const exists = await sql`
                SELECT id
                FROM topics
                WHERE id = ${id}
                LIMIT 1
            `;

            if (!exists.length) {
                return sendJson(res, 404, {
                    error: "Тема не найдена"
                });
            }

            const comments = await sql`
                INSERT INTO comments (
                    topic_id,
                    user_id,
                    body
                )
                VALUES (
                    ${id},
                    ${user.id},
                    ${content}
                )
                RETURNING
                    id,
                    body,
                    created_at
            `;

            return sendJson(res, 201, {
                comment: comments[0]
            });

        } catch (error) {
            console.error(error);

            return sendJson(res, 500, {
                error: "Не удалось добавить комментарий"
            });
        }
    }

    return methodNotAllowed(res, ["GET", "POST"]);
}