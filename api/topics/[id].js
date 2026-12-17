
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

    if (
        typeof id !== "string" ||
        !/^[1-9]\d*$/.test(id)
    ) {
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
                    t.content,
                    t.created_at,
                    u.id AS user_id,
                    u.nickname,
                    u.role,
                    u.banned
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
                    c.content,
                    c.created_at,
                    u.id AS user_id,
                    u.nickname,
                    u.role,
                    u.banned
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
            console.error("Topic GET error:", error);

            return sendJson(res, 500, {
                error: "Не удалось загрузить тему"
            });
        }
    }

    // Добавление комментария
    if (req.method === "POST") {
        const user = await requireUser(req, res, sql);

        if (!user) return;

        const content = cleanText(
            getBody(req).content,
            3000
        );

        if (content.length < 1) {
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
                    content
                )
                VALUES (
                    ${id},
                    ${user.id},
                    ${content}
                )
                RETURNING
                    id,
                    content,
                    created_at
            `;

            return sendJson(res, 201, {
                comment: {
                    ...comments[0],
                    user_id: user.id,
                    nickname: user.nickname,
                    role: user.role,
                    banned: user.banned
                }
            });

        } catch (error) {
            console.error("Topic POST error:", error);

            return sendJson(res, 500, {
                error: "Не удалось добавить комментарий"
            });
        }
    }

    return methodNotAllowed(res, ["GET", "POST"]);
}
