import {
    clearSessionCookie,
    methodNotAllowed,
    sendJson
} from "../_lib/auth.js";

export default function handler(req, res) {
    if (req.method !== "POST") {
        return methodNotAllowed(res, ["POST"]);
    }

    clearSessionCookie(res);

    return sendJson(res, 200, {
        ok: true
    });
}