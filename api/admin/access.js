
import { SignJWT } from "jose";
import { timingSafeEqual } from "node:crypto";

import { sql } from "../_lib/db.js";

import {
    getBody,
    methodNotAllowed,
    requireUser,
    sendJson
} from "../_lib/auth.js";

const encoder = new TextEncoder();

function getSecret() {
    const secret = process.env.SESSION_SECRET;

    if (!secret || secret.length < 32) {
        throw new Error("SESSION_SECRET is not configured");
    }

    return encoder.encode(secret);
}

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return methodNotAllowed(res, ["POST"]);
    }

    const admin = await requireUser(req, res, sql);

    if (!admin) return;

    if (admin.role !== "Admin") {
        return sendJson(res, 403, {
            error: "Доступ разрешён только администраторам"
        });
    }

    const password = getBody(req).password;
    const expected = process.env.ADMIN_PANEL_PASSWORD;

    if (!expected || typeof password !== "string") {
        return sendJson(res, 401, {
            error: "Неверный пароль AUI"
        });
    }

    const passwordBuffer = Buffer.from(password, "utf8");
    const expectedBuffer = Buffer.from(expected, "utf8");

    if (
        passwordBuffer.length !== expectedBuffer.length ||
        !timingSafeEqual(passwordBuffer, expectedBuffer)
    ) {
        return sendJson(res, 401, {
            error: "Неверный пароль AUI"
        });
    }

    try {
        const token = await new SignJWT({
            sub: String(admin.id),
            purpose: "aui"
        })
            .setProtectedHeader({ alg: "HS256" })
            .setIssuedAt()
            .setExpirationTime("15m")
            .sign(getSecret());

        res.setHeader(
            "Set-Cookie",
            `culture_admin_access=${token}; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=900`
        );

        return sendJson(res, 200, {
            ok: true,
            message: "Доступ к AUI разрешён",
            expiresIn: 900
        });

    } catch (error) {
        console.error("AUI access error:", error);

        return sendJson(res, 500, {
            error: "Не удалось открыть AUI"
        });
    }
}
