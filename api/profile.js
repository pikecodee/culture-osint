
import { sql } from "./_lib/db.js";

import {
    cleanText,
    getBody,
    methodNotAllowed,
    requireUser,
    sendJson,
    validAvatar
} from "./_lib/auth.js";

export default async function handler(req, res) {
    if (req.method !== "PATCH") {
        return methodNotAllowed(res, ["PATCH"]);
    }

    const user = await requireUser(req, res, sql);

    if (!user) return;

    const body = getBody(req);

    const nickname = cleanText(body.nickname, 24);
    const bio = cleanText(body.bio, 500);
    const avatar = cleanText(body.avatar, 500);

    if (!/^[\p{L}\p{N}_-]{3,24}$/u.test(nickname)) {
        return sendJson(res, 400, {
            error: "Некорректный никнейм"
        });
    }

    if (!validAvatar(avatar)) {
        return sendJson(res, 400, {
            error: "Аватар должен быть HTTPS-ссылкой"
        });
    }

    try {
        const users = await sql`
            UPDATE users
            SET
                nickname = ${nickname},
                bio = ${bio},
                avatar = ${avatar}
            WHERE id = ${user.id}
            RETURNING
                id,
                nickname,
                email,
                role,
                bio,
                avatar,
                banned,
                created_at
        `;

        return sendJson(res, 200, {
            user: users[0]
        });

    } catch (error) {
        if (error.code === "23505") {
            return sendJson(res, 409, {
                error: "Этот никнейм уже занят"
            });
        }

        console.error("Profile update error:", error);

        return sendJson(res, 500, {
            error: "Не удалось сохранить профиль"
        });
    }
}
