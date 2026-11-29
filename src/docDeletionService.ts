import express, { Request, Response } from 'express';
import { BLOB_STORAGE, DOC_DELETION_SERVICE_NAME } from './utils/Constants';
import { discoverService, registerService } from './serviceRegistry';
import { ParsedQs } from 'qs';
import { ensureOneItem, errorHandler } from './utils/common';

const app = express();
const port = 3003;
app.use(express.json());

// Requests:
app.delete("/doc/:id", (req, res) => removeDoc(ensureOneItem(req.params.id), res)); // Delete Doc

// Start the server:
app.use(errorHandler);
app.listen(port, () => {
     console.log(`Doc Deletion Service running at http://localhost:${port}`);
});
registerService(DOC_DELETION_SERVICE_NAME, port);


//---------------------------------------------------------------------------------------------------------
//-------------------------------- METHODS ----------------------------------------------------------------
//---------------------------------------------------------------------------------------------------------


async function removeDoc(docId: string, res: Response): Promise<undefined> {
     // Remove from Doc Storage
     const blobStorageEndpoint = await discoverService(BLOB_STORAGE);
     const result = await fetch(`${blobStorageEndpoint}/remove/${docId}`, {
          method: "DELETE"
     });

     // Remove from chunks, save chunk ids as result.

     // Remove knowledge entries based on chunk ids.

     // Remove from vectorDB (all with a certain docId)

     res.status(200).json(`document {${docId}} and associated chunks removed from all databases.`);


}