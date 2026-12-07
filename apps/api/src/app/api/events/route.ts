import { EventListQuery } from '@youp/core/contracts';
import { requireYouth } from '../../../server/auth';
import { getPool } from '../../../server/db';
import { json, preflight, readQuery, route } from '../../../server/http';
import { listEvents } from '../../../server/services/events';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/events' }, async (req) => {
  const db = getPool();
  await requireYouth(req, db);
  const { stage } = readQuery(req, EventListQuery);
  return json(await listEvents(db, stage));
});
