export enum DocumentStatus {
    None = 0,
    Uploaded,
    Validated,
    Chunked,
    Processed, // Integrated to knowledge bank
    Error,
    Invalid // Malformed, Threat, etc
}