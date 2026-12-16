import { newSpecPage, SpecPage } from '@stencil/core/testing';
import { JgroupBankId } from './jgroup-bank-id';
import { mockPost } from '../../testing/axios-mock';

const STORAGE_KEY = 'jgroup-bank-id:auth:/collect';

/**
 * A page whose tab already remembers `remembered` (as after a reload), then the widget on it.
 * Each spec page has its own window, so the storage is seeded on that page before the widget loads.
 * jsdom's default user agent isn't mobile, so these run the desktop 'qr' flow.
 */
async function loadWidget(attributes = 'resume', remembered: object | null = null) {
  const page = await newSpecPage({ components: [JgroupBankId], html: '' });

  if (remembered !== null) {
    page.win.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(remembered));
  }

  await page.setContent(`<jgroup-bank-id type="auth" auth-url="/auth" collect-url="/collect" cancel-url="/cancel" ${attributes}></jgroup-bank-id>`);
  // The resumed poll starts from a setTimeout(0) in componentWillLoad.
  await new Promise((resolve) => setTimeout(resolve, 0));
  await page.waitForChanges();

  return { page, instance: page.rootInstance as InstanceType<typeof JgroupBankId> };
}

function start(instance: InstanceType<typeof JgroupBankId>) {
  return (instance as unknown as { init(): Promise<void> }).init();
}

function postedUrls() {
  return mockPost.mock.calls.map((call) => call[0]);
}

function stored(page: SpecPage) {
  return page.win.sessionStorage.getItem(STORAGE_KEY);
}

beforeEach(() => {
  mockPost.mockReset();
});

describe('jgroup-bank-id: resume', () => {
  it('remembers a started transaction in this tab while it runs, and forgets it when it ends', async () => {
    const { page, instance } = await loadWidget();
    let storedDuringCollect: string | null = null;
    mockPost.mockResolvedValueOnce({ data: { autoStartToken: 'token', transactionId: 'txn-1' } });
    mockPost.mockImplementationOnce(async () => {
      storedDuringCollect = stored(page);
      return { data: { status: 'failed', transactionId: 'txn-1', hintCode: 'startFailed' } };
    });

    await start(instance);

    expect(JSON.parse(storedDuringCollect ?? '{}')).toMatchObject({ transactionId: 'txn-1', flowType: 'qr' });
    expect(stored(page)).toBeNull();
  });

  it('carries on polling the same transaction after a reload instead of starting a new one', async () => {
    mockPost.mockResolvedValue({ data: { status: 'complete', transactionId: 'txn-1' } });

    const { page, instance } = await loadWidget('resume auto-start-single-option', { transactionId: 'txn-1', flowType: 'qr', startedAt: Date.now() });

    expect(postedUrls()).toEqual(['/collect']);
    expect(instance.isInProgress).toBe(false);
    expect(stored(page)).toBeNull();
  });

  it('shows the resumed transaction as in progress while it is pending', async () => {
    mockPost.mockResolvedValue({ data: { status: 'pending', transactionId: 'txn-1', hintCode: 'outstandingTransaction', qrCode: 'qr-data' } });

    const { page, instance } = await loadWidget('resume', { transactionId: 'txn-1', flowType: 'qr', startedAt: Date.now() });

    expect(instance.isInProgress).toBe(true);
    expect(postedUrls()).not.toContain('/auth');
    expect(stored(page)).not.toBeNull();
    // Stop the pending poll loop, so it does not run on into the next test.
    (instance as unknown as { isPolling: boolean }).isPolling = false;
    await new Promise((resolve) => setTimeout(resolve, 1100));
  });

  it('forgets a transaction the server no longer runs, without cancelling the server\'s current one', async () => {
    mockPost.mockResolvedValue({ data: { status: 'pending', transactionId: 'txn-2' } });

    const { page, instance } = await loadWidget('resume', { transactionId: 'txn-1', flowType: 'qr', startedAt: Date.now() });

    expect(postedUrls()).toEqual(['/collect']);
    expect(instance.isInProgress).toBe(false);
    expect(stored(page)).toBeNull();
  });

  it('offers a new start, not an error, when the server has no order left after the reload', async () => {
    mockPost.mockRejectedValue({ response: { status: 404, data: { error: 'noTransaction', message: 'Det finns ingen pågående identifiering.' } } });

    const { page, instance } = await loadWidget('resume', { transactionId: 'txn-1', flowType: 'qr', startedAt: Date.now() });

    expect(postedUrls()).toEqual(['/collect']);
    expect(instance.isInProgress).toBe(false);
    expect(page.root!.shadowRoot!.textContent).not.toContain('Det finns ingen');
    expect(page.root!.shadowRoot!.querySelector('[data-test-id="start-button"]')).not.toBeNull();
    expect(stored(page)).toBeNull();
  });

  it('ignores a remembered transaction that is too old', async () => {
    const { page, instance } = await loadWidget('resume', { transactionId: 'txn-1', flowType: 'qr', startedAt: Date.now() - 11 * 60 * 1000 });

    expect(mockPost).not.toHaveBeenCalled();
    expect(instance.isInProgress).toBe(false);
    expect(stored(page)).toBeNull();
  });

  it('starts afresh without the resume attribute', async () => {
    const { instance } = await loadWidget('', { transactionId: 'txn-1', flowType: 'qr', startedAt: Date.now() });

    expect(mockPost).not.toHaveBeenCalled();
    expect(instance.isInProgress).toBe(false);
  });
});
