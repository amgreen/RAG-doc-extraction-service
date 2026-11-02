
import { RedisClientType } from '@redis/client';
import { createClient } from 'redis';


export default class ServiceRegistry {
    private static _instance: ServiceRegistry;
    private registry: RedisClientType;
    private constructor(){
        // service name -> ip
        console.log('serviceRegistryInit');
        this.registry = createClient({
        socket: {
            host: 'localhost',
            port: 6379
        }
        });
        this.registry.on('error', (err) => console.error('Redis Client Error', err));
    }

    static getInstance() {
        if (this._instance) {
            return this._instance;
        }

        this._instance = new ServiceRegistry();
        return this._instance;
    }

    public async registerService(serviceName: string, port: number, ip: string = "127.0.0.1") : Promise<undefined> {
        console.log(`${serviceName} registered`);
        await this.registry.connect();
        await this.registry.set(serviceName, `${ip}:${port}`);
        await this.registry.quit();
    }

    public async discoverService(serviceName: string) : Promise<string |undefined> {
            await this.registry.connect();
            const service = await this.registry.get(serviceName)
            await this.registry.quit();
        if (service == null){
            console.log(`${serviceName} not found`);
            return;
        }else{
            return service;
        }
    }
}



