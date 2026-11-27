/** 
 * One time setup of the Pinecone index. (per start-up / npm run)
 * This is where details of what gets embedded in the vector db and by which model are set.
*/

import "dotenv/config";
import { Pinecone } from "@pinecone-database/pinecone";
import { VECTOR_DB_INDEX_NAME } from "./Constants";

const apiKey = process.env.PINECONE_API_KEY;
if (!apiKey) {
    throw new Error("Missing PINECONE_API_KEY");
}
let pinecone: Pinecone = new Pinecone({
    apiKey: apiKey
});
// If true, reset the Pinecone state each run. for development.
const FRESH_START = true;

async function init() {
    const indexes = await pinecone.indexes.list();
    let exists = indexes.indexes?.some(x => x.name === VECTOR_DB_INDEX_NAME);

    if (FRESH_START && exists) {
        // If exists, delete.
        await pinecone.indexes.delete(VECTOR_DB_INDEX_NAME);

        // Wait for deletion to complete.
        while (true) {
            const indexes = await pinecone.indexes.list();

            if (!indexes.indexes?.some(x => x.name === VECTOR_DB_INDEX_NAME))
                break;

            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        exists = false;
        console.log("Previous Pinecone index deleted.");
    }

    if (!exists) {
        // Create an index whose body field is embedded by a hosted model
        await pinecone.indexes.create({
            name: VECTOR_DB_INDEX_NAME,
            schema: {
                fields: {
                    body: { type: 'string', embed: { model: 'llama-text-embed-v2' } },
                },
            },
            deployment: { deploymentType: 'managed', cloud: 'aws', region: 'us-east-1' },
            waitUntilReady: true,
        });
    }
    console.log("Pinecone initialized");
}

init().catch(err => {
    console.error(err);
    process.exit(1);
});