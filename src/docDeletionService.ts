import express, { Request, Response } from 'express';
import { DOC_DELETION_SERVICE_NAME } from './Constants';
import ServiceRegistry from './serviceRegistry';
const app = express();
const port = 3003;

app.use(express.json());
app.get('/delete', (req: Request, res: Response) => {
 res.send('document deletion operation recieved');
});

app.listen(port, () => {
 console.log(`Doc Deletion Service running at http://localhost:${port}`);
});
ServiceRegistry.getInstance().registerService(DOC_DELETION_SERVICE_NAME, port);