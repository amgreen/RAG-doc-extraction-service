
/**
 * Horizontally scalable - call via:
 * node src/workers/knowledgeIntegrationWorker.ts worker-n
 * or
 * npx tsx src/workers/knowledgeIntegrationWorker.ts worker-n
 */

import DocChunkQueue from "../messageQueues/docChunksQueue";
import { Schema } from "../types/ISchema";
import { doesDocExist, getAllSchemaProperties, getDocChunksProcessed, getDocChunksTotal, getDocFilepath, getDocStatus, getSchemaFromId, incrementDocChunksProcessed, insertNewChunk, insertToKnowledgeBank, schemaIdFromDocType, updateDocStatus } from "../utils/postgresCommon";
import { DocumentStatus } from "../types/DocumentStatus";
import { QueryResult } from "pg";
import { generateOutput } from "../utils/aiUtils";
import { addToVectorDB } from "../utils/vectorDatabaseUtils";

const GROUP = "knowledge-integration-workers";
const CONSUMER = process.argv[2]; // 'worker-n'

const ENTRIES_RETURNED_LIMIT = 10;
const WAIT_DELAY = 1000; //ms

const docChunksMessageQueue: DocChunkQueue = new DocChunkQueue();
const STREAM = docChunksMessageQueue.STREAM;


/**
 * Kicks off an indefinite worker loop.
 */
async function main(): Promise<void> {

  await onStart();


  // Continuously process jobs
  while (true) {
    const results = await docChunksMessageQueue.read(GROUP, CONSUMER, ENTRIES_RETURNED_LIMIT, WAIT_DELAY);

    if (!results) {
      continue;
    }

    for (const stream of results) {
      for (const message of stream.messages) {
        try {
          console.log("Processing:", message.message.text.substring(0, 25).trim());
          await processJob(message.message);
          console.log("Processed:", message.message.text.substring(0, 25).trim());

          // Acknowledge ONLY after successful processing
          await docChunksMessageQueue.endpoint.xAck(STREAM, GROUP, message.id);
        } catch (err) {
          console.error("Job failed:", err);
        }
      }
    }
  }
}


//---------------------------------------------------------------------------------------------------------
//-------------------------------- METHODS ----------------------------------------------------------------
//---------------------------------------------------------------------------------------------------------


/**
 * Checks if group previously created, if not this function creates it.
 */
async function onStart() {

  await docChunksMessageQueue.connect();

  // Create group once
  try {
    await docChunksMessageQueue.endpoint.xGroupCreate(STREAM, GROUP, "0", {
      MKSTREAM: true
    });
    console.log("knowledge integration workers running...");
  } catch (err) {
    if (!(err instanceof Error) || !err.message.includes("BUSYGROUP")) {
      console.log(err);
    }
  }
}

/**
 * The main function where the specific worker processing is done.
 */
async function processJob(dataChunk: Record<string, string>) {
  // These could each be their own worker phase if scale was an issue.
  try {
    // Short circuit if document was deleted or ingestion cancelled first
    if (!(await doesDocExist(dataChunk.docId))) {
      console.log("###### document no longer exists or ingestion cancelled.");
    }

    const uploadChunkResult = await uploadChunk(dataChunk); // to chunks db table.
    console.log(dataChunk.text.substring(0, 25).trim() + " chunk uploaded");
    const schema = await getSchemaFromType(dataChunk.docType);
    console.log(dataChunk.text.substring(0, 25).trim() + " schema retrieved: " + dataChunk.docType + ", " + schema?.docType);
    if (schema === undefined) {
      return;
    }
    const structOutput = await createStructuredOutput(schema, dataChunk);
    console.log(dataChunk.text.substring(0, 25).trim() + " structured output fields created: " + Object.keys(structOutput).length);

    const result = await uploadToKnowledgeBank(dataChunk.docId, dataChunk.id, structOutput);
    console.log(dataChunk.text.substring(0, 25).trim() + " uploaded to knowledge bank.");

    // TODO: Future Improvements - Trigger the upsert / embeddings creation in the vector db via an insert event into the knowledge bank.
    await addToVectorDB(dataChunk, structOutput);
    console.log(dataChunk.text.substring(0, 25).trim() + " added to vector db.");

  } catch (err) {
    console.error(err);
  }

}

/**
 * Upload chunk into the 'chunks' db table.
 */
async function uploadChunk(chunkData: Record<string, string>): Promise<QueryResult | undefined> {
  return await insertNewChunk(chunkData);
}

/**
 * Get the full Schema and it's properties from a provided docType.
 */
async function getSchemaFromType(docType: string): Promise<Schema | undefined> {
  // Fetch from schema service,
  // if not there fallback to default.
  const schemaId = await schemaIdFromDocType(docType);
  if (schemaId === undefined) {
    return undefined;
  }
  const schema = await getSchemaFromId(schemaId);
  const props = await getAllSchemaProperties(schemaId);
  console.log("schema props: ", Object.keys(props));
  return { docType: docType, description: schema.description, fields: props }
}

/**
 * Creates the user defined structured output based on the docType and chunk data.
 */
async function createStructuredOutput(schema: Schema, chunkData: Record<string, string>): Promise<Record<string, string>> {
  const structuredOutput: Record<string, string> = {}
  // If no schema properties defined (such as for default):
  if (Object.keys(schema.fields).length === 0) {
    // use only the description to create an output.
    structuredOutput[schema.docType] = await generateOutput(chunkData, schema.docType, schema.description);;
  } else {
    // TODO: Future Improvements - Generate fields in parallel for performance.
    // Likely would use and additional message queue were workers process then collect per chunk.
    for (let field of Object.keys(schema.fields)) {
      structuredOutput[field] = await generateOutput(chunkData, field, schema.fields[field]);
    }
  }

  return structuredOutput;
}

/**
 * Upload the extracted info to the Knowledge Bank.
 * @returns the uploaded row.
 */
async function uploadToKnowledgeBank(docId: string, chunkId: string, structuredOutput: Record<string, string>): Promise<QueryResult | undefined> {
  const result = await insertToKnowledgeBank(chunkId, structuredOutput);
  incrementDocChunksProcessed(docId);

  // Mark the document as Processed if this is the last chunk.
  // DocumentStatus.Chunked indicates the document was fully chunked.
  const currentDocStatus = await getDocStatus(docId);
  if (currentDocStatus === DocumentStatus.Chunked && (await getDocChunksProcessed(docId) === await getDocChunksTotal(docId))) {
    await updateDocStatus(docId, DocumentStatus.Processed);
  }
  return result;
}

/**
 * Adds listeners for any shutdowns to ensure graceful shutdowns of workers.
 */
function handleShutdowns() {
  process.on("SIGTERM", async () => {
    await docChunksMessageQueue.disconnect();
    console.log("knowledge integration workers shut down gracefully.")
    process.exit(0);
  });

  process.on("SIGINT", async () => {
    await docChunksMessageQueue.disconnect();
    console.log("knowledge integration workers shut down gracefully.")
    process.exit(0);
  });
}

// Invoke
handleShutdowns();
main();



