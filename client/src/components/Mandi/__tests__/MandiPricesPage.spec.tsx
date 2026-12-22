import { fireEvent, render, screen } from '@testing-library/react';
import { useMandiPrices } from '~/hooks/useMandi';
import MandiPricesPage from '../MandiPricesPage';

jest.mock('@librechat/client', () => ({ useMediaQuery: () => true }));
jest.mock('~/hooks', () => ({ useLocalize: () => (key: string) => key }));
jest.mock('~/hooks/useMandiTranslation', () => ({
  useMandiTranslation: () => (name: string) => name,
}));
jest.mock('~/hooks/useMandi', () => ({
  isMandiLocationMissing: () => false,
  useNearbyMandis: () => ({
    data: {
      data: [{ id: 'm1', name: 'pune apmc', distance_km: 3, updated_time: '2026-12-22' }],
      pagination: { total: 1, page: 1, limit: 20, total_pages: 1 },
    },
    isLoading: false,
    isError: false,
    isFetching: false,
  }),
  useMandiPrices: jest.fn(() => ({
    data: undefined,
    isLoading: true,
    isError: false,
    isFetching: true,
  })),
}));

describe('MandiPricesPage', () => {
  it('lists the newest prices first when a mandi is opened', () => {
    render(<MandiPricesPage />);
    fireEvent.click(screen.getAllByText('Pune Apmc')[0]);

    expect(useMandiPrices).toHaveBeenLastCalledWith(
      'm1',
      expect.objectContaining({ sort: 'newest' }),
    );
  });

  it('drops the previous list when rows share a product id', () => {
    const row = (product_id: string, crop: string, variety: string) => ({
      product_id,
      crop,
      variety,
      grade: 'local',
      unit: 'Rs/quintal',
      modal: 100,
      min: 100,
      max: 100,
      price_date: '2026-12-22',
      age_days: 0,
      stale: false,
    });
    const prices = (data: ReturnType<typeof row>[]) => ({
      data: { data, pagination: { total: data.length, page: 1, limit: 20, total_pages: 1 } },
      isLoading: false,
      isError: false,
      isFetching: false,
    });
    const mock = useMandiPrices as jest.Mock;
    mock.mockReturnValue(prices([row('g', 'garlic', 'other'), row('g', 'garlic', 'average')]));
    const { rerender } = render(<MandiPricesPage />);
    expect(screen.getAllByText('Garlic')).toHaveLength(2);

    mock.mockReturnValue(prices([row('c', 'carrot', 'local')]));
    rerender(<MandiPricesPage />);

    expect(screen.queryByText('Garlic')).not.toBeInTheDocument();
    expect(screen.getAllByText('Carrot')).toHaveLength(1);
  });
});
