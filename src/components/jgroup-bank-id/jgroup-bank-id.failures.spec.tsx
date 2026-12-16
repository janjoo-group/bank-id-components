import { newSpecPage } from '@stencil/core/testing';
import { JgroupBankId } from './jgroup-bank-id';
import { mockPost } from '../../testing/axios-mock';

// What jgroup/laravel-bank-id 2 answers: { message, error } with an HTTP error status.
function refused(status: number, data: object) {
  return { response: { status, data } };
}

const CONNECTION_LOST = new Error('Network Error');
const STARTED = { data: { autoStartToken: 'token', transactionId: 'txn-1' } };
const PENDING = { data: { status: 'pending', transactionId: 'txn-1', hintCode: 'userSign' } };
const COMPLETE = { data: { status: 'complete', transactionId: 'txn-1' } };

async function newPage(language = 'sv') {
  const page = await newSpecPage({
    components: [JgroupBankId],
    html: `<jgroup-bank-id type="auth" language="${language}" auth-url="/auth" collect-url="/collect" cancel-url="/cancel"></jgroup-bank-id>`,
  });
  // The delay between polls, without the waiting.
  (page.rootInstance as any).delay = () => Promise.resolve();

  return { page, widget: page.rootInstance as any };
}

const text = (page: any) => page.root!.shadowRoot!.textContent;
const posts = (url: string) => mockPost.mock.calls.filter(([called]) => called === url).length;

beforeEach(() => {
  mockPost.mockReset();
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

describe('jgroup-bank-id: a start the backend refuses', () => {
  it('says why in the widget\'s own words for BankID\'s error codes', async () => {
    const { page, widget } = await newPage('en');
    mockPost.mockRejectedValueOnce(refused(409, { error: 'alreadyInProgress', message: 'Serverns text' }));

    await widget.init();
    await page.waitForChanges();

    expect(text(page)).toContain('already in progress');
    expect(text(page)).not.toContain('Serverns text');
    expect(page.root!.shadowRoot!.querySelector('[data-test-id="start-button"]')).toBeNull();
  });

  it('uses the backend\'s text for a code of its own', async () => {
    const { page, widget } = await newPage();
    mockPost.mockRejectedValueOnce(refused(503, { error: 'unavailable', message: 'BankID svarar inte just nu.' }));

    await widget.init();
    await page.waitForChanges();

    expect(text(page)).toContain('BankID svarar inte just nu.');
  });

  it('never shows a framework\'s own message', async () => {
    const { page, widget } = await newPage();
    mockPost.mockRejectedValueOnce(refused(419, { message: 'CSRF token mismatch.' }));

    await widget.init();
    await page.waitForChanges();

    expect(text(page)).toContain('Något gick fel. Försök igen.');
    expect(text(page)).not.toContain('CSRF');
  });

  it('tells the page at once, and only once, and goes back to the start button on "try again"', async () => {
    const { page, widget } = await newPage();
    const cancelled = jest.fn();
    page.root!.addEventListener('cancelled', cancelled);
    mockPost.mockRejectedValueOnce(refused(503, { error: 'unavailable', message: 'BankID svarar inte just nu.' }));
    await widget.init();

    expect(cancelled.mock.calls[0][0].detail).toEqual({ error: 'unavailable', message: 'BankID svarar inte just nu.' });

    await widget.reset();
    await page.waitForChanges();

    expect(cancelled).toHaveBeenCalledTimes(1);
    expect(text(page)).not.toContain('BankID svarar inte just nu.');
    expect(page.root!.shadowRoot!.querySelector('[data-test-id="start-button"]')).not.toBeNull();
    expect(posts('/cancel')).toBe(0);
  });

  it('reads the empty answer of laravel-bank-id 1.x as a failure', async () => {
    const { page, widget } = await newPage();
    mockPost.mockResolvedValueOnce({ data: '' });

    await widget.init();
    await page.waitForChanges();

    expect(text(page)).toContain('Något gick fel. Försök igen.');
  });
});

describe('jgroup-bank-id: a connection that drops while the order is open', () => {
  it('carries on with the order when the connection is back', async () => {
    const { page, widget } = await newPage();
    const completed = jest.fn();
    page.root!.addEventListener('completed', completed);
    mockPost.mockResolvedValueOnce(STARTED);
    mockPost.mockResolvedValueOnce(PENDING);
    for (let i = 0; i < 4; i++) mockPost.mockRejectedValueOnce(CONNECTION_LOST);
    mockPost.mockResolvedValueOnce(PENDING);
    for (let i = 0; i < 4; i++) mockPost.mockRejectedValueOnce(CONNECTION_LOST);
    mockPost.mockResolvedValueOnce(COMPLETE);

    await widget.init();

    expect(completed).toHaveBeenCalledTimes(1);
    expect(posts('/cancel')).toBe(0);
  });

  it('gives up, and cancels the order, when it does not come back', async () => {
    const { page, widget } = await newPage();
    mockPost.mockResolvedValueOnce(STARTED);
    mockPost.mockRejectedValue(CONNECTION_LOST);

    await widget.init();
    await page.waitForChanges();

    expect(posts('/collect')).toBe(5);
    expect(posts('/cancel')).toBe(1);
    expect(text(page)).toContain('Något gick fel. Försök igen.');
  });
});

describe('jgroup-bank-id: cancelling while a poll is on its way', () => {
  it('ignores the late answer', async () => {
    const { page, widget } = await newPage();
    const completed = jest.fn();
    page.root!.addEventListener('completed', completed);
    let answerPoll!: (answer: object) => void;
    mockPost.mockResolvedValueOnce(STARTED);
    mockPost.mockReturnValueOnce(new Promise((resolve, reject) => { answerPoll = reject; }));
    mockPost.mockResolvedValueOnce({ data: {} });
    const flow = widget.init();
    await new Promise((resolve) => setTimeout(resolve, 0));

    await widget.cancel();
    answerPoll(refused(404, { error: 'noTransaction', message: 'Det finns ingen pågående identifiering.' }));
    await flow;
    await page.waitForChanges();

    expect(text(page)).not.toContain('Det finns ingen');
    expect(page.root!.shadowRoot!.querySelector('[data-test-id="start-button"]')).not.toBeNull();
    expect(completed).not.toHaveBeenCalled();
  });
});
