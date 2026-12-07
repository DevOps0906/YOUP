import { SaveSurveyRequest, SurveyCode } from '@youp/core/contracts/survey';
import { assertNotDeleted, requireUser, requireYouth } from '../../../../server/auth';
import { getPool, withTx } from '../../../../server/db';
import { json, parseOr400, preflight, readBody, route } from '../../../../server/http';
import { getSurvey, saveSurvey } from '../../../../server/services/survey';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

type Ctx = { params: Promise<{ code: string }> };

export const GET = route<Ctx>({ name: 'GET /api/survey/[code]' }, async (req, ctx) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  const code = parseOr400(SurveyCode, (await ctx.params).code);
  return json(await getSurvey(db, userId, code));
});

export const PUT = route<Ctx>({ name: 'PUT /api/survey/[code]' }, async (req, ctx) => {
  const { userId } = await requireUser(req);
  const code = parseOr400(SurveyCode, (await ctx.params).code);
  const body = await readBody(req, SaveSurveyRequest);
  return json(
    await withTx(async (db) => {
      await assertNotDeleted(db, userId);
      return saveSurvey(db, userId, code, body);
    }),
  );
});
