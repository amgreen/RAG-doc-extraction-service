import { RedisClientType, createClient, RedisArgument } from "redis";
import { TextChunk } from "../utils/fileExtraction";
import { IMessageQueue } from "./IMessageQueue";



export default class DocChunkQueue implements IMessageQueue<TextChunk> {
    endpoint: RedisClientType = this.chunkQueueEndpoint();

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
        await this.endpoint.connect();
        const messageId = await this.endpoint.xAdd("chunks", "*", message);
        await this.endpoint.quit();
        return messageId;
    }

    async read(): Promise<string> {
        throw new Error("Method not implemented.");
        // group read?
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

}