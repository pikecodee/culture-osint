import { sql } from "../_lib/db.js";

import {
    methodNotAllowed,
    requireUser,
    sendJson
} from "../_lib/auth.js";

export default async function handler(req, res) {
    if (req.method !== "GET") {
        return methodNotAllowed(res, ["GET"]);
    }

    const user = await requireUser(req, res, sql);

    if (!user) {
        return;
    }

    return sendJson(res, 200, {
        user
    });
}