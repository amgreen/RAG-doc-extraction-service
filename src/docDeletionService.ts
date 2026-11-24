import express, { Request, Response } from 'express';
import { DOC_DELETION_SERVICE_NAME } from './utils/Constants';
import { registerService } from './serviceRegistry';
import { ParsedQs } from 'qs';
import { errorHandler } from './utils/common';
const app = express();
const port = 3003;

app.use(express.json());

app.delete("/doc", (req, res) => removeDoc(req, res)); // DeleteDoc
// RemoveDoc( docId ) -> jobId 

function removeDoc(req: Request, res: Response): undefined {
     res.send('document deletion operation recieved');

}

app.use(errorHandler);
app.listen(port, () => {
     console.log(`Doc Deletion Service running at http://localhost:${port}`);
});
registerService(DOC_DELETION_SERVICE_NAME, port);


