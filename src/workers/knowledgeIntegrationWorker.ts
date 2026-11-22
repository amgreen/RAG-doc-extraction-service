import DocChunkQueue from "../messageQueues/docChunksQueue";
import { TextChunk } from "../utils/fileExtraction";
import { IMessageQueue } from "../messageQueues/IMessageQueue";
import { Schema } from "../types/ISchema";
import { getAllSchemaProperties, getDocChunksProcessed, getDocChunksTotal, getDocStatus, getSchemaFromId, incrementDocChunksProcessed, insertNewChunk, insertToKnowledgeBank, schemaIdFromDocType, updateDocStatus } from "../utils/postgresCommon";
import { DocumentStatus } from "../types/DocumentStatus";
import { QueryResult } from "pg";

// Call via:
// node src/workers/knowledgeIntegrationWorker.ts worker-n
// npx tsx src/workers/knowledgeIntegrationWorker.ts worker-n
// Horizontally scalable
const STREAM = "chunks";
const GROUP = "knowledge-integration-workers";
const CONSUMER = process.argv[2]; // 'worker-n'

const ENTRIES_RETURNED_LIMIT = 10;
const WAIT_DELAY = 1000; //ms

const docChunksMessageQueue: IMessageQueue<TextChunk> = new DocChunkQueue();

async function main(): Promise<void> {

  await onStart();


  // Continuously process jobs
  while (true) {
    const results = await docChunksMessageQueue.endpoint.xReadGroup(
      GROUP,
      CONSUMER,
      { key: STREAM, id: ">" },
      { COUNT: ENTRIES_RETURNED_LIMIT, BLOCK: WAIT_DELAY }
    );

    if (!results) {
      continue;
    }

    for (const stream of results) {
      for (const message of stream.messages) {
        try {
          console.log("Processing:", message.message.text.substring(0, 50));
          await processJob(message.message);
          console.log("Processed:", message.message.text.substring(0, 50));

          // Acknowledge ONLY after successful processing
          await docChunksMessageQueue.endpoint.xAck(STREAM, GROUP, message.id);
        } catch (err) {
          console.error("Job failed:", err);
        }
      }
    }
  }
}

/**
 * Checks if group previously created, if not this function creates it.
 */
async function onStart() {

  await docChunksMessageQueue.endpoint.connect();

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

async function processJob(data: Record<string, string>) {
  // console.log(data);
  // for vectorDB:
  //  create structured output from text chunk (based on doc type)
  // These could each be their own worker phase if scale was an issue.
  try {
    const uploadChunkResult = await uploadChunk(data); // to chunks db table.
    const schema = await getSchemaFromType(data.docType);
    if (schema === undefined) {
      return; //throw?
    }
    const structOut = await createStructuredOutput(schema, data);
    const result = await uploadToKnowledgeBank(data.chunkId, structOut);
  } catch (err) {

  }

}

async function uploadChunk(chunkData: Record<string, string>): Promise<QueryResult | undefined> {
  return await insertNewChunk(chunkData);
}

async function getSchemaFromType(docType: string): Promise<Schema | undefined> {
  // fetch from schema service
  // if not there fallback to default
  const schemaId = await schemaIdFromDocType(docType);
  if (schemaId === undefined) {
    return undefined;
  }
  const schema = await getSchemaFromId(schemaId);
  const props = await getAllSchemaProperties(schemaId);
  console.log(props);
  return { docType: docType, description: schema.description, fields: props }
}

async function createStructuredOutput(schema: Schema, chunkData: Record<string, string>): Promise<Record<string, string>> {
  // TODO: Call LLM
  const structuredOutput: Record<string, string> = {}
  // If no schema properties defined (such as for default):
  if (Object.keys(schema.fields).length === 0) {
    // use only the description to create an output.
    structuredOutput[schema.docType] = "await ask";
  } else {
    for (let field of schema.fields.keys) {
      // structuredOutput[field] = await ask(chunkData, field, schema.fields[field]);
    }
  }

  return structuredOutput;
}

async function uploadToKnowledgeBank(chunkId: string, structuredOutput: Record<string, string>): Promise<string> {
  // TODO: upload
  const result = await insertToKnowledgeBank(chunkId, structuredOutput);

  // pinecone attached to events from knowledge bank db. ? create embeddings from struct output
  // add to vector db
  incrementDocChunksProcessed(structuredOutput.docId);

  // Mark the document as Processed if this is the last chunk.
  // DocumentStatus.Chunked indicates the document was fully chunked.
  const currentDocStatus = Number(await getDocStatus(structuredOutput.docId)) as DocumentStatus;
  if (currentDocStatus === DocumentStatus.Chunked && (await getDocChunksProcessed(structuredOutput.docId) === await getDocChunksTotal(structuredOutput.docId))) {
    await updateDocStatus(structuredOutput.docId, DocumentStatus.Processed);
  }
  return "result";
}

/**
 * Adds listeners for any shutdowns to ensure graceful shutdowns of workers.
 */
function handleShutdowns() {
  process.on("SIGTERM", async () => {
    await docChunksMessageQueue.endpoint.quit();
    console.log("knowledge integration workers shut down gracefully.")
    process.exit(0);
  });

  process.on("SIGINT", async () => {
    await docChunksMessageQueue.endpoint.quit();
    console.log("knowledge integration workers shut down gracefully.")
    process.exit(0);
  });
}

handleShutdowns();
main();



