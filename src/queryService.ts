import express, { Request, Response } from 'express';
import { QUERY_SERVICE_NAME } from './utils/Constants';
import { registerService } from './serviceRegistry';
const app = express();
const port = 3001;

app.use(express.json());
app.get('/query', (req: Request, res: Response) => {
 res.send('query recieved');
});

// Query( prompt ) -> jobId / answer

app.listen(port, () => {
 console.log(`Query Service running at http://localhost:${port}`);
});
registerService(QUERY_SERVICE_NAME, port);