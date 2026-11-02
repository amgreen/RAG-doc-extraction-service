import express, { Request, Response } from 'express';
import { registerService } from './serviceRegistry';
import { DOC_SERVICE_NAME } from './Constants';
const app = express();
const port = 3002;

app.use(express.json());
app.get('/doc', (req: Request, res: Response) => {
 res.send('document operation recieved');
});

app.listen(port, () => {
 console.log(`Doc Service running at http://localhost:${port}`);
});
registerService(DOC_SERVICE_NAME, port);