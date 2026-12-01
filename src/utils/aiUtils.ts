import { randomInt } from "node:crypto";
import "dotenv/config";
import OpenAI from "openai";
import { TextChunk } from "../types/ITextChunk";
import { Schema } from "../types/ISchema";
import { DocumentSearchMatch } from "@pinecone-database/pinecone";
import { MOCK_AI_CALLS } from "./Constants";

const DEFAULT_DOCTYPE = "default";
const client = new OpenAI(
    { apiKey: process.env.OPENAI_API_KEY }
);

// For Testing:
const USE_MOCK = !MOCK_AI_CALLS;


/**
 * Given a specific chunk, this method fills in a user-defined output shcema based on the chunk's document type.
 */
export async function generateOutput(chunkData: Record<string, string>, field: string, fieldDescription: string): Promise<string> {
    if (USE_MOCK) {
        return "mock summary";
    }

    const input_data = `
    doc-id: ${chunkData.docId}, document type: ${chunkData.docType}\n
    page number: ${chunkData.page}, chunk number: ${chunkData.chunkNumber}\n
    text: \n
    \"
    ${chunkData.text}
    \"`;

    console.log(">>>>>>>>>>>>> generateOutput (OpenAI): \n", input_data.substring(0, 25), "...", field, fieldDescription.substring(0, 25));

    const response = await client.responses.create({
        model: "gpt-6-luna",
        instructions: `You are responsible for extracting/summarizing relevant and important information from user documents and outputting it in a structured way.
        Your answers are integrated into a knowledge bank of other portions of the users' documents.
        Given the following document passage, generate an output for the field [${field}] using the following as a description: ${fieldDescription}
        If you can't determine an answer, ouput 'null' instead.`,
        input: input_data,
    });

    console.log("response: ", response.output_text.substring(0, 50), "...");
    return response.output_text;
}

/**
 * Call a Decision model (OpenAI Decisions or Jev) to decide which of the user-defined document types this chunk/document is.
 */
export async function decide(chunk: TextChunk, schemas: Partial<Schema>[]): Promise<string> {
    if (USE_MOCK) {
        return schemas[randomInt(schemas.length)].docType ?? DEFAULT_DOCTYPE;
    }
    if (schemas.length === 1) {
        return schemas[0].docType ?? DEFAULT_DOCTYPE;
    }

    // Gather user-defined document types / schemas
    let docTypeChoices = [];
    for (const schema of schemas) {
        docTypeChoices.push({ value: schema.docType ?? "?", description: schema.description ?? "?" });
    }
    docTypeChoices.push({ value: "other", description: "Document type is outside these categories." });

    console.log(">>>>>>>>>>>>> decide (OpenAI): \n", chunk.text.substring(0, 25).trim(), docTypeChoices.map(x => x.value));
    const decision = await client.decisions.create({
        model: "gpt-6-luna",
        input: `${chunk.text}`,
        questions: [
            {
                type: "choice",
                name: "document type",
                instructions: "What type of document is this?",
                choices: docTypeChoices,
            },
        ],
    });

    const answer = decision.answers[0];
    if (answer.type === "refusal") {
        console.log(`Refused: ${answer.name}`);
    } else if (answer.type === "choice") {
        console.log(`document type decided as: ${answer.choice} (confidence: ${answer.confidence})`);
        return answer.choice === "other" ? DEFAULT_DOCTYPE : answer.choice.toString();
    }
    return "?";
}

/**
 * Used by the query service to integrate document chunks into answers.
 * @param relevantInfo info/chunks retrieved from the vector db based on the query.
 */
export async function ask(query: string, relevantInfo: DocumentSearchMatch[]): Promise<string> {
    if (USE_MOCK) {
        return "mock query answer";
    }

    const input_data: string = relevantInfo.map(x => JSON.stringify(x)).join("\n\n");;

    const response = await client.responses.create({
        model: "gpt-6-luna",
        instructions: `formulate a response to the user's query (${query}), based on the retrieved document passages / excerpts. If a passage is not relevant then don't include it.`,
        input: input_data,

    });

    console.log("response: ", response.output_text);
    return response.output_text;

}
