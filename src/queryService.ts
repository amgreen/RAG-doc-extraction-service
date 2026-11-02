import express, { Request, Response } from 'express';
import { QUERY_SERVICE_NAME } from './Constants';
import ServiceRegistry from './serviceRegistry';
const app = express();
const port = 3001;

app.use(express.json());
app.get('/query', (req: Request, res: Response) => {
 res.send('query recieved');
});

app.listen(port, () => {
 console.log(`Query Service running at http://localhost:${port}`);
});
ServiceRegistry.getInstance().registerService(QUERY_SERVICE_NAME, port);