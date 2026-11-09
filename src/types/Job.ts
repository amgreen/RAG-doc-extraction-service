import { randomUUID } from "crypto";

export enum JobStatus {
    None,
    Loading,
    Done,
    Failed
}

export default class Job {
    status: JobStatus;
    id: string;
    result: object | undefined;
    constructor(){
        this.status = JobStatus.None;
        this.id = randomUUID();
    }


}