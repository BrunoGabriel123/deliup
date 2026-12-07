declare global {
  namespace Express {
    interface User {
      id: string;
      email: string;
      status: string;
      isPlatformAdmin: boolean;
      sessionId: string;
    }
    interface Request {
      requestId?: string;
      rawBody?: Buffer;
    }
  }
}

export {};
