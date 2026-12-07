import { VOICE_LIMITS, VoiceTranscribeFields, type VoiceTranscribeResponse } from '@youp/core/contracts/voice';
import { requireYouth } from '../../../../server/auth';
import { getPool } from '../../../../server/db';
import { HttpError } from '../../../../server/errors';
import { json, preflight, route } from '../../../../server/http';
import { checkAudio, maskPersonalInfo, tidyTranscript, voiceRateLimiter } from '../../../../server/services/voice';
import { selectStt } from '../../../../server/stt';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const OPTIONS = preflight;

/** multipart 머리·필드 여유분 */
const FORM_OVERHEAD = 64 * 1024;

/**
 * 음성 소감 받아쓰기(명세 13 V1 · ADR 0007).
 * 음성은 메모리에서만 다루고 응답 후 버린다. 로그에는 크기·길이·처리 ms만.
 */
export const POST = route({ name: 'POST /api/voice/transcribe' }, async (req) => {
  const { userId } = await requireYouth(req, getPool());
  if (!voiceRateLimiter.take(userId)) throw new HttpError('RATE_LIMITED');

  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > VOICE_LIMITS.maxBytes + FORM_OVERHEAD) throw new HttpError('AUDIO_TOO_LONG');

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError('AUDIO_INVALID');
  }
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
  const { text, masked } = maskPersonalInfo(tidyTranscript(raw));
  if (!text) throw new HttpError('AUDIO_INVALID');

  console.info('[api] voice transcribed', {
    provider: stt.name,
    bytes: audio.bytes.byteLength,
    durationSec: audio.durationSec,
    ms: Date.now() - started,
    chars: text.length,
    masked,
  });
  const body: VoiceTranscribeResponse = { text: tidyTranscript(text), durationSec: audio.durationSec, provider: stt.name, masked };
  return json(body);
});
