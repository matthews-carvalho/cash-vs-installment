import { captureRef } from 'react-native-view-shot';

import type { Calculation } from '@/core/types';
import { shareImage } from './export.web';

jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));

const link = { href: '', download: '', click: jest.fn() };
const download = () => shareImage({ current: null }, {} as Calculation, 'TV');

beforeAll(() => Object.assign(globalThis, { document: { createElement: () => link } }));
afterAll(() => Reflect.deleteProperty(globalThis, 'document'));
beforeEach(() => link.click.mockClear());

it('downloads the image with the name of the calculation', async () => {
  jest.mocked(captureRef).mockResolvedValue('data:image/png;base64,AAAA');
  await download();
  expect(link).toMatchObject({
    href: 'data:image/png;base64,AAAA',
    download: 'cash-vs-installments-tv.png',
  });
  expect(link.click).toHaveBeenCalledTimes(1);
});

// What browsers return when the image is taller than they can draw.
it('fails instead of downloading an empty image', async () => {
  jest.mocked(captureRef).mockResolvedValue('data:,');
  await expect(download()).rejects.toThrow();
  expect(link.click).not.toHaveBeenCalled();
});
