
import bcrypt from "bcryptjs";
import { sql } from "../_lib/db.js";

import {
    cleanText,
    createSession,
    getBody,
    methodNotAllowed,
    sendJson,
    setSessionCookie,
    validEmail
} from "../_lib/auth.js";

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return methodNotAllowed(res, ["POST"]);
    }

    const body = getBody(req);

    const nickname = cleanText(body.nickname, 24);
    const email = cleanText(body.email, 254).toLowerCase();

    const password = typeof body.password === "string"
        ? body.password
        : "";

    if (!/^[\p{L}\p{N}_-]{3,24}$/u.test(nickname)) {
        return sendJson(res, 400, {
            error: "Никнейм должен содержать 3–24 символа"
        });
    }

    if (!validEmail(email)) {
        return sendJson(res, 400, {
            error: "Некорректный email"
        });
    }

    if (password.length < 8 || password.length > 128) {
        return sendJson(res, 400, {
            error: "Пароль должен содержать от 8 до 128 символов"
        });
    }

    try {
        const passwordHash = await bcrypt.hash(password, 12);

        const users = await sql`
            INSERT INTO users (
                nickname,
                email,
                password_hash,
                role,
                bio,
                avatar,
                banned
            )
            VALUES (
                ${nickname},
                ${email},
                ${passwordHash},
                'User',
                '',
                '',
                FALSE
            )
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

        const user = users[0];

        const token = await createSession(user.id);
        setSessionCookie(res, token);

        return sendJson(res, 201, {
            user
        });

    } catch (error) {
        if (error.code === "23505") {
            return sendJson(res, 409, {
                error: "Email или никнейм уже занят"
            });
        }

        console.error("Registration error:", error);

        return sendJson(res, 500, {
            error: "Не удалось создать аккаунт"
        });
    }
}
