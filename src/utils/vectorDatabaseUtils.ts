import "dotenv/config";
import { DeleteDocumentsResponse, DocumentSearchMatch, Index, IndexModel, Pinecone, RecordMetadata } from "@pinecone-database/pinecone";
import { TextChunk } from "../types/ITextChunk";
import { getDocFilename } from "./postgresCommon";
import { VECTOR_DB_INDEX_NAME } from "./Constants";

const apiKey = process.env.PINECONE_API_KEY;
if (!apiKey) {
    throw new Error("Missing PINECONE_API_KEY");
}
let pinecone: Pinecone = new Pinecone({
    apiKey: apiKey
});

let _indexModel: IndexModel;

/**
 * Get the Pinecone index model. Lazy evaluation and Singleton style so it only needs to find the index once. (less network requests)
 */
async function getIndexModel(): Promise<IndexModel> {
    if (_indexModel === undefined) {
        _indexModel = await pinecone.indexes.describe(VECTOR_DB_INDEX_NAME);
    }
    return _indexModel;
}

/**
 * Formats all the text and info into the shape that we create an embedding from.
 */
function searchableTextFormatter(docName: string, docType: string, structuredOutput: Record<string, string>) {
    let outputString = `Document name: ${docName}, Document Type: ${docType} \n`;
    for (const field of Object.keys(structuredOutput)) {
        outputString += `${field}: ${structuredOutput[field]}\n\n`;
    }
    return outputString;
}

/**
 * Add a text chunk and it's generated structured output fields into a vector embedding for upsert.
 * @param chunk 
 * @param structuredOutput 
 */
export async function addToVectorDB(chunk: Record<string, string>, structuredOutput: Record<string, string>) {
    // Upsert. Pinecone generates the embeddings
    console.log("addToVectorDB, indexModel:" + _indexModel);
    const index = pinecone.index({ host: (await getIndexModel()).host });

    const docName = await getDocFilename(chunk.docId);
    await index.documents.upsert({
        documents: [
            {
                _id: chunk.id,
                docName: docName,
                pageNumber: chunk.page,
                docType: chunk.docType,
                body: searchableTextFormatter(docName, chunk.docType, structuredOutput)
            },
        ],
    });
}

/**
 * Search the vector DB for relevant info / passages based on a query (semantic).
 */
export async function searchVectorDB(query: string): Promise<DocumentSearchMatch[]> {
    // Search by meaning with query text
    const index = pinecone.index({ host: (await getIndexModel()).host });
    const results = await index.documents.search({
        scoreBy: [{ type: 'embed', field: 'body', query: query }],
        topK: 5,
        includeFields: ['body', 'docName', 'docType'],
    });
    console.log(results.matches);

    return results.matches;
}

/**
 * Delete stored embeddings based on the docId.
 */
export async function deleteEmbeddings(chunkIds: string[]): Promise<undefined | DeleteDocumentsResponse> {
    if (chunkIds.length === 0) {
        return undefined;
    }
    const index = pinecone.index({ host: (await getIndexModel()).host });
    const results = await index.documents.delete({
        ids: chunkIds
    });

    console.log(`embeddings deleted.`);
    return results;
}