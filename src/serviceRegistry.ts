
import { RedisClientType } from '@redis/client';
import { createClient } from 'redis';

// Service Registry maps from: service name -to-> ip/port.

function registryEndpoint() : RedisClientType {
        const client : RedisClientType = createClient({
        socket: {
            host: 'localhost',
            port: 6379
        }
        });
        client.on('error', (err) => console.error('Redis Client Error', err));
        return client;
    }
        
export async function registerService(serviceName: string, port: number, ip: string = "127.0.0.1") : Promise<undefined> {
    const registry = registryEndpoint();
    await registry.connect();
    await registry.set(serviceName, `${ip}:${port}`);
    await registry.quit();
    console.log(`${serviceName} registered`);
}

export async function discoverService(serviceName: string) : Promise<string |undefined> {
    const registry = registryEndpoint();
    await registry.connect();
    const service = await registry.get(serviceName)
    await registry.quit();
    if (service == null){
        console.log(`${serviceName} not found`);
        return;
    }else{
        return service;
    }
}




