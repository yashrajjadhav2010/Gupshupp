import type { Express, Request, Response } from 'express';
import recapAutofillHandler from '../api/recap-autofill.ts';

interface HandlerResponseAdapter {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => HandlerResponseAdapter;
  json: (body: unknown) => void;
  end: (body?: string) => void;
}

export function attachRecapAutofillRoutes(app: Express): void {
  app.post('/api/recap-autofill', async (req: Request, res: Response) => {
    const wrappedRes: HandlerResponseAdapter = {
      setHeader: (name, value) => {
        res.setHeader(name, value);
      },
      status: (code) => {
        res.status(code);
        return wrappedRes;
      },
      json: (body) => {
        res.json(body);
      },
      end: (body) => {
        res.end(body);
      },
    };

    await recapAutofillHandler(
      { method: req.method, body: req.body },
      wrappedRes
    );
  });
}
