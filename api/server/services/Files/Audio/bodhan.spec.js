const { detectLanguage, splitSentences, splitPcm, parseWav, toWav } = require('./bodhan');

describe('bodhan TTS helpers', () => {
  it('detects the language from the dominant script', () => {
    expect(detectLanguage('कक्षा 9 AM')).toBe('hi');
    expect(detectLanguage('ਕਣਕ ਦੀ ਫ਼ਸਲ')).toBe('pa');
    expect(detectLanguage('Wheat crop')).toBe('en');
    expect(detectLanguage('123')).toBe('en');
  });

  it('splits long text into bounded chunks without losing words', () => {
    const text = 'Sow wheat in November. '.repeat(40) + 'word '.repeat(100);
    const chunks = splitSentences(text, 100);
    expect(chunks.every((chunk) => chunk.length <= 100)).toBe(true);
    expect(chunks.join(' ').split(/\s+/)).toEqual(text.trim().split(/\s+/));
  });

  it('rejects a response that is not WAV audio', () => {
    expect(() => parseWav(Buffer.from('{"error":{"message":"nope"}}'))).toThrow('Invalid WAV');
  });

  it('splits long recordings into clips under 30s without dropping audio', () => {
    const pcm = Buffer.alloc(70 * 16000 * 2, 1);
    const clips = splitPcm(pcm);
    expect(clips.every((clip) => clip.length <= 30 * 16000 * 2)).toBe(true);
    expect(Buffer.concat(clips).equals(pcm)).toBe(true);
  });

  it('writes a WAV header that can be read back', () => {
    const { samples, sampleRate } = parseWav(toWav(Buffer.from([1, 0, 2, 0])));
    expect(sampleRate).toBe(16000);
    expect(Array.from(samples)).toEqual([1, 2]);
  });
});
