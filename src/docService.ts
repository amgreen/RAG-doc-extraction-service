import express, { Request, Response } from 'express';
import { registerService } from './serviceRegistry';
import { DOC_SERVICE_NAME } from './utils/Constants';
import { streamDocChunks } from './utils/fileExtraction';
import { generatePresignedUrl } from './mockBlobStorage/mockBlobStorage';
import { IMessageQueue } from './messageQueues/IMessageQueue';
import DocChunkQueue from './messageQueues/docChunksQueue';
import { ensureChunksTable, ensureDocMetadataTable, ensureKnowledgeBankTable, getAllSchemaTypes, getDocChunksProcessed, getDocChunksTotal, getDocFilepath, incrementDocChunksTotal, startDocUploadedListener, updateDocStatus, updateDocType } from './utils/postgresCommon';
import { DocumentStatus } from './types/DocumentStatus';
import { TextChunk } from './types/ITextChunk';
import { decide } from './utils/aiUtils';
import { errorHandler } from './utils/common';
import { isAllowedFileFormat } from './types/AllowedFileFormats';
const app = express();
const port = 3002;

const FILE_UPLOAD_MAX_SIZE = 64 * 1024 * 1024 * 1024; //64 GB

const DEV_TESTING_CHUNK_LIMIT = 3;
const DEV_MODE = false; // If DEV_MODE is true here, use the chunk limit.


// Adjacent components to this service:
const docChunksMessageQueue: IMessageQueue<TextChunk> = new DocChunkQueue();
ensureDocMetadataTable();
ensureChunksTable();
ensureKnowledgeBankTable();
startDocUploadedListener(chunkDocument)


app.use(express.json());

// Requests:
app.post("/doc", (req, res) => getUploadUrl(req.body.fileSize, req.body.fileExt, res)); // Get Upload URL
app.get("/doc", (req, res) => getDoc(req, res)); // Get Doc


app.use(errorHandler);
app.listen(port, () => {
    console.log(`Doc Service running at http://localhost:${port}`);
});
registerService(DOC_SERVICE_NAME, port);


//---------------------------------------------------------------------------------------------------------
//-------------------------------- METHODS ----------------------------------------------------------------
//---------------------------------------------------------------------------------------------------------


/**
 * Gets the URL of a stored document. In production these would be the blob storage / CDN locations.
 */
async function getDocUrl(docId: string): Promise<string> {
    const fileLocation = await getDocFilepath(docId);
    console.log("file location >>> " + fileLocation);
    return String(fileLocation);
}

/**
 * 
 * Checks file details and returns a presigned url. expires after (10) min.
 * The Blob Storage response handles returning the docId after upload completes there.
 */
function getUploadUrl(fileSize: number, fileExtension: string, res: Response): void {
    // Validate doc details
    if (!isAllowed(fileExtension)) {
        res.status(400).json({ error: "Unsupported file format." });
        return;
    }
    if (fileSize > FILE_UPLOAD_MAX_SIZE) {
        res.status(400).json({ error: "file too large." });
        return;
    }

    // "generate" pre-signed url
    res.status(200).send(generatePresignedUrl());
}



/**
 * Stream read a validated document, divide it into chunks and add them to a message queue to be processed.
 * TODO: Future Improvements - (Document normalization should occur while streaming it.) 
 * This function is triggered by a new validated doc that is ready to be processed.
 */
async function chunkDocument(docId: string): Promise<void> {
    const docUrl = await getDocUrl(docId);
    const docStream = streamDocChunks(docUrl);
    let docType = undefined;

    let dev_limit = DEV_TESTING_CHUNK_LIMIT;

    for await (let chunk of docStream) {
        chunk.docId = docId;
        if (docType == undefined) {
            // We determine doc type by the first chunk. 
            // If in production a more robust way is needed we can look at the first N chunks 
            // to determine docType before adding them to the queue.
            docType = await determineDocType(chunk);
            await setDocType(docId, docType);
        }
        chunk.docType = docType;

        const itemAddedId = await docChunksMessageQueue.add(chunk);
        incrementDocChunksTotal(docId);
        console.log(itemAddedId + " chunk created:  " + chunk.text.substring(0, 25).trim());

        // Do not process the whole doc if in dev testing mode.
        if (DEV_MODE) {
            dev_limit -= 1;
            if (dev_limit == 0) {
                break
            }
        }
    }
    setDocStatusToChunked(docId);
}


/**
 * Update the status (in Postgres) to indicate the document has been fully checked.
 */
async function setDocStatusToChunked(docId: string) {
    await updateDocStatus(docId, DocumentStatus.Chunked);
    console.log('Doc has been chunked');
    // As an extra final check, see if all chunks have already been processed 
    // (in scenarios where workers are processing super fast, or postgres db writes are super slow) 
    // This is also checked by workers processing chunks.
    if (await getDocChunksProcessed(docId) === await getDocChunksTotal(docId)) {
        await updateDocStatus(docId, DocumentStatus.Processed);
    }
}

function isAllowed(fileExtension: string): Boolean {
    return isAllowedFileFormat(fileExtension);
}

async function getDoc(req: Request, res: Response): Promise<unknown> {
    throw new Error('Function not implemented.');
}

async function determineDocType(chunk: TextChunk): Promise<string> {
    // Pull all schemas and call decisions API to classify.
    const decision = await decide(chunk, await getAllSchemaTypes());
    return decision;
}

/**
 * Set docType in the Postgres DB for the indicated document.
 */
async function setDocType(docId: string, docType: string) {
    await updateDocType(docId, docType);
}










