import express, { Request, Response } from 'express';
import { registerService } from './serviceRegistry';
import { DOC_SERVICE_NAME } from './utils/Constants';
import { streamDocChunks, TextChunk } from './utils/fileExtraction';
import { generatePresignedUrl } from './mockBlobStorage/mockBlobStorage';
import {createClient, RedisArgument, RedisClientType} from 'redis';
import { IMessageQueue } from './messageQueues/IMessageQueue';
import DocChunkQueue from './messageQueues/docChunksQueue';
const app = express();
const port = 3002;

const FILE_UPLOAD_MAX_SIZE = 64 * 1024 * 1024 * 1024; //GB

// Adjacent Components to this Service
const docChunksMessageQueue : IMessageQueue<TextChunk> = new DocChunkQueue();

app.use(express.json());
app.get('/doc', (req: Request, res: Response) => {
 res.send('document operation recieved');
});

app.post("/doc", (req, res) => uploadDoc(req.body.fileSize, req.body.fileExt, res)); // UploadDoc
app.get("/doc", (req, res) => getDoc(req, res)); // GetDoc
// UploadDoc( file url ) -> jobId / docId
// gives out signed urls, checks for idempotency

// get a doc (once it's validated)

function getDocUrl(docId: string) {
    return "./src/sampleDocuments/mobyDick.txt";
}

/**
 * 
 * Checks file details and returns a presigned url. expires after (10) min.
 * The Blob Storage response handles returning the docId after upload completes there.
 */
function uploadDoc(fileSize: number, fileExtension: string, res: Response): void {
    chunkDocument('fake for now'); // move out of here

    // Validate doc details
    if(!isAllowed(fileExtension)){
        res.status(400).json({ error: "Unsupported file format." });
        return;
    }
    if(fileSize > FILE_UPLOAD_MAX_SIZE)
    {
        res.status(400).json({ error: "file too large." });
        return;
    }
    
    // TODO: "generate" pre-signed url
    res.status(200).send(generatePresignedUrl());

}



// Stream read a validated document, divide it into chunks and add them to a message queue to be processed.
// (The document is also normalized while streaming it.) 
// TODO: this function is triggered by a new validated doc, or whenever this service scans and finds a doc ready to be processed
async function chunkDocument(docId: string): Promise<void> {
    const docUrl = getDocUrl(docId);
    const docStream = streamDocChunks(docUrl);
    let fake_limit = 3;
    for await (let chunk of docStream){
        chunk.docId = docId;
        const itemAddedId = await docChunksMessageQueue.add(chunk);
        console.log(itemAddedId + " chunk created:  " + chunk.text.substring(0,50));
        
        fake_limit -= 1;
        if(fake_limit == 0){
            break
        }
    }
    setDocStatusToChunked(docId);
}



function setDocStatusToChunked(docId: string) {
    // in some db change the status
    console.log('Doc has been chunked');
}

function isAllowed(fileExtension: string) {
    return true; // TODO: if file extension in accepted file formats enum
}



function getDoc(req: Request, res: Response): unknown {
    throw new Error('Function not implemented.');
}

app.listen(port, () => {
 console.log(`Doc Service running at http://localhost:${port}`);
});
registerService(DOC_SERVICE_NAME, port);






