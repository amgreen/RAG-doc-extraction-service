import { randomUUID } from "crypto";

export enum JobStatus {
    None,
    InProgress,
    Done,
    Failed
}

/**
 * Tracks the status of various tasks. Users can check on them while active.
 */
export default class Job {
    status: JobStatus;
    id: string;
    result: object | undefined;
    constructor() {
        this.status = JobStatus.None;
        this.id = randomUUID();
    }


}