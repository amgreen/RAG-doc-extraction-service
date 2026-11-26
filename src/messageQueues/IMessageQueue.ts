import { RedisClientType } from "redis";

export interface IMessageQueue<T> {
    /**
     * Connection to the message queue.
     */
    endpoint: RedisClientType

    /**
     * Add an item to the message queue.
     * @returns the item added id
     */
    add(item: T): Promise<string>;

    /**
     * @returns messages from the queue.
     */
    read(GROUP: string, CONSUMER: string, ENTRIES_RETURNED_LIMIT: number, WAIT_DELAY: number): Promise<{
        name: any;
        messages: any;
    }[] | null>
}