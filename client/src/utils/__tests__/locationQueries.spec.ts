import { QueryClient } from '@tanstack/react-query';
import { resetLocationQueries } from '../locationQueries';

describe('resetLocationQueries', () => {
  it('drops data of the old location and nothing else', () => {
    const queryClient = new QueryClient();
    const oldPlace = [
      ['weather', 'current'],
      ['weather', 'forecast'],
      ['mandi', 'nearby', { page: 1 }],
      ['mandi', 'prices', 'id', { page: 1 }],
    ];
    oldPlace.forEach((key) => queryClient.setQueryData(key, 'ropar'));
    queryClient.setQueryData(['user'], 'farmer');

    resetLocationQueries(queryClient);

    oldPlace.forEach((key) => expect(queryClient.getQueryData(key)).toBeUndefined());
    expect(queryClient.getQueryData(['user'])).toBe('farmer');
  });
});
