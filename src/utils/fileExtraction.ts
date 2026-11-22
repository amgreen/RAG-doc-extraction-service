import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { extname } from "node:path";
import { createInterface } from "node:readline";

export type TextChunk = {
    id: string; // generated uuid
    text: string; // We could use indices here (start/end of chunk in doc), but it would mean we can't modify or format the original doc (or that the ground truth doc saved is our modified one).
    chunkNumber: number; // shows the chunk order within a doc.
    page?: number;
    sheet?: string;
    docId?: string;
    hash?: string; // hash of the text, for determining equality with previously processed chunks.
    docType?: string;
};

const TARGET_CHUNK_SIZE = 64 * 1024; // 64 KB

function hash(s: string) {
    return createHash("sha256").update(s).digest("hex")
}

// TODO: future work - replace chunking method with FastCDC for more reliable chunking/hashing.

export async function* streamDocChunks(
    filePath: string
): AsyncGenerator<TextChunk> {
    const ext = extname(filePath).toLowerCase();

    // stub other file formats (other funcs?)
    // determine chunk size and fill it up then yield.
    // just .txt for now

    console.log(ext);
    switch (ext) {
        case ".txt":
            yield* streamFileTXT(filePath);
            return;
        case ".md":
        case ".docx":
        case ".pdf":
            console.log("file type not yet supported.");
            return null;
    }
}


async function* streamFileTXT(filePath: string): AsyncGenerator<TextChunk> {

    console.log('creating streaming file reader');
    const stream = createReadStream(filePath, {
        encoding: "utf8",
        highWaterMark: TARGET_CHUNK_SIZE
    });

    // const lines = createInterface({
    //     input: stream,
    //     crlfDelay: Infinity,
    // });
    let count = 1;
    for await (const chunk of stream) {
        yield { id: crypto.randomUUID(), text: chunk, chunkNumber: count, hash: hash(chunk) };
        count += 1;
    }
}