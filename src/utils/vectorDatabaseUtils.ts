import "dotenv/config";
import { DocumentSearchMatch, Index, IndexModel, Pinecone, RecordMetadata } from "@pinecone-database/pinecone";
import { TextChunk } from "../types/ITextChunk";
import { getDocName } from "./postgresCommon";
import { VECTOR_DB_INDEX_NAME } from "./Constants";

const apiKey = process.env.PINECONE_API_KEY;
if (!apiKey) {
    throw new Error("Missing PINECONE_API_KEY");
}
let pinecone: Pinecone = new Pinecone({
    apiKey: apiKey
});

let _indexModel: IndexModel;

async function getIndexModel(): Promise<IndexModel> {
    if (_indexModel === undefined) {
        _indexModel = await pinecone.indexes.describe(VECTOR_DB_INDEX_NAME);
    }
    return _indexModel;
}

function searchableTextFormatter(docName: string, docType: string, structuredOutput: Record<string, string>) {
    let outputString = `Document name: ${docName}, Document Type: ${docType} \n`;
    for (const field of Object.keys(structuredOutput)) {
        outputString += `${field}: ${structuredOutput[field]}\n\n`;
    }
    return outputString;
}

export async function addToVectorDB(chunk: Record<string, string>, structuredOutput: Record<string, string>) {
    // Upsert. Pinecone generates the embeddings
    console.log("addToVectorDB, indexModel:" + _indexModel);
    const index = pinecone.index({ host: (await getIndexModel()).host });

    const docName = await getDocName(chunk.docId);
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

export async function searchVectorDB(query: string): Promise<DocumentSearchMatch[]> {
    // 4. Search by meaning with query text
    // Newly upserted documents may take time to become searchable.
    const index = pinecone.index({ host: (await getIndexModel()).host });
    const results = await index.documents.search({
        scoreBy: [{ type: 'embed', field: 'body', query: 'healthy eating' }],
        topK: 3,
        includeFields: ['body', 'category'],
    });
    console.log(results.matches);

    return results.matches;
}