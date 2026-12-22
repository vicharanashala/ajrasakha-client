import { render, screen } from '@testing-library/react';
import { useMandiPrices } from '~/hooks/useMandi';
import LandingAreaGlance from '../LandingAreaGlance';

jest.mock('recoil', () => ({
  ...jest.requireActual('recoil'),
  useRecoilValue: () => 'en-US',
  useSetRecoilState: () => jest.fn(),
}));
jest.mock('~/hooks', () => ({
  useAuthContext: () => ({
    isAuthenticated: true,
    user: { farmerProfile: { primaryCrop: 'paddy' } },
  }),
  useLocalize: () => (key: string, values?: Record<string, string>) =>
    values ? `${key}:${Object.values(values).join(',')}` : key,
}));
jest.mock('~/hooks/useWeather', () => ({
  isMissingLocationError: () => false,
  useWeather: () => ({ data: null }),
  useWeatherForecast: () => ({ data: { forecast: [] }, isLoading: false, isError: false }),
}));
jest.mock('~/hooks/useMandiTranslation', () => ({
  useMandiTranslation: () => (name: string) => name,
}));
jest.mock('~/hooks/useMandi', () => ({
  isMandiLocationMissing: () => false,
  useNearbyMandis: () => ({
    data: { data: [{ id: 'm1', name: 'pune apmc', distance_km: 3 }] },
    isLoading: false,
    isError: false,
  }),
  useMandiPrices: jest.fn(),
}));

const row = (crop: string, price_date: string, modal: number) => ({
  product_id: crop,
  crop,
  price_date,
  modal,
  unit: 'Rs/quintal',
});

const mockPrices = (data: ReturnType<typeof row>[]) =>
  (useMandiPrices as jest.Mock).mockReturnValue({
    data: { data },
    isLoading: false,
    isError: false,
  });

describe('LandingAreaGlance crop tile', () => {
  it('shows the latest price at the nearest mandi, not the saved crop', () => {
    mockPrices([row('paddy', '2026-12-10', 2000), row('brinjal', '2026-12-22', 3500)]);
    render(<LandingAreaGlance />);

    expect(screen.getByText('₹3,500')).toBeInTheDocument();
    expect(screen.getByText('com_ui_glance_crop_price:Brinjal,quintal')).toBeInTheDocument();
    expect(screen.queryByText(/Paddy/)).not.toBeInTheDocument();
    expect(useMandiPrices).toHaveBeenCalledWith('m1', expect.objectContaining({ sort: 'newest' }));
  });

  it('says the price is unavailable when the mandi has none', () => {
    mockPrices([]);
    render(<LandingAreaGlance />);

    expect(screen.getByText('com_ui_glance_crop_price_unavailable')).toBeInTheDocument();
  });
});
