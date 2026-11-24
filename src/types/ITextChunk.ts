export interface TextChunk {
    id: string; // generated uuid
    text: string; // We could use indices here (start/end of chunk in doc), but it would mean we can't modify or format the original doc (or that the ground truth doc saved is our modified one).
    chunkNumber: number; // shows the chunk order within a doc.
    page?: number;
    sheet?: string;
    docId?: string;
    hash?: string; // hash of the text, for determining equality with previously processed chunks.
    docType?: string;
};