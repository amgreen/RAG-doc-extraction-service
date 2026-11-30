import { Client, Pool, QueryResult } from 'pg';
import { DocumentStatus } from '../types/DocumentStatus';
import { Schema } from '../types/ISchema';
import path from 'node:path';

const databaseConfig = {
    user: 'testuser',
    host: 'localhost',
    database: 'docs_db',
    password: 'test',
    port: 5432,
};

const connection = new Pool(databaseConfig);
const docUploadListener = new Client(databaseConfig);

// In production, each of these databases / tables would exists on different host machines. 
// For this prototype they are under the same postgres instance for convenience.



//-------------------------DOCS----------------------------------------------

/**
 * Create the docs metadata table if it doesn't exist and insert the default schema.
 * id is the docId.
 */
export async function ensureDocMetadataTable() {
    await connection.query(`
    CREATE TABLE IF NOT EXISTS doc_metadata (
        id SERIAL PRIMARY KEY,
        filepath TEXT NOT NULL,
        filename TEXT NOT NULL,
        status SMALLINT,
        doc_type TEXT,
        chunks_total INTEGER,
        chunks_processed INTEGER,
        doc_hash TEXT
    );`);

    // Add event triggers
    await connection.query(`
        CREATE OR REPLACE FUNCTION notify_doc_uploaded()
        RETURNS TRIGGER AS $$
        BEGIN
            PERFORM pg_notify(
                'doc_uploaded',
                json_build_object(
                    'operation', TG_OP,
                    'id', NEW.id
                )::text
            );

            RETURN COALESCE(NEW, OLD);
        END;
        $$ LANGUAGE plpgsql;

        DROP TRIGGER IF EXISTS doc_uploaded_trigger ON doc_metadata;

        CREATE TRIGGER doc_uploaded_trigger
        AFTER INSERT ON doc_metadata
        FOR EACH ROW
        EXECUTE FUNCTION notify_doc_uploaded();
    `);
}

/**
 * Uploads a new doc to doc_metadata and creates relevant fields.
 * @returns the docId of the new uploaded document
 */
export async function newDocumentUploaded(filepath: string): Promise<string> {
    const filename = path.basename(filepath);
    const result = await connection.query(
        `INSERT INTO doc_metadata (filename, filepath, status, chunks_total, chunks_processed)
    VALUES ($1, $2, 0, 0, 0)
    RETURNING *`,
        [filename, filepath]
    );

    console.log(result.rows[0].filename + " uploaded.");
    return result.rows[0].id;
}

/**
 * Deletes doc from doc_metadata.
 */
export async function deleteDoc(docId: string): Promise<string | undefined[]> {
    const result = await connection.query(
        `DELETE FROM doc_metadata 
    WHERE id = $1
    RETURNING id, filepath`,
        [docId]
    );

    console.log(result.rowCount != 0 ? `Document with docId = [${docId}], deleted.` : `no row found with docId = [${docId}].`);
    if (result.rowCount === 0) {
        return [undefined, undefined];
    }
    return [result.rows[0].id, result.rows[0].filepath];
}

/** 
 * Helper function for updating postgres fields in doc_metadata.
 */
async function updateDocMetadataField(docId: string, fieldName: string, value: string): Promise<QueryResult | undefined> {
    const result = await connection.query(
        `UPDATE doc_metadata
    SET "${fieldName}" = $2
    WHERE id = $1
    RETURNING *`,
        [docId, value]
    );
    return result;
}

/** 
 * Helper function for incrementing postgres fields in doc_metadata, such as chunksProcessed.
 */
async function incrementDocMetadataField(docId: string, fieldName: string): Promise<QueryResult | undefined> {
    const result = await connection.query(
        `UPDATE doc_metadata
    SET "${fieldName}" = "${fieldName}" + 1
    WHERE id = $1
    RETURNING *`,
        [docId]
    );
    return result;
}

/** 
 * Helper function for getting postgres fields in doc_metadata.
 */
export async function getDocMetadataField(docId: string, fieldName: string): Promise<QueryResult | undefined> {
    const result = await connection.query(
        `SELECT "${fieldName}" FROM doc_metadata WHERE id = $1`,
        [docId]
    );

    if (result.rowCount === 0) {
        return undefined;
    }
    return result.rows[0][fieldName];
}

/** 
 * Does the document still exist (or was it deleted from the service).
 */
export async function doesDocExist(docId: string): Promise<boolean> {
    return await getDocMetadataField(docId, 'filepath') != undefined;
}

/** 
 * Is there a duplicate of the document in the database already (based on hash).
 */
export async function docDuplicateExists(docHash: string): Promise<boolean> {
    const result = await connection.query(
        `SELECT EXISTS (
        SELECT 1 FROM doc_metadata
        WHERE doc_hash = $1
    ) AS exists`,
        [docHash]
    );

    return result.rows[0].exists;
}

/** 
 * Updates the 'status' field in doc_metadata (postgres).
 */
export async function updateDocStatus(docId: string, newStatus: DocumentStatus): Promise<QueryResult | undefined> {
    const statusValue: number = newStatus;
    return await updateDocMetadataField(docId, "status", statusValue.toString())
}

/** 
 * Increments number of chunks created for this doc (doc_metadata in postgres).
 */
export async function incrementDocChunksTotal(docId: string): Promise<QueryResult | undefined> {
    return await incrementDocMetadataField(docId, "chunks_total");
}

/** 
 * Increments number of chunks processed for this doc (doc_metadata in postgres).
 */
export async function incrementDocChunksProcessed(docId: string): Promise<QueryResult | undefined> {
    return await incrementDocMetadataField(docId, "chunks_processed");
}

/** 
 * Updates the document type for this doc (doc_metadata in postgres).
 */
export async function updateDocType(docId: string, docType: string): Promise<QueryResult | undefined> {
    return await updateDocMetadataField(docId, "doc_type", docType)
}

/** 
 * Updates the document hash for this doc (doc_metadata in postgres).
 */
export async function updateDocHash(docId: string, hash: string): Promise<QueryResult | undefined> {
    return await updateDocMetadataField(docId, "doc_hash", hash)
}

/** 
 * Gets the filepath for this doc (doc_metadata in postgres).
 */
export async function getDocFilepath(docId: string): Promise<string> {
    return String(await getDocMetadataField(docId, 'filepath'));
}

/** 
 * Gets the 'status' for this doc, such as Chunked or Processed (doc_metadata in postgres).
 */
export async function getDocStatus(docId: string): Promise<DocumentStatus> {
    return Number(await getDocMetadataField(docId, 'status')) as DocumentStatus;
}

/** 
 * Gets the total number of chunks created for this doc (doc_metadata in postgres).
 */
export async function getDocChunksTotal(docId: string): Promise<Number> {
    return Number(await getDocMetadataField(docId, 'chunks_total'));
}

/** 
 * Gets the total number of chunks processed for this doc (doc_metadata in postgres).
 */
export async function getDocChunksProcessed(docId: string): Promise<Number> {
    return Number(await getDocMetadataField(docId, 'chunks_processed'));
}

/** 
 * Gets the filename for this doc, such as Chunked or Processed (doc_metadata in postgres).
 */
export async function getDocFilename(docId: string): Promise<string> {
    return String(await getDocMetadataField(docId, 'filename'));
}

/** 
 * Starts the event listener for document uploads and triggers doOnUpload callback when new event occurs. (doc_metadata in postgres)
 * Helpful for kicking off chunking once a document is ready etc.
 */
export async function startDocUploadedListener(doOnUploaded: (docId: string) => void) {
    docUploadListener.connect();
    docUploadListener.on("notification", (msg) => {
        if (msg.channel === "doc_uploaded" && msg.payload) {
            const event = JSON.parse(msg.payload);
            console.log("Database event:", event.id, "doc_uploaded");
            doOnUploaded(event.id.toString());
        }
    });

    await docUploadListener.query("LISTEN doc_uploaded");
    console.log("listening for doc_uploaded events...");
}



//-------------------------SCHEMA--------------------------------------------


/**
 * Create the schemas table if it doesn't exist and insert the default schema.
 */
export async function ensureSchemaTable() {
    await connection.query(`
    CREATE TABLE IF NOT EXISTS schemas (
        id SERIAL PRIMARY KEY,
        doc_type TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL
    );`);
    await connection.query(`
    INSERT INTO schemas (doc_type, description)
        VALUES ($1, $2)
        ON CONFLICT (doc_type) DO NOTHING
        RETURNING *;`,
        ["default", "the default fallback schema. A basic summary of the document sections."]
    );

}

/** 
 * Add a new schema. (schemas in postgres)
 */
export async function insertNewSchema(docType: string, description: string): Promise<QueryResult> {
    const result = await connection.query(
        `INSERT INTO schemas (doc_type, description)
    VALUES ($1, $2)
    RETURNING *`,
        [docType, description]
    );

    console.log(result.rows[0]);
    return result;
}

/** 
 * Get the schemaId from docType. (schemas in postgres)
 */
export async function schemaIdFromDocType(docType: string): Promise<string | undefined> {
    const result = await connection.query(
        `SELECT id FROM schemas WHERE doc_type = $1`,
        [docType]
    );
    return result.rows[0]?.id
}

/** 
 * Update a schema, just name and/or description, not schema properties. Schema properties is handled by updateSchemaProperty. (schemas in postgres)
 */
export async function updateSchemaValues(schemaId: string, docType: string, description: string): Promise<QueryResult | undefined> {
    // don't allow modifiction of default schema.
    if (schemaId.trim() == '1') {
        return undefined;
    }

    const result = await connection.query(
        `UPDATE schemas
    SET doc_type = $2, description = $3
    WHERE id = $1
    RETURNING *`,
        [schemaId, docType, description]
    );
    console.log(`schema updated: ${result.rows[0].doc_type}`);
    return result;
}

/** 
 * Get a schema (name + description) from a schemaId. (schemas in postgres)
 */
export async function getSchemaFromId(schemaId: string) {
    const result = await connection.query(
        `SELECT * FROM schemas WHERE id = $1`,
        [schemaId]
    );
    console.log("schema type: ", result.rows[0].doc_type);
    return result.rows[0];
}

/** 
 * Delete a schema (name + description) from a schemaId. (schemas in postgres)
 * Make sure to delete the associated schema properties as well with deleteAllSchemaProperties.
 */
export async function deleteSchemById(schemaId: string): Promise<QueryResult | undefined> {
    // don't allow modifiction of default schema.
    if (schemaId.trim() == '1') {
        return undefined;
    }

    const result = await connection.query(
        `DELETE FROM schemas WHERE id = $1 RETURNING *`,
        [schemaId]
    );
    console.log("deleted with schemaId: " + schemaId.toString());
    return result;
}

/**
 * Get all schemas defined by the user (just names + descriptions). (schemas in postgres)
 * @returns the high-level schema categories (docTypes) and their descriptions. Does not include schema properties.
 */
export async function getAllSchemaTypes(): Promise<Partial<Schema>[]> {
    const result = await connection.query(
        `SELECT * FROM schemas`,
    );
    console.log(result.rows.map(x => x.doc_type));

    let schemas: Partial<Schema>[] = []
    for (const row of result.rows) {
        schemas.push({ docType: row.doc_type, description: row.description });
    }

    return schemas;
}


// ------------SCHEMA PROPERTIES------------------------------


/**
 * Create the schemas properties table if it doesn't exist and insert the default schema.
 */
export async function ensureSchemaPropertiesTable() {
    await connection.query(`
    CREATE TABLE IF NOT EXISTS schema_properties (
        id SERIAL PRIMARY KEY,
        schema_id INTEGER,
        name TEXT NOT NULL,
        description TEXT,
        CONSTRAINT unique_schema_prop UNIQUE (schema_id, name)
    );`);
}

/** 
 * Add a new schema property. (schema_properties in postgres)
 */
export async function addSchemaProperty(schemaIdOrName: string, name: string, description: string): Promise<QueryResult | undefined> {
    // don't allow modifiction of default schema.
    if (schemaIdOrName.trim() == '1') {
        return undefined;
    }

    const isInteger = schemaIdOrName.trim() !== "" && Number.isInteger(Number(schemaIdOrName));
    if (!isInteger) {
        // is schema docType/name
        const getSchemaId = await schemaIdFromDocType(schemaIdOrName);
        console.log(`converting schema named: ${schemaIdOrName} -to-> ${getSchemaId}`);
        if (getSchemaId === undefined) {
            return undefined;
        }
        schemaIdOrName = getSchemaId;
    }

    const result = await connection.query(
        `INSERT INTO schema_properties (schema_id, name, description)
    VALUES ($1, $2, $3)
    RETURNING *`,
        [schemaIdOrName, name, description]
    );
    console.log(result.rows[0]);

    return result;
}

/** 
 * Update a schema property. (schema_properties in postgres)
 */
export async function updateSchemaProperty(schemaId: string, name: string, description: string): Promise<QueryResult> {
    const result = await connection.query(
        `UPDATE schema_properties
         SET description = $3, name = $2
         WHERE schema_id = $1 AND name = $2
         RETURNING *`,
        [schemaId, name, description]
    );
    return result;
}

/** 
 * Delete a schema property. (schema_properties in postgres)
 */
export async function deleteSchemaProperty(schemaId: string, name: string): Promise<QueryResult> {
    const result = await connection.query(
        `DELETE FROM schema_properties
         WHERE schema_id = $1 AND name = $2
         RETURNING *`,
        [schemaId, name]
    );
    return result;
}

/** 
 * Get all schema properties for a specified schema. (schema_properties in postgres)
 */
export async function getAllSchemaProperties(schemaId: string): Promise<Record<string, string>> {
    const result = await connection.query(
        `SELECT * FROM schema_properties
         WHERE schema_id = $1
         ORDER BY id`,
        [schemaId]
    );

    let props: Record<string, string> = {};
    for (let row of result.rows) {
        props[row.name] = row.description;
    }
    return props;
}

/** 
 * Delete all schema properties for a specified schema. (schema_properties in postgres)
 */
export async function deleteAllSchemaProperties(schemaId: string): Promise<QueryResult> {
    const result = await connection.query(
        `DELETE FROM schema_properties
         WHERE schema_id = $1
         RETURNING *`,
        [schemaId]
    );
    return result;
}


//-------------------------CHUNKS----------------------------------------------


/**
 * Create the chunks table. id is chunkId.
 */
export async function ensureChunksTable() {
    await connection.query(`
    CREATE TABLE IF NOT EXISTS chunks (
        id UUID PRIMARY KEY,
        text TEXT,
        chunk_number INTEGER,
        page INTEGER,
        doc_id TEXT,
        hash TEXT,
        doc_type TEXT
    );`);
}

/** 
 * Add a new chunk of a document. (chunks in postgres)
 */
export async function insertNewChunk(chunk: Record<string, string>): Promise<QueryResult | undefined> {
    const result = await connection.query(
        `INSERT INTO chunks (id, text, chunk_number, page, doc_id, hash, doc_type)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING *`,
        [chunk.id, chunk.text, chunk.chunkNumber, chunk.page, chunk.docId, chunk.hash, chunk.docType]
    );
    console.log("new chunk inserted: ", String((result.rows[0]).text).substring(0, 25).trim());
    return result;
}

/**
 * Deletes all chunks from a specified doc id.
 * @returns the chunkIds of the chunks deleted.
 */
export async function deleteAllChunks(docId: string): Promise<string[] | undefined> {
    const result = await connection.query(
        `DELETE FROM chunks 
    WHERE doc_id = $1
    RETURNING id`,
        [docId]
    );

    console.log(`deleted [${result.rowCount}] chunks for docId ${docId}.`);
    if (result.rowCount === 0) {
        return undefined;
    }
    return result.rows.map(x => x.id);
}


//-------------------------KNOWLEDGE BANK----------------------------------------------

/**
 * Create the knowledge bank table, contains the structured schema output and references to chunks.
 */
export async function ensureKnowledgeBankTable() {
    await connection.query(`
    CREATE TABLE IF NOT EXISTS knowledge_bank (
        id SERIAL PRIMARY KEY,
        chunk_id UUID,
        structured_output JSONB DEFAULT '{}'
    );`);
}

/** 
 * Add a new entry to the Knowledge Bank. (knowledge_bank in postgres)
 */
export async function insertToKnowledgeBank(chunkId: string, structuredOutput: Record<string, string>): Promise<QueryResult | undefined> {
    const result = await connection.query(
        `INSERT INTO knowledge_bank (chunk_id, structured_output)
    VALUES ($1, $2)
    RETURNING *`,
        [chunkId, structuredOutput]
    );
    console.log("inserted into knowledge bank: ", result.rows[0].chunk_id);
    return result;
}

/**
 * Deletes all entries from a the knowledge bank with specified chunk ids.
 * @returns the ids of the entries deleted. (different than chunk ids)
 */
export async function deleteKnowledgeEntries(chunkIds: string[]): Promise<string[] | undefined> {
    const result = await connection.query(
        `DELETE FROM knowledge_bank 
    WHERE chunk_id = ANY($1)
    RETURNING id`,
        [chunkIds]
    );

    console.log(`deleted [${result.rowCount}] entries in the knowledge bank.`);
    if (result.rowCount === 0) {
        return undefined;
    }
    return result.rows.map(x => x.id);
}




