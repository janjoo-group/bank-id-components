import { newSpecPage } from '@stencil/core/testing';
import { JgroupBankId } from './jgroup-bank-id';

// Every hint code BankID's /collect documents (developers.bankid.com,
// API references, /collect), with the status it comes with. The alert must
// put each into words in both flows and both languages - before this, any
// code without its own translation showed as its raw key.
const PENDING = ['outstandingTransaction', 'noClient', 'started', 'userMrtd', 'userCallConfirm', 'userSign', 'processing', 'userStepUp', 'userFace'];
const FAILED = [
  'expiredTransaction', 'certificateErr', 'userCancel', 'cancelled', 'startFailed', 'userDeclinedCall', 'notSupportedByUserApp',
  'mrtdVerificationFailed', 'facialRecognitionFailed', 'nfcNotSupportedByDevice', 'multipleBankIdsOnDevice', 'stepUpFailed',
];

type Instance = InstanceType<typeof JgroupBankId>;

async function newHintPage(language: 'sv' | 'en', flowType: 'app' | 'qr') {
  const page = await newSpecPage({
    components: [JgroupBankId],
    html: `<jgroup-bank-id type="sign" language="${language}" sign-url="/sign" collect-url="/collect" cancel-url="/cancel"></jgroup-bank-id>`,
  });
  const instance = page.rootInstance as Instance;
  instance.isMobileOrTablet = flowType === 'app';
  instance.flowType = flowType;

  // What a collect answer leaves behind: the alert renders from these.
  const showHint = async (status: string, hintCode: string | undefined) => {
    instance.isInProgress = status === 'pending';
    instance.status = status;
    instance.statusHintCode = hintCode as string;
    await page.waitForChanges();
    return page.root!.shadowRoot!.textContent ?? '';
  };

  return { showHint };
}

describe('jgroup-bank-id: hint messages', () => {
  describe.each(['sv', 'en'] as const)('in %s', (language) => {
    it.each(['app', 'qr'] as const)('puts every documented hint code into words in the %s flow', async (flowType) => {
      const { showHint } = await newHintPage(language, flowType);

      for (const [status, codes] of [['pending', PENDING], ['failed', FAILED]] as const) {
        for (const code of codes) {
          const text = await showHint(status, code);
          expect({ code, raw: text.includes('hintcode-') }).toEqual({ code, raw: false });
        }
      }
    });
  });

  // One spec page per test: a second newSpecPage() resets the first's platform.
  it('uses BankID\'s recommended message for each case its docs name', async () => {
    const app = await newHintPage('sv', 'app');

    // RFA13: the app was launched automatically.
    expect(await app.showHint('pending', 'outstandingTransaction')).toContain('Försöker starta BankID-appen.');
    // RFA1: the app never got the order.
    expect(await app.showHint('pending', 'noClient')).toContain('Starta BankID-appen.');
    // RFA15 (B): launched on this device, no usable BankID found yet.
    expect(await app.showHint('pending', 'started')).toContain('Säkerställ att du har ett giltigt BankID på den här enheten.');
    // RFA9, RFA3, RFA17 (A) / (B).
    expect(await app.showHint('pending', 'userSign')).toContain('Skriv in din säkerhetskod i BankID-appen');
    expect(await app.showHint('failed', 'cancelled')).toContain('Åtgärden avbröts. Försök igen.');
    expect(await app.showHint('failed', 'startFailed')).toContain('Du verkar inte ha BankID-appen/programmet.');
  });

  it('tells a QR flow\'s failed start that the scan failed (RFA17 B)', async () => {
    const qr = await newHintPage('sv', 'qr');

    expect(await qr.showHint('failed', 'startFailed')).toContain('Misslyckades att läsa av QR-koden.');
  });

  it('falls back to BankID\'s generic messages for a code it adds later, never the key', async () => {
    const { showHint } = await newHintPage('sv', 'app');

    // RFA21 while pending, RFA22 when failed.
    expect(await showHint('pending', 'someFutureCode')).toContain('En identifiering eller underskrift pågår.');
    expect(await showHint('failed', 'someFutureCode')).toContain('Något gick fel. Försök igen.');
  });

  it('says the order is in progress, not that something went wrong, for a pending answer without a hint code', async () => {
    const { showHint } = await newHintPage('sv', 'app');

    const text = await showHint('pending', undefined);

    expect(text).toContain('En identifiering eller underskrift pågår.');
    expect(text).not.toContain('Något gick fel');
  });
});
