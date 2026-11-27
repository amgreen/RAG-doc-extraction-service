import express, { Request, Response } from 'express';
import { SCHEMA_SERVICE_NAME } from './utils/Constants';
import { registerService } from './serviceRegistry';
import { ensureOneItem, errorHandler } from './utils/common';
import { addSchemaProperty, deleteAllSchemaProperties, deleteSchemaProperty, deleteSchemById, ensureSchemaPropertiesTable, ensureSchemaTable, getAllSchemaProperties, getSchemaFromId, insertNewSchema, schemaIdFromDocType, updateSchemaProperty, updateSchemaValues } from './utils/postgresCommon';
import { QueryResult } from 'pg';

const app = express();
const port = 3004;
app.use(express.json());

// Create table and default schema on startup.
ensureSchemaTable();
ensureSchemaPropertiesTable();


// Requests:
// Schema Service
app.post("/schemas", (req, res) => createSchema(req.body.docType, req.body.description, res)); // New Schema
app.get("/schemas", (req, res) => getSchemaId(req.body.docType, res)); // Get Schema Id

app.put("/schemas/:id", (req, res) => updateSchema(ensureOneItem(req.params.id), req.body.docType, req.body.description, res)); // Update Schema
app.get("/schemas/:id", (req, res) => getSchema(ensureOneItem(req.params.id), res)); // Get Schema
app.delete("/schemas/:id", (req, res) => deleteSchema(ensureOneItem(req.params.id), res)); // Delete Schema

app.post("/schemas/:id", (req, res) => addNewProperty(ensureOneItem(req.params.id), req.body.propertyName, req.body.propertyDescription, res)); // New Schema Prop
app.put("/schemas/:id/:prop", (req, res) => updateProperty(ensureOneItem(req.params.id), ensureOneItem(req.params.prop), req.body.propertyDescription, res)); // Update Schema Prop
app.delete("/schemas/:id/:prop", (req, res) => deleteProperty(ensureOneItem(req.params.id), ensureOneItem(req.params.prop), res)); // Delete Schema Prop


// Start the server:
app.use(errorHandler);
app.listen(port, () => {
    console.log(`Schema Service running at http://localhost:${port}`);
});
registerService(SCHEMA_SERVICE_NAME, port);

//---------------------------------------------------------------------------------------------------------
//-------------------------------- METHODS ----------------------------------------------------------------
//---------------------------------------------------------------------------------------------------------


/**
 * Create a new schema.
 * 
 * @param docType the document type to be extracted with this schema.
 * @param description describes the document type in more detail. used to determine classification of uploaded docs.
 * @returns newly created schema id
 */
async function createSchema(docType: string, description: string, res: Response): Promise<string> {
    const result = await insertNewSchema(docType, description);
    res.status(200).send(result.rows[0]["id"]);
    return result.rows[0]["id"];
}


async function getSchemaId(docType: string, res: Response): Promise<string | undefined> {
    const schemaId = await schemaIdFromDocType(docType)
    res.status(schemaId ? 200 : 400).send(schemaId);
    return schemaId;
}


async function updateSchema(schemaId: string, docType: string, description: string, res: Response): Promise<void> {
    const result = await updateSchemaValues(schemaId, docType, description);
    res.status(200).send(result);
}


async function getSchema(schemaId: string, res: Response): Promise<object> {
    const schema = await getSchemaFromId(schemaId);
    const props = await getAllSchemaProperties(schemaId);
    res.status(200).send({ schema, props });
    return { schema, props }
}


async function deleteSchema(schemaId: string, res: Response): Promise<void> {
    await deleteSchemById(schemaId);
    await deleteAllSchemaProperties(schemaId);
    res.status(200).send("schema deleted: " + schemaId);
}


async function addNewProperty(schemaId: string, propertyName: string, propertyDescription: string, res: Response): Promise<QueryResult | undefined> {
    const result = await addSchemaProperty(schemaId, propertyName, propertyDescription);
    res.status(schemaId ? 200 : 400).send(result);
    return result;
}


async function updateProperty(schemaId: string, propertyName: string, propertyDescription: string, res: Response): Promise<QueryResult> {
    console.log(schemaId, propertyName, propertyDescription);
    const result = await updateSchemaProperty(schemaId, propertyName, propertyDescription);
    res.status(200).send(result);
    return result;
}


async function deleteProperty(schemaId: string, propertyName: string, res: Response): Promise<QueryResult> {
    console.log(schemaId, propertyName);
    const result = await deleteSchemaProperty(schemaId, propertyName);
    res.status(200).send(propertyName + " property deleted");
    return result;
}



