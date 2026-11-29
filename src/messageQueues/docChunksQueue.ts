import { RedisClientType, createClient, RedisArgument } from "redis";
import { IMessageQueue } from "./IMessageQueue";
import { TextChunk } from "../types/ITextChunk";



/**
 * The message queue where doc chunks are added for processing before being integrated into the knowledge bank.
 */
export default class DocChunkQueue implements IMessageQueue<TextChunk> {
    public STREAM = "chunks";

    endpoint: RedisClientType = this.chunkQueueEndpoint();
    constructor() {
        this.connect();

        // Ensure graceful shutdown
        process.once("SIGINT", () => this.shutdown());
        process.once("SIGTERM", () => this.shutdown());
    }

    public async connect() {
        if (!this.endpoint.isOpen) {
            await this.endpoint.connect();
        }
    }

    public async disconnect() {
        if (this.endpoint.isOpen) {
            await this.endpoint.quit();
        }
    }

    async add(chunk: TextChunk): Promise<string> {
        let message: Record<string, RedisArgument> = { id: chunk.id, text: chunk.text, chunkNumber: chunk.chunkNumber.toString() };
        if (chunk.page) {
            message.page = chunk.page.toString();
        }
        if (chunk.sheet) {
            message.sheet = chunk.sheet;
        }
        if (chunk.docId) {
            message.docId = chunk.docId;
        }
        if (chunk.hash) {
            message.hash = chunk.hash;
        }
        if (chunk.docType) {
            message.docType = chunk.docType;
        }
        const messageId = await this.endpoint.xAdd(this.STREAM, "*", message);
        return messageId;

    }

    async read(GROUP: string, CONSUMER: string, ENTRIES_RETURNED_LIMIT: number, WAIT_DELAY: number): Promise<{
        name: any;
        messages: any;
    }[] | null> {
        const results = await this.endpoint.xReadGroup(
            GROUP,
            CONSUMER,
            { key: this.STREAM, id: ">" },
            { COUNT: ENTRIES_RETURNED_LIMIT, BLOCK: WAIT_DELAY }
        );
        return results;
    }

    /**
     * In a real production system the chunk message queue would be on another host /port.
     * For simplicity we are reusing the existing redis client here.
     */
    chunkQueueEndpoint(): RedisClientType {
        const client: RedisClientType = createClient({
            socket: {
                host: 'localhost',
                port: 6379
            }
        });
        client.on('error', (err) => console.error('Redis Client Error', err));
        return client;
    }


    async shutdown() {
        await this.disconnect();
        console.log("doc chunk queue connection shut down gracefully.")
        process.exit(0);
    }
}

