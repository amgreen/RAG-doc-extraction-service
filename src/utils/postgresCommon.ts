// db.ts
import { Pool, QueryResult } from 'pg';



// Configure your PostgreSQL connection
const connection = new Pool({
    user: 'testuser',
    host: 'localhost',
    database: 'docsDB',
    password: 'test',
    port: 5432, // default PostgreSQL port
});

// issues: can overwrite or delete default schema...

//-------------------------SCHEMA--------------------------------------------

/**
 * Create the schemas table if it doesn't exist and insert the default schema.
 */
export async function ensureSchemaTable() {
    await connection.query(`
    CREATE TABLE IF NOT EXISTS schemas (
        id SERIAL PRIMARY KEY,
        docType TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL
    );`);
    await connection.query(`
    INSERT INTO schemas (docType, description)
        VALUES ($1, $2)
        ON CONFLICT (docType) DO NOTHING
        RETURNING *;`,
        ["default", "the default fallback schema. A basic summary of the document sections."]
    );

}

export async function insertNewSchema(docType: string, description: string): Promise<QueryResult> {
    // Insert a new row
    const result = await connection.query(
        `INSERT INTO schemas (docType, description)
    VALUES ($1, $2)
    RETURNING *`,
        [docType, description]
    );

    console.log(result.rows[0]);
    return result;
}

export async function schemaIdFromDocType(docType: string): Promise<string | undefined> {
    const result = await connection.query(
        `SELECT id FROM schemas WHERE docType = $1`,
        [docType]
    );
    try {
        console.log(result.rows[0].id);
        return result.rows[0]?.id
    } catch (error) {
        return undefined;
    }
}

export async function updateSchemaValues(schemaId: string, docType: string, description: string): Promise<QueryResult | undefined> {
    // don't allow modifiction of default schema.
    if (schemaId.trim() == '1') {
        return undefined;
    }

    const result = await connection.query(
        `UPDATE schemas
    SET docType = $2, description = $3
    WHERE id = $1
    RETURNING *`,
        [schemaId, docType, description]
    );
    console.log(result);
    return result;
}

export async function getSchemaFromId(schemaId: string): Promise<QueryResult> {
    const result = await connection.query(
        `SELECT * FROM schemas WHERE id = $1`,
        [schemaId]
    );
    console.log(result.rows[0]);
    return result.rows[0];
}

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

// ------------SCHEMA PROPERTIES------------------------------

/**
 * Create the schemas properties table if it doesn't exist and insert the default schema.
 */
export async function ensureSchemaPropertiesTable() {
    await connection.query(`
    CREATE TABLE IF NOT EXISTS schemaProps (
        id SERIAL PRIMARY KEY,
        schemaId INTEGER,
        name TEXT NOT NULL,
        description TEXT,
        CONSTRAINT unique_schema_prop UNIQUE (schemaId, name)
    );`);
}

export async function addSchemaProperty(schemaId: string, name: string, description: string): Promise<QueryResult | undefined> {
    // don't allow modifiction of default schema.
    if (schemaId.trim() == '1') {
        return undefined;
    }

    // Insert a new row
    const result = await connection.query(
        `INSERT INTO schemaProps (schemaId, name, description)
    VALUES ($1, $2, $3)
    RETURNING *`,
        [schemaId, name, description]
    );
    console.log(result.rows[0]);
    return result;
}

export async function updateSchemaProperty(schemaId: string, name: string, description: string): Promise<QueryResult> {
    const result = await connection.query(
        `UPDATE schemaProps
         SET description = $3, name = $2
         WHERE schemaId = $1 AND name = $2
         RETURNING *`,
        [schemaId, name, description]
    );
    return result;
}

export async function deleteSchemaProperty(schemaId: string, name: string): Promise<QueryResult> {
    const result = await connection.query(
        `DELETE FROM schemaProps
         WHERE schemaId = $1 AND name = $2
         RETURNING *`,
        [schemaId, name]
    );
    return result;
}

export async function getAllSchemaProperties(schemaId: string): Promise<QueryResult> {
    const result = await connection.query(
        `SELECT * FROM schemaProps
         WHERE schemaId = $1
         ORDER BY id`,
        [schemaId]
    );
    return result;
}

export async function deleteAllSchemaProperties(schemaId: string): Promise<QueryResult> {
    const result = await connection.query(
        `DELETE FROM schemaProps
         WHERE schemaId = $1
         RETURNING *`,
        [schemaId]
    );
    return result;
}






