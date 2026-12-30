import { fireEvent, render, screen } from '@testing-library/react';
import { useAssistantsMapContext, useChatContext } from '~/Providers';
import useRequiresKey from '~/hooks/Input/useRequiresKey';
import useSubmitMessage from '~/hooks/Messages/useSubmitMessage';
import LandingQuestionSuggestions from '../LandingQuestionSuggestions';

jest.mock('~/Providers', () => ({
  useAssistantsMapContext: jest.fn(),
  useChatContext: jest.fn(),
}));
jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => key,
}));
jest.mock('~/hooks/Messages/useSubmitMessage', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('~/hooks/Input/useRequiresKey', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockSubmitMessage = jest.fn();

describe('LandingQuestionSuggestions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useChatContext as jest.Mock).mockReturnValue({
      isSubmitting: false,
      conversation: null,
    });
    (useAssistantsMapContext as jest.Mock).mockReturnValue({});
    (useRequiresKey as jest.Mock).mockReturnValue({ requiresKey: false });
    (useSubmitMessage as jest.Mock).mockReturnValue({ submitMessage: mockSubmitMessage });
  });

  it('submits the selected localized question through the chat flow', () => {
    render(<LandingQuestionSuggestions />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'com_ui_landing_question_wheat_yellow_rust',
      }),
    );

    expect(mockSubmitMessage).toHaveBeenCalledWith({
      text: 'com_ui_landing_question_wheat_yellow_rust',
    });
  });

  it('disables question cards while a response is being generated', () => {
    (useChatContext as jest.Mock).mockReturnValue({ isSubmitting: true });
    render(<LandingQuestionSuggestions />);

    expect(
      screen.getByRole('button', { name: 'com_ui_landing_question_weather_forecast' }),
    ).toBeDisabled();
  });

  it('disables question cards when the selected endpoint requires a missing key', () => {
    (useRequiresKey as jest.Mock).mockReturnValue({ requiresKey: true });
    render(<LandingQuestionSuggestions />);

    expect(
      screen.getByRole('button', { name: 'com_ui_landing_question_weather_forecast' }),
    ).toBeDisabled();
  });
});
