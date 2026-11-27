export interface KnowledgeEntry {
    docId: string,
    docName: string,
    text: string,
    docType: string,
    chunkId: string,
    chunkHash: string,
    fields: Record<string, string>, /* {field name: llm answer}*/
    schemaVersion?: number
}