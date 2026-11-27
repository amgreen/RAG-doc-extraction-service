/**
 * A registry for the various microservices. Allows for a variable amount of services such that 
 * each service doesn't need knowledge of the others, or new services.
 * 
 * The Service Registry maps from: service name -to-> ip/port.
 * This implementation is Redis backed.
 */
import { RedisClientType } from '@redis/client';
import { createClient } from 'redis';

/**
 * Returns the Redis client for interacting with the service registry implementation/dictionary. 
 */
function registryEndpoint(): RedisClientType {
    const client: RedisClientType = createClient({
        socket: {
            host: 'localhost',
            port: 6379
        }
    });
    client.on('error', (err) => console.error('Redis Client Error', err));
    return client;
}

/**
 * Register a new service with the reigstry.
 */
export async function registerService(serviceName: string, port: number, ip: string = "127.0.0.1"): Promise<undefined> {
    const registry = registryEndpoint();
    await registry.connect();
    await registry.set(serviceName, `http://${ip}:${port}`);
    await registry.quit();
    console.log(`${serviceName} registered`);
}

/**
 * Find a registered service by name.
 */
export async function discoverService(serviceName: string): Promise<string | undefined> {
    const registry = registryEndpoint();
    await registry.connect();
    const service = await registry.get(serviceName)
    await registry.quit();
    if (service == null) {
        console.log(`${serviceName} not found`);
        return;
    } else {
        return service;
    }
}




