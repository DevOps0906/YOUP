import { VOICE_LIMITS, VoiceTranscribeFields, type VoiceTranscribeResponse } from '@youp/core/contracts/voice';
import { requireYouth } from '../../../../server/auth';
import { getPool } from '../../../../server/db';
import { HttpError } from '../../../../server/errors';
import { json, preflight, route } from '../../../../server/http';
import { checkAudio, finalizeTranscript, readVoiceForm, voiceRateLimiter } from '../../../../server/services/voice';
import { selectStt } from '../../../../server/stt';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const OPTIONS = preflight;

/**
 * 음성 소감 받아쓰기(명세 13 V1 · ADR 0007).
 * 음성은 메모리에서만 다루고 응답 후 버린다. 로그에는 크기·길이·처리 ms만.
 */
export const POST = route({ name: 'POST /api/voice/transcribe' }, async (req) => {
  const { userId } = await requireYouth(req, getPool());
  if (!voiceRateLimiter.take(userId)) throw new HttpError('RATE_LIMITED');

  const form = await readVoiceForm(req);
  const fields = VoiceTranscribeFields.safeParse({ durationSec: form.get('durationSec') ?? undefined, consent: form.get('consent') ?? undefined });
  if (form.get('consent') !== '1') throw new HttpError('CONSENT_REQUIRED');
  if (!fields.success) throw new HttpError('BAD_REQUEST');
  const file = form.get('audio');
  if (!(file instanceof Blob)) throw new HttpError('AUDIO_INVALID');
  if (file.size > VOICE_LIMITS.maxBytes) throw new HttpError('AUDIO_TOO_LONG');

  const started = Date.now();
  const audio = checkAudio({ bytes: new Uint8Array(await file.arrayBuffer()), type: file.type, declaredSec: fields.data.durationSec });
  const stt = selectStt();
  const raw = await stt.transcribe(audio);
  const { text, masked } = finalizeTranscript(raw);
  if (!text) throw new HttpError('AUDIO_INVALID');

  console.info('[api] voice transcribed', {
    provider: stt.name,
    bytes: audio.bytes.byteLength,
    durationSec: audio.durationSec,
    ms: Date.now() - started,
    chars: text.length,
    masked,
  });
  const body: VoiceTranscribeResponse = { text, durationSec: audio.durationSec, provider: stt.name, masked };
  return json(body);
});
