export enum DocumentStatus{
    None,
    Uploaded,
    Validated,
    Chunked,
    Processing,
    Processed, // Integrated to knowledge bank
    Error,
    Invalid // Malformed, Threat, etc
}