import { createHash, timingSafeEqual } from 'node:crypto';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { runQuotaCheck } from '../server/quotaCheck.js';

// Called on a schedule by Vercel (see vercel.json). Needs two environment
// variables in the Vercel project: CRON_SECRET and FIREBASE_SERVICE_ACCOUNT.

const isAuthorized = (request: Request): boolean => {
    const secret = process.env.CRON_SECRET;
    if (!secret) return false;
    const hash = (value: string) => createHash('sha256').update(value).digest();
    return timingSafeEqual(hash(request.headers.get('authorization') ?? ''), hash(`Bearer ${secret}`));
};

export async function GET(request: Request): Promise<Response> {
    if (!isAuthorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    try {
        if (getApps().length === 0) {
            const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
            if (!serviceAccount) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set');
            initializeApp({ credential: cert(JSON.parse(serviceAccount)) });
        }
        const result = await runQuotaCheck(getFirestore());
        console.log('Quota check done', result);
        return Response.json(result);
    } catch (err) {
        // Only the error's name: a JSON.parse message can quote part of the key.
        const isParseError = err instanceof SyntaxError;
        console.error('Quota check failed:', isParseError ? 'FIREBASE_SERVICE_ACCOUNT is not valid JSON' : err);
        return Response.json({ error: 'Quota check failed' }, { status: 500 });
    }
}
