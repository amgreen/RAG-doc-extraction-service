import express, { Response } from 'express';
import { BLOB_STORAGE, DOC_DELETION_SERVICE_NAME } from './utils/Constants';
import { discoverService, registerService } from './serviceRegistry';
import { ensureOneItem, errorHandler } from './utils/common';
import { deleteAllChunks, deleteKnowledgeEntries } from './utils/postgresCommon';
import { deleteEmbeddings } from './utils/vectorDatabaseUtils';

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


/**
 * Remove all traces of a specified document from the knowledge bank / storage / databases. (via docId) 
 */
async function removeDoc(docId: string, res: Response): Promise<undefined> {
     // Remove from Doc Storage
     const blobStorageEndpoint = await discoverService(BLOB_STORAGE);
     const result = await fetch(`${blobStorageEndpoint}/remove/${docId}`, {
          method: "DELETE"
     });

     // Remove from chunks, save chunk ids as result.
     const removedChunkIds = await deleteAllChunks(docId);

     if (removedChunkIds) {
          // Remove knowledge entries based on chunk ids.
          await deleteKnowledgeEntries(removedChunkIds);

          // Remove from vectorDB (all with a certain docId)
          await deleteEmbeddings(removedChunkIds);
     }

     res.status(200).json(`document {${docId}} and associated chunks removed from all databases.`);


}