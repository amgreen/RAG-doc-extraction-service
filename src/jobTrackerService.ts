import express, { Request, Response } from 'express';
import { JOB_TRACKER_SERVICE_NAME } from './Constants';
import ServiceRegistry from './serviceRegistry';
const app = express();
const port = 3005;

app.use(express.json());
app.get('/jobs', (req: Request, res: Response) => {
 res.send('job tracker operation recieved');
});

app.listen(port, () => {
 console.log(`Job Tracker Service running at http://localhost:${port}`);
});
ServiceRegistry.getInstance().registerService(JOB_TRACKER_SERVICE_NAME, port);