// Testing Strategy

// ---------------------------------------------------------------------------
// ---------------------------- E2E Tests ------------------------------------
// ---------------------------------------------------------------------------

// Full E2E Single Test:
//      1. create a schema with a property
//      2. uploading a document,
//      3. automatically classifying it,
//      4. extracting its properties,
//      5. indexing its original excerpts,
//      6. querying information both inside and outside its schema definition,
//      7. deleting the document,
//      8. and verifying that its information is no longer retrievable

// Basic Tests:
//      Upload docs of each supported format.

// Services Tests:
//      Test each service does their expected behavior.
//      Test the e2e system still works or gracefully improvises when each service is down.
//      Test when multiple services fail simultaneously.


// API Tests:
//      Schema - new schema, update schema, get schema, delete schema.
//      Schema Properties - new property, update property, get property, delete property.
//      Documents - get presigned url, upload doc, get doc, delete doc (check all DBs are cleared).
//      Query - post a query.

// Resilience Tests:
//      Repeated operations / idempotency.
//      Duplicate doc / schema uploads. system should recognize it as dupe and not process it.
//      Perform various sequences of operations and ensure the resulting state is the state expected.
//      Third party APIs down (OpenAI), (Pinecone). Postgres/Redis disconnect and re-establish.
//      Overlapping / spamming operation tests - i.e. uploading while a doc is currently chunking, etc.
//      Delete document during active ingestion.
//      Update schema while document is processing.

// Malicious Tests:
//      Malicious, malformed, and improper input.
//      Prompt injection attacks.
//      ZIP / Decompression bomb file attack.
//      File with misleading extension (magic bytes validation).
//      Document requesting disclosure of API keys, don't give it to them!

// Outside-of-UI Tests (Things that can still be sent as requests to the service, even though the UI doesn't allow it)
// (None of these should crash the application):
//      Operations on nonexistent schemas and properties.
//      Operations on the default schema.
//      Submit an empty named schema.
//      Submit schema with name "default".
//      Send an empty query.
//      Invalid docId.

// Scale Tests:
//      Upload a massive document.
//      Upload a massive schema / massive schema property.
//      Upload a schema with a massive number of properties.
//      Upload many documents in a row.
//      Upload many mchemas in a row.
//      Spin up multiple / numerous workers.

// Query Tests:
//      Query information not explicitly defined in schema.
//      Query information absent from knowledge bank.
//      Whole-document reasoning. Query about the content concerning an entire document (chunks coherence).
//      Ensure the system can reason properly about the chronological sequence across chunks / or using a property that reasons over the whole doc.

// Correctness Tests:
//      Attempt an upload of a unsupported file format, expect a rejection response.
//      Upload a file in another language (output should still be in English).
//      Upload different files with identical filenames, both should upload. same chunks should use the same chunkId.

// Spec Tests:
//      Upload a file over the max size -> rejected.

// Specific DocTypes / Domain Tests

// Frontend UI Tests

// Eventually:
//      Chunking tests - docs that are very similar but with a small difference, most chunks should be the same (FastCDC implemented).
//      Version Tests: changing schemas and properties when chunks have already been processed into knowledge bank with older schema, Delete schema associated with existing documents.
//      Forced retry of operations tests.
//      Job status tests.
//      DB Replication / fault tolerance tests.

// ---------------------------------------------------------------------------
// ---------------------------- Unit Tests -----------------------------------
// ---------------------------------------------------------------------------

// Stream reading a file, yielding chunks.
// Worker's process function.
// Common utils.
// Deterministic hashing.