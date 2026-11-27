import { createReadStream } from "node:fs";
import { extname } from "node:path";
import { TextChunk } from "../types/ITextChunk";
import { hash } from "./common";

const TARGET_CHUNK_SIZE = 8 * 1024; // 8 KB

// TODO: Future Improvements - replace chunking method with FastCDC for more reliable chunking/hashing.

/**
 * Stream chunks of a document via a generator and based on a TARGET_CHUNK_SIZE.
 * 
 * A chunk is defined in types/ITextChunk, with the key fields being populated here: 
 * id, (chunkId)
 * text, 
 * chunkNumber, 
 * hash
 * 
 * DocType is defined one level above in the docService flow.
 * Support for additional document types can also be added here.
 * Currently supports: .txt, .md,
 */
export async function* streamDocChunks(
    filePath: string
): AsyncGenerator<TextChunk> {
    const ext = extname(filePath).toLowerCase();

    console.log(ext);
    switch (ext) {
        case ".txt":
            yield* streamFileTXT(filePath);
            return;
        case ".md":
            yield* streamFileTXT(filePath);
            return;
        case ".docx":
        case ".pdf":
            console.log("file type not yet supported.");
            return null;
    }
}

/**
 * Streaming for .txt files. 
 */
async function* streamFileTXT(filePath: string): AsyncGenerator<TextChunk> {

    console.log('creating streaming file reader');
    const stream = createReadStream(filePath, {
        encoding: "utf8",
        highWaterMark: TARGET_CHUNK_SIZE
    });

    let count = 1;
    for await (const chunk of stream) {
        yield { id: crypto.randomUUID(), text: chunk, chunkNumber: count, hash: hash(chunk) };
        count += 1;
    }
}
