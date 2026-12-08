import { setGlobalOptions } from 'firebase-functions/v2';

setGlobalOptions({ region: process.env.FUNCTIONS_REGION ?? 'us-central1', maxInstances: 20 });

export * from './routes';
export * from './account';
export * from './auth';
export * from './safety';
export * from './social';
export * from './plan';
export * from './reels';
