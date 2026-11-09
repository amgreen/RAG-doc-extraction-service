import { RedisClientType } from "redis";

export interface IMessageQueue<T>{
    endpoint: RedisClientType
    add(item:T): Promise<string>;
    read(): Promise<string>
}