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
export async function ensureSchemaTable(){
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

export async function insertNewSchema(docType:string, description:string): Promise<QueryResult>{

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

export async function updateSchemaValues(schemaId: string, docType: string, description: string): Promise<QueryResult>{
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

export async function getSchemaFromId(schemaId:string): Promise<QueryResult>{
    const result = await connection.query(
    `SELECT * FROM schemas WHERE id = $1`,
    [schemaId]
    );
    console.log(result.rows[0]);
    return result.rows[0];
}

export async function deleteSchemById(schemaId:string): Promise<QueryResult>{
    const result = await connection.query(
    `DELETE FROM schemas WHERE id = $1 RETURNING *`,
    [schemaId]
    );
    console.log("deleted with schemaId: " + schemaId.toString() );
    return result;
}






