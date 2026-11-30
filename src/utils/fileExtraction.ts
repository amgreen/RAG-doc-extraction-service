import { createReadStream, openSync, readSync, closeSync, fstatSync } from "node:fs";
import { extname } from "node:path";
import { randomUUID } from "node:crypto";
import { StringDecoder } from "node:string_decoder";

import * as unzipper from "unzipper";
import { SaxesParser } from "saxes";
import {
    getDocument,
    PDFDataRangeTransport
} from "pdfjs-dist/legacy/build/pdf.mjs";

import { TextChunk } from "../types/ITextChunk";
import { hash } from "./common";

const TARGET_CHUNK_SIZE = 8 * 1024; // 8 KB
const PDF_RANGE_SIZE = 64 * 1024;   // 64 KB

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

    switch (ext) {
        case ".txt":
        case ".md":
            yield* chunkText(streamFileTXT(filePath));
            return;

        case ".pdf":
            yield* chunkText(streamFilePDF(filePath));
            return;

        case ".docx":
            yield* chunkText(streamFileDOCX(filePath));
            return;

        default:
            console.log("file type not yet supported.");
            return null;
    }
}

/**
 * Convert streamed text into consistently sized TextChunks.
 * Chunk sizes are measured in UTF-8 bytes.
 */
async function* chunkText(
    source: AsyncIterable<string>
): AsyncGenerator<TextChunk> {

    let buffer = "";
    let bufferSize = 0;
    let count = 1;

    for await (const text of source) {
        for (const char of text) {
            const charSize = Buffer.byteLength(char, "utf8");

            if (bufferSize + charSize > TARGET_CHUNK_SIZE) {
                yield {
                    id: randomUUID(),
                    text: buffer,
                    chunkNumber: count++,
                    hash: hash(buffer)
                };

                buffer = "";
                bufferSize = 0;
            }

            buffer += char;
            bufferSize += charSize;
        }
    }

    if (buffer.length > 0) {
        yield {
            id: randomUUID(),
            text: buffer,
            chunkNumber: count,
            hash: hash(buffer)
        };
    }
}

/**
 * Stream plain text or Markdown.
 */
async function* streamFileTXT(
    filePath: string
): AsyncGenerator<string> {

    const stream = createReadStream(filePath, {
        encoding: "utf8",
        highWaterMark: TARGET_CHUNK_SIZE
    });

    for await (const chunk of stream) {
        yield chunk;
    }
}

/**
 * Custom PDF.js transport allowing random-access
 * byte-range reads directly from a local file.
 */
class LocalPDFRangeTransport extends PDFDataRangeTransport {

    constructor(
        private readonly fd: number,
        fileSize: number
    ) {
        super(fileSize, new Uint8Array(0), true);
    }

    override requestDataRange(begin: number, end: number): void {

        const length = end - begin;
        const buffer = new Uint8Array(length);

        let totalRead = 0;

        while (totalRead < length) {
            const bytesRead = readSync(
                this.fd,
                buffer,
                totalRead,
                length - totalRead,
                begin + totalRead
            );

            if (bytesRead === 0) {
                throw new Error("Unexpected end of PDF file");
            }

            totalRead += bytesRead;
        }

        this.onDataRange(begin, buffer);
    }
}

/**
 * Stream PDF text using range-based file reading
 * and incremental page text extraction.
 */
async function* streamFilePDF(
    filePath: string
): AsyncGenerator<string> {

    const fd = openSync(filePath, "r");

    try {
        const { size } = fstatSync(fd);

        const transport = new LocalPDFRangeTransport(fd, size);

        const loadingTask = getDocument({
            range: transport,
            rangeChunkSize: PDF_RANGE_SIZE,
            disableAutoFetch: true,
            disableStream: true,
            disableRange: false
        });

        try {
            const pdf = await loadingTask.promise;

            for (let i = 1; i <= pdf.numPages; i++) {

                const page = await pdf.getPage(i);
                const reader = page.streamTextContent().getReader();

                try {
                    while (true) {
                        const { done, value } = await reader.read();

                        if (done) break;

                        let text = "";

                        for (const item of value.items) {
                            if ("str" in item) {
                                text += item.str;
                                text += item.hasEOL ? "\n" : " ";
                            }
                        }

                        if (text.length > 0) {
                            yield text;
                        }
                    }

                    yield "\n\n";

                } finally {
                    try {
                        await reader.cancel();
                    } finally {
                        reader.releaseLock();
                        page.cleanup();
                    }
                }
            }

        } finally {
            await loadingTask.destroy();
        }

    } finally {
        closeSync(fd);
    }
}

/**
 * Stream DOCX text by decompressing and parsing
 * the main document XML incrementally.
 */
async function* streamFileDOCX(
    filePath: string
): AsyncGenerator<string> {

    const source = createReadStream(filePath);
    const archive = unzipper.Parse({ forceStream: true });

    source.on("error", error => archive.destroy(error));
    source.pipe(archive);

    try {
        for await (const entry of archive) {

            if (entry.path !== "word/document.xml") {
                entry.autodrain();
                continue;
            }

            const parser = new SaxesParser({ xmlns: true });
            const decoder = new StringDecoder("utf8");

            const WORD_NS =
                "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

            let text = "";
            let insideText = false;

            parser.on("opentag", tag => {
                if (tag.uri !== WORD_NS) return;

                switch (tag.local) {
                    case "t":
                        insideText = true;
                        break;

                    case "tab":
                        text += "\t";
                        break;

                    case "br":
                    case "cr":
                        text += "\n";
                        break;
                }
            });

            parser.on("text", value => {
                if (insideText) {
                    text += value;
                }
            });

            parser.on("closetag", tag => {
                if (tag.uri !== WORD_NS) return;

                switch (tag.local) {
                    case "t":
                        insideText = false;
                        break;

                    case "p":
                        text += "\n";
                        break;
                }
            });

            for await (const chunk of entry) {
                parser.write(decoder.write(chunk));

                if (text.length > 0) {
                    const output = text;
                    text = "";
                    yield output;
                }
            }

            parser.write(decoder.end());
            parser.close();

            if (text.length > 0) {
                yield text;
            }

            return;
        }

        throw new Error("Invalid DOCX: document.xml not found");

    } finally {
        source.destroy();
        archive.destroy();
    }
}