import { newSpecPage } from '@stencil/core/testing';
import { JgroupBankId } from './jgroup-bank-id';
import { mockPost } from '../../testing/axios-mock';

const STORAGE_KEY = 'jgroup-bank-id:auth:/collect';

/**
 * A widget resuming a QR transaction started `secondsAgo` seconds ago, with BankID answering `hintCode`.
 * Resuming is the simplest way to put the widget mid-flow with a known start time.
 */
async function resumeQrTransaction(secondsAgo: number, hintCode: string, attributes = '') {
  mockPost.mockResolvedValue({ data: { status: 'pending', transactionId: 'txn-1', hintCode, qrCode: 'qr-data' } });
  const page = await newSpecPage({ components: [JgroupBankId], html: '' });
  page.win.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ transactionId: 'txn-1', flowType: 'qr', startedAt: Date.now() - secondsAgo * 1000 }));

  await page.setContent(`<jgroup-bank-id type="auth" auth-url="/auth" collect-url="/collect" cancel-url="/cancel" language="en" resume ${attributes}></jgroup-bank-id>`);
  const instance = page.rootInstance as InstanceType<typeof JgroupBankId>;

  // The first collect answer, and the QR image drawn from it, arrive asynchronously.
  for (let attempt = 0; attempt < 50 && instance.qrCodeImageUrl === null; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  await page.waitForChanges();

  return { page, instance };
}

async function stop(instance: InstanceType<typeof JgroupBankId>) {
  (instance as unknown as { isPolling: boolean }).isPolling = false;
  (instance as unknown as { stopTicker(): void }).stopTicker();
  await new Promise((resolve) => setTimeout(resolve, 1100));
}

function timeLeft(page: Awaited<ReturnType<typeof resumeQrTransaction>>['page']) {
  return page.root?.shadowRoot?.querySelector('[data-test-id="time-left"]') ?? null;
}

beforeEach(() => {
  mockPost.mockReset();
});

describe('jgroup-bank-id: time left to scan the QR code', () => {
  it('counts down the 30 seconds BankID gives to scan, with a bar of what is left', async () => {
    const { page, instance } = await resumeQrTransaction(6, 'outstandingTransaction');

    expect(timeLeft(page)?.textContent).toContain('Scan within 24 seconds');
    expect(timeLeft(page)?.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('24');
    expect((timeLeft(page)?.querySelector('[role="progressbar"] > div') as HTMLElement).style.width).toBe('80%');
    await stop(instance);
  });

  it('says the time is up once the 30 seconds have passed', async () => {
    const { page, instance } = await resumeQrTransaction(45, 'outstandingTransaction');

    expect(timeLeft(page)?.textContent).toContain('The time to scan has run out');
    await stop(instance);
  });

  it('disappears once the code has been scanned', async () => {
    const { page, instance } = await resumeQrTransaction(6, 'userSign');

    expect(timeLeft(page)).toBeNull();
    await stop(instance);
  });

  it('is not shown when turned off', async () => {
    const { page, instance } = await resumeQrTransaction(6, 'outstandingTransaction', 'show-time-left="false"');

    expect(timeLeft(page)).toBeNull();
    await stop(instance);
  });
});
