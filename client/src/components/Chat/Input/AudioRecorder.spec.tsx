import React from 'react';
import { render, screen } from '@testing-library/react';
import AudioRecorder from './AudioRecorder';

const mockUseSpeechToText = jest.fn();

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => key,
  useSpeechToText: (...args: unknown[]) => mockUseSpeechToText(...args),
  useGetAudioSettings: () => ({ speechToTextEndpoint: 'browser' }),
}));

jest.mock('@librechat/client', () => ({
  useToastContext: () => ({ showToast: jest.fn() }),
  ListeningIcon: () => null,
  Spinner: () => null,
}));

jest.mock('./VoiceOrb', () => () => null);

describe('AudioRecorder', () => {
  it('announces recoverable speech recognition errors', () => {
    mockUseSpeechToText.mockReturnValue({
      isListening: false,
      isLoading: false,
      startRecording: jest.fn(),
      stopRecording: jest.fn(),
      error: 'com_ui_microphone_unavailable',
    });

    render(
      <AudioRecorder
        disabled={false}
        ask={jest.fn()}
        methods={
          {
            setValue: jest.fn(),
            reset: jest.fn(),
            getValues: jest.fn(),
          } as never
        }
        textAreaRef={{ current: document.createElement('textarea') }}
        isSubmitting={false}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('com_ui_microphone_unavailable');
  });
});
