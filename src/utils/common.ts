import { createHash } from "crypto";
import type { Request, Response, NextFunction } from "express";

export function ensureOneItem(obj: unknown) {
    return Array.isArray(obj) ? obj[0] : obj;
}

export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction) {
    console.error(err);

    if (res.headersSent) {
        return next(err);
    }

    res.status(500).json({ error: err.message });
};

export async function hashStream(stream: NodeJS.ReadableStream) {
    console.log("in hash stream");
    const hash = createHash("sha256");

    for await (const chunk of stream) {
        hash.update(chunk);
    }

    return hash.digest("hex");
}

export function hash(s: string) {
    return createHash("sha256").update(s).digest("hex")
}