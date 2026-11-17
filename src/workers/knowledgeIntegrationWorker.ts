import DocChunkQueue from "../messageQueues/docChunksQueue";
import { TextChunk } from "../utils/fileExtraction";
import { IMessageQueue } from "../messageQueues/IMessageQueue";
import { Schema } from "../types/ISchema";

// Call via:
// node src/workers/knowledgeIntegrationWorker.ts worker-n
// npx tsx src/workers/knowledgeIntegrationWorker.ts worker-n
// Horizontally scalable
const STREAM = "chunks";
const GROUP = "knowledge-integration-workers";
const CONSUMER = process.argv[2]; // 'worker-n'

const ENTRIES_RETURNED_LIMIT = 10;
const WAIT_DELAY = 1000; //ms

const docChunksMessageQueue : IMessageQueue<TextChunk> = new DocChunkQueue();

async function main() : Promise<void>{

  await onStart();

  
  // Continuously process jobs
  while (true){
    const results = await docChunksMessageQueue.endpoint.xReadGroup(
      GROUP,
      CONSUMER,
      { key: STREAM, id: ">" },
      { COUNT: ENTRIES_RETURNED_LIMIT, BLOCK: WAIT_DELAY }
    );

    if (!results){
      continue;
    } 

    for (const stream of results) {
      for (const message of stream.messages) {
        try {
          console.log("Processing:", message.message.text.substring(0,50));
          await processJob(message.message);
          console.log("Processed:", message.message.text.substring(0,50));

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
  //  classify chunk, doc type label
  //  create structured output from text chunk (based on doc type)
  //  create embeddings from struct output (actually already handled by pinecone)
  // add to vector db
  // These could each be their own worker phase if scale was an issue.
  const docType : string = await determineDocType(data);
  const schema = await getSchemaFromType(docType);
  const structOut = await createStructuredOutput(schema, data);
  const result = await uploadToKnowledgeBank(structOut);
}

async function determineDocType(data: Record<string, string>): Promise<string> {
  return "default"; // jev
}

async function getSchemaFromType(docType: string): Promise<Schema> {
  // fetch from schema service
  return {docType:"", description:"", fields:{}};
}

async function createStructuredOutput(schema: Schema, data: Record<string, string>): Promise<Record<string, string>> {
  return {keyThing: "pairThing"};
}

async function uploadToKnowledgeBank(structuredOutput: Record<string, string>): Promise<string> {
  return "result";
}

/**
 * Adds listeners for any shutdowns to ensure graceful shutdowns of workers.
 */
function handleShutdowns(){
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



