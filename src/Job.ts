import { randomUUID } from "crypto";

export enum JobStatus {
    None,
    Loading,
    Done,
    Failed
}

export default class Job<T> {
    status: JobStatus;
    id: string;
    result: T | undefined;
    constructor(){
        this.status = JobStatus.None;
        this.id = randomUUID();
    }


}