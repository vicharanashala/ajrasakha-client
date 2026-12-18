const os = require('os');
const path = require('path');
const axios = require('axios');
const { promisify } = require('util');
const fs = require('fs').promises;
const FormData = require('form-data');
const execFile = promisify(require('child_process').execFile);

/** Bodhan asks for a sentence or two (~30s of speech) per request. */
const MAX_CHARS = 300;

/** Bodhan rejects audio over 30s, so longer recordings are cut into smaller clips. */
const STT_SAMPLE_RATE = 16000;
const MAX_CLIP_SECONDS = 28;
const PAUSE_SEARCH_SECONDS = 5;

/** Scripts shared by several languages map to the most widely spoken one. */
const SCRIPT_LANGUAGES = [
  ['hi', /\p{Script=Devanagari}/gu],
  ['bn', /\p{Script=Bengali}/gu],
  ['pa', /\p{Script=Gurmukhi}/gu],
  ['gu', /\p{Script=Gujarati}/gu],
  ['or', /\p{Script=Oriya}/gu],
  ['ta', /\p{Script=Tamil}/gu],
  ['te', /\p{Script=Telugu}/gu],
  ['kn', /\p{Script=Kannada}/gu],
  ['ml', /\p{Script=Malayalam}/gu],
  ['ur', /\p{Script=Arabic}/gu],
  ['sat', /\p{Script=Ol_Chiki}/gu],
  ['mni', /\p{Script=Meetei_Mayek}/gu],
  ['en', /\p{Script=Latin}/gu],
];

function detectLanguage(text) {
  let language = 'en';
  let highest = 0;
  for (const [code, pattern] of SCRIPT_LANGUAGES) {
    const count = text.match(pattern)?.length ?? 0;
    if (count > highest) {
      language = code;
      highest = count;
    }
  }
  return language;
}

/** Groups sentences into chunks of at most `maxChars`, breaking long sentences at spaces. */
function splitSentences(text, maxChars = MAX_CHARS) {
  const sentences = text.match(/[\s\S]+?(?:[।॥؟۔?!\n]+|\.(?=\s)|$)/g) ?? [];
  const chunks = [];
  let current = '';

  for (let sentence of sentences) {
    if (current && current.length + sentence.length > maxChars) {
      chunks.push(current);
      current = '';
    }
    while (sentence.length > maxChars) {
      const space = sentence.lastIndexOf(' ', maxChars);
      const end = space > 0 ? space : maxChars;
      chunks.push(sentence.slice(0, end));
      sentence = sentence.slice(end);
    }
    current += sentence;
  }
  chunks.push(current);

  return chunks.map((chunk) => chunk.trim()).filter(Boolean);
}

/** Returns the PCM16 samples and sample rate of a mono WAV file. */
function parseWav(wav) {
  let offset = 12;
  let sampleRate;

  while (offset + 8 <= wav.length) {
    const id = wav.toString('ascii', offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;

    if (id === 'fmt ') {
      sampleRate = wav.readUInt32LE(start + 4);
    } else if (id === 'data') {
      const data = wav.subarray(start, start + size);
      const samples = new Int16Array(Math.floor(data.length / 2));
      for (let i = 0; i < samples.length; i++) {
        samples[i] = data.readInt16LE(i * 2);
      }
      return { samples, sampleRate };
    }
    offset = start + size + (size % 2);
  }

  throw new Error('Invalid WAV response from TTS provider');
}

/**
 * The player expects MP3, and Bodhan only returns WAV.
 * MP3 frames can also be concatenated across requests, unlike WAV files.
 */
async function wavToMp3(wavs) {
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const clips = wavs.map(parseWav);
  const encoder = new Mp3Encoder(1, clips[0].sampleRate, 64);
  const frames = clips.map(({ samples }) => encoder.encodeBuffer(samples));
  frames.push(encoder.flush());
  return Buffer.concat(frames.map((frame) => Buffer.from(frame)));
}

/**
 * Synthesizes `data.input` with Bodhan and resolves to an MP3 buffer.
 * @param {string} url
 * @param {{ input: string, model: string, voice: string }} data
 * @param {import('axios').AxiosRequestConfig} options
 * @returns {Promise<Buffer>}
 */
async function synthesizeBodhan(url, data, options) {
  const lang = detectLanguage(data.input);
  const wavs = [];

  for (const input of splitSentences(data.input)) {
    const response = await axios.post(
      url,
      { ...data, input, instructions: JSON.stringify({ lang }) },
      { ...options, responseType: 'arraybuffer' },
    );
    wavs.push(Buffer.from(response.data));
  }

  return wavToMp3(wavs);
}

/** Browsers record WebM or MP4, which Bodhan refuses, so decode to mono PCM16 with ffmpeg. */
async function decodeToPcm(audioBuffer) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bodhan-'));
  try {
    const input = path.join(dir, 'input');
    const output = path.join(dir, 'output.pcm');
    await fs.writeFile(input, audioBuffer);
    const args = ['-v', 'error', '-i', input, '-ac', '1', '-ar', `${STT_SAMPLE_RATE}`];
    await execFile(process.env.FFMPEG_PATH || 'ffmpeg', [...args, '-f', 's16le', output]);
    return await fs.readFile(output);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

/** Cuts PCM16 audio at the quietest moment near each limit, to avoid splitting words. */
function splitPcm(pcm, sampleRate = STT_SAMPLE_RATE) {
  const maxBytes = MAX_CLIP_SECONDS * sampleRate * 2;
  const windowBytes = Math.floor(sampleRate / 5) * 2;
  const clips = [];
  let start = 0;

  while (pcm.length - start > maxBytes) {
    const limit = start + maxBytes;
    let cut = limit;
    let quietest = Infinity;
    let offset = limit - PAUSE_SEARCH_SECONDS * sampleRate * 2;

    for (; offset + windowBytes <= limit; offset += windowBytes) {
      let energy = 0;
      for (let i = offset; i < offset + windowBytes; i += 2) {
        energy += Math.abs(pcm.readInt16LE(i));
      }
      if (energy < quietest) {
        quietest = energy;
        cut = offset + windowBytes / 2;
      }
    }

    clips.push(pcm.subarray(start, cut));
    start = cut;
  }

  if (pcm.length > start) {
    clips.push(pcm.subarray(start));
  }
  return clips;
}

/** Wraps mono PCM16 samples in a WAV header. */
function toWav(pcm, sampleRate = STT_SAMPLE_RATE) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/**
 * Transcribes a recording with Bodhan.
 * @param {string} url
 * @param {{ audioBuffer: Buffer, model: string, language?: string }} data
 * @param {import('axios').AxiosRequestConfig} options
 * @returns {Promise<string>}
 */
async function transcribeBodhan(url, { audioBuffer, model, language }, options) {
  const texts = [];

  for (const clip of splitPcm(await decodeToPcm(audioBuffer))) {
    const form = new FormData();
    form.append('file', toWav(clip), { filename: 'audio.wav', contentType: 'audio/wav' });
    form.append('model', model);
    if (language) {
      form.append('language', language);
    }
    const response = await axios.post(url, form, {
      ...options,
      headers: { ...options.headers, ...form.getHeaders() },
    });
    texts.push(response.data?.text?.trim() ?? '');
  }

  return texts.filter(Boolean).join(' ');
}

module.exports = {
  synthesizeBodhan,
  transcribeBodhan,
  detectLanguage,
  splitSentences,
  splitPcm,
  parseWav,
  toWav,
};
