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

    const email = cleanText(body.email, 254).toLowerCase();

    const password = typeof body.password === "string"
        ? body.password
        : "";

    if (!validEmail(email) || !password) {
        return sendJson(res, 400, {
            error: "Проверь email и пароль"
        });
    }

    try {
        const users = await sql`
            SELECT *
            FROM users
            WHERE email = ${email}
            LIMIT 1
        `;

        if (!users.length) {
            return sendJson(res, 401, {
                error: "Неверный email или пароль"
            });
        }

        const user = users[0];

        const passwordValid = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordValid) {
            return sendJson(res, 401, {
                error: "Неверный email или пароль"
            });
        }

        delete user.password_hash;

        const token = await createSession(user.id);

        setSessionCookie(res, token);

        return sendJson(res, 200, {
            user
        });

    } catch (error) {
        console.error(error);

        return sendJson(res, 500, {
            error: "Ошибка входа"
        });
    }
}