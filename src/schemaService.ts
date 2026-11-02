import express, { Request, Response } from 'express';
import { SCHEMA_SERVICE_NAME } from './Constants';
import ServiceRegistry from './serviceRegistry';
const app = express();
const port = 3004;

app.use(express.json());
app.get('/schemas', (req: Request, res: Response) => {
 res.send('output schemas operation recieved');
});

app.listen(port, () => {
 console.log(`Output Schema Service running at http://localhost:${port}`);
});
ServiceRegistry.getInstance().registerService(SCHEMA_SERVICE_NAME, port);