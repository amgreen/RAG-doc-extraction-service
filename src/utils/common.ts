/**
 * Common reusable functions.
 */
import { createHash } from "crypto";
import type { Request, Response, NextFunction } from "express";

/**
 * Helper function for URL params.
 */
export function ensureOneItem(obj: unknown) {
    return Array.isArray(obj) ? obj[0] : obj;
}

/**
 * General error handler for all microservices.
 */
export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction) {
    console.error(err);

    if (res.headersSent) {
        return next(err);
    }

    res.status(500).json({ error: err.message });
};

/**
 * Hashing helper for entire documents (large input).
 */
export async function hashStream(stream: NodeJS.ReadableStream) {
    console.log("in hash stream");
    const hash = createHash("sha256");

    for await (const chunk of stream) {
        hash.update(chunk);
    }

    return hash.digest("hex");
}

/**
 * Lightweight hashing function.
 */
export function hash(s: string) {
    return createHash("sha256").update(s).digest("hex")
}