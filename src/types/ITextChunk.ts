export interface TextChunk {
    id: string; // generated uuid
    text: string;
    chunkNumber: number; // indicates chunk order within a doc.
    page?: number;
    sheet?: string;
    docId?: string;
    hash?: string; // hash of the text, for determining equality with other processed chunks.
    docType?: string;
};