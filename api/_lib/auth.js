
import { SignJWT, jwtVerify } from "jose";

const COOKIE_NAME = "culture_session";
const encoder = new TextEncoder();

function getSecret() {
    const value = process.env.SESSION_SECRET;

    if (!value || value.length < 32) {
        throw new Error("SESSION_SECRET must contain at least 32 characters");
    }

    return encoder.encode(value);
}

export function sendJson(res, status, data) {
    res.status(status);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.end(JSON.stringify(data));
}

export function methodNotAllowed(res, methods) {
    res.setHeader("Allow", methods.join(", "));
    return sendJson(res, 405, {
        error: "Метод не поддерживается"
    });
}

export function getBody(req) {
    return req.body && typeof req.body === "object"
        ? req.body
        : {};
}

export function cleanText(value, maxLength) {
    if (typeof value !== "string") return "";
    return value.trim().slice(0, maxLength);
}

export function validEmail(email) {
    return typeof email === "string"
        && email.length <= 254
        && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validAvatar(value) {
    if (!value) return true;

    try {
        const url = new URL(value);
        return url.protocol === "https:"
            && !url.username
            && !url.password;
    } catch {
        return false;
    }
}

export async function createSession(userId) {
    return new SignJWT({
        sub: String(userId)
    })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(getSecret());
}

export function setSessionCookie(res, token) {
    res.setHeader(
        "Set-Cookie",
        `${COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`
    );
}

export function clearSessionCookie(res) {
    res.setHeader(
        "Set-Cookie",
        `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`
    );
}

export async function requireUser(req, res, sql) {
    const token = req.cookies?.[COOKIE_NAME];

    if (!token) {
        sendJson(res, 401, {
            error: "Необходимо войти в аккаунт"
        });
        return null;
    }

    try {
        const { payload } = await jwtVerify(token, getSecret());

        const users = await sql`
            SELECT
                id,
                nickname,
                email,
                role,
                bio,
                avatar,
                banned,
                created_at
            FROM users
            WHERE id = ${payload.sub}
            LIMIT 1
        `;

        if (!users.length) {
            sendJson(res, 401, {
                error: "Пользователь не найден"
            });
            return null;
        }

        const user = users[0];

        if (user.banned) {
            clearSessionCookie(res);
            sendJson(res, 403, {
                error: "Ваш аккаунт заблокирован"
            });
            return null;
        }

        return user;

    } catch (error) {
        if (res.headersSent) return null;

        sendJson(res, 401, {
            error: "Сессия недействительна или истекла"
        });
        return null;
    }
}

export function isStaff(user) {
    return ["OSINT", "Admin", "Web.Dev"].includes(user?.role);
}
