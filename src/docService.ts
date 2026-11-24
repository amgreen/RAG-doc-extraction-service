import express, { Request, Response } from 'express';
import { registerService } from './serviceRegistry';
import { DOC_SERVICE_NAME } from './utils/Constants';
import { streamDocChunks } from './utils/fileExtraction';
import { generatePresignedUrl } from './mockBlobStorage/mockBlobStorage';
import { IMessageQueue } from './messageQueues/IMessageQueue';
import DocChunkQueue from './messageQueues/docChunksQueue';
import { ensureChunksTable, ensureDocMetadataTable, ensureKnowledgeBankTable, getAllSchemaTypes, getDocChunksProcessed, getDocChunksTotal, getDocFilepath, getSchemaFromId, incrementDocChunksTotal, newDocumentUploaded, startDocUploadedListener, updateDocStatus, updateDocType } from './utils/postgresCommon';
import { DocumentStatus } from './types/DocumentStatus';
import { TextChunk } from './types/ITextChunk';
import { decide } from './utils/aiUtils';
import { errorHandler } from './utils/common';
const app = express();
const port = 3002;

const FILE_UPLOAD_MAX_SIZE = 64 * 1024 * 1024 * 1024; //GB

// Adjacent components to this service:
const docChunksMessageQueue: IMessageQueue<TextChunk> = new DocChunkQueue();
ensureDocMetadataTable();
ensureChunksTable();
ensureKnowledgeBankTable();
startDocUploadedListener(chunkDocument)



app.use(express.json());
app.get('/doc', (req: Request, res: Response) => {
    res.send('document operation recieved');
});

app.post("/doc", (req, res) => getUploadUrl(req.body.fileSize, req.body.fileExt, res)); // UploadDoc
app.get("/doc", (req, res) => getDoc(req, res)); // GetDoc
// UploadDoc( file url ) -> jobId / docId
// gives out signed urls, checks for idempotency

// get a doc (once it's validated)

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

    // TODO: "generate" pre-signed url
    res.status(200).send(generatePresignedUrl());


    // TESTING
    newDocumentUploaded('fakename', "./src/sampleDocuments/mobyDick.txt"); // move out of here
}



// Stream read a validated document, divide it into chunks and add them to a message queue to be processed.
// (The document is also normalized while streaming it.) 
// TODO: this function is triggered by a new validated doc, or whenever this service scans and finds a doc ready to be processed
async function chunkDocument(docId: string): Promise<void> {
    const docUrl = await getDocUrl(docId);
    const docStream = streamDocChunks(docUrl);
    let docType = undefined;
    let fake_limit = 3;

    for await (let chunk of docStream) {
        chunk.docId = docId;
        if (docType == undefined) {
            // We determine doc type by the first chunk. 
            // If a more robust way is needed we can look at the first N chunks 
            // to determine docType before adding them to the queue.
            docType = await determineDocType(chunk);
            await setDocType(docId, docType);
        }
        chunk.docType = docType;

        const itemAddedId = await docChunksMessageQueue.add(chunk);
        incrementDocChunksTotal(docId);
        console.log(itemAddedId + " chunk created:  " + chunk.text.substring(0, 50));

        fake_limit -= 1;
        if (fake_limit == 0) {
            break
        }
    }
    setDocStatusToChunked(docId);
}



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

function isAllowed(fileExtension: string) {
    return true; // TODO: if file extension in accepted file formats enum
}



async function getDoc(req: Request, res: Response): Promise<unknown> {
    throw new Error('Function not implemented.');
}

async function determineDocType(chunk: TextChunk): Promise<string> {
    // pull all schemas and call decisions API to classify
    const decision = await decide(chunk, await getAllSchemaTypes());
    return decision;
}

async function setDocType(docId: string, docType: string) {
    await updateDocType(docId, docType);
}

app.use(errorHandler);
app.listen(port, () => {
    console.log(`Doc Service running at http://localhost:${port}`);
});
registerService(DOC_SERVICE_NAME, port);








