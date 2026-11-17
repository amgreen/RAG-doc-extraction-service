import express, { Request, Response } from 'express';
import { SCHEMA_SERVICE_NAME } from './utils/Constants';
import { registerService } from './serviceRegistry';
import { ensureOneItem } from './utils/common';
import { deleteSchemById, ensureSchemaTable, getSchemaFromId, insertNewSchema, schemaIdFromDocType, updateSchemaValues } from './utils/postgresCommon';
const app = express();
const port = 3004;

app.use(express.json());
app.get('/schemas', (req: Request, res: Response) => {
 res.send('output schemas operation recieved');
});

// Schema Service
app.post("/schemas", (req, res) => createSchema(req.body.docType, req.body.description)); // New Schema
app.get("/schemas", (req, res) => getSchemaId(req.body.docType)); // Get Schema Id

app.put("/schemas/:id", (req, res) => updateSchema(ensureOneItem(req.params.id), req.body.docType, req.body.description)); // Update Schema
app.get("/schemas/:id", (req, res) => getSchema(ensureOneItem(req.params.id))); // Get Schema
app.delete("/schemas/:id", (req, res) => deleteSchema(ensureOneItem(req.params.id))); // Delete Schema

app.post("/schemas/:id", (req, res) => addNewProperty(ensureOneItem(req.params.id), req.body.propertyName, req.body.propertyDescription)); // New Schema Prop
app.put("/schemas/:id/:prop", (req, res) => updateProperty(ensureOneItem(req.params.id), ensureOneItem(req.params.prop), req.body.propertyDescription)); // Update Schema Prop
app.delete("/schemas/:id/:prop", (req, res) => deleteProperty(ensureOneItem(req.params.id), ensureOneItem(req.params.prop))); // Delete Schema Prop

// Create table and default schema on startup.
ensureSchemaTable();

/**
 * Create a new schema.
 * 
 * @param docType the document type to be extracted with this schema.
 * @param description describes the document type in more detail. used to determine classification of uploaded docs.
 * @returns newly created schema id
 */
async function createSchema(docType: string, description: string): Promise<string> {
    const result = await insertNewSchema(docType, description);
    return result.rows[0]["id"];
}


async function getSchemaId(docType: string): Promise<string | undefined> {
    return await schemaIdFromDocType(docType);
}


async function updateSchema(schemaId: string, docType: string, description: string): Promise<void> {
    const result = await updateSchemaValues(schemaId, docType, description);
}


async function getSchema(schemaId: string): Promise<object> {
    return await getSchemaFromId(schemaId);
    // and get schema props too
}


async function deleteSchema(schemaId: string): Promise<void> {
    await deleteSchemById(schemaId);
    // and delete related props too.
}


async function addNewProperty(schemaId: string, propertyName: any, propertyDescription: any): Promise<void> {
    throw new Error('Function not implemented.');
}


async function updateProperty(schemaId: string, propertyName: any, propertyDescription: any): Promise<void> {
    throw new Error('Function not implemented.');
}


async function deleteProperty(schemaId: string, propertyName: any): Promise<void> {
    throw new Error('Function not implemented.');
}

app.listen(port, () => {
 console.log(`Output Schema Service running at http://localhost:${port}`);
});
registerService(SCHEMA_SERVICE_NAME, port);

