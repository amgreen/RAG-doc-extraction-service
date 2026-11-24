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