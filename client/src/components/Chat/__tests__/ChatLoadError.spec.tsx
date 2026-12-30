import { fireEvent, render, screen } from '@testing-library/react';
import ChatLoadError from '../ChatLoadError';

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => key,
}));

describe('ChatLoadError', () => {
  it('announces the load error and retries the conversation query', () => {
    const onRetry = jest.fn();
    render(<ChatLoadError isRetrying={false} onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('com_ui_error_connection');
    fireEvent.click(screen.getByRole('button', { name: 'com_ui_retry' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('disables retry while a request is in progress', () => {
    render(<ChatLoadError isRetrying onRetry={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'com_ui_loading' })).toBeDisabled();
  });
});
