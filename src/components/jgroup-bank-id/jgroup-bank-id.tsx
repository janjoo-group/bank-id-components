import {
  Component,
  Host,
  Prop,
  State,
  h,
  Watch,
  Listen,
  Event,
  EventEmitter,
} from '@stencil/core';
import {
  getQrCodeImageUrl,
  useDevice,
  getHashParams,
} from './../../utils/utils';
import { registerInterFont } from './../../utils/interFont';
import { createTranslateFunction } from './localization';
import { Alert, StartButton, CancelButton } from './components';
import axios from 'axios';

/** Why a request got no usable answer. */
interface RequestFailure {
  /** The backend's own code for it (BankID's, such as alreadyInProgress), if it gave one. */
  code: string | null;
  /** The backend's text for it, for codes this widget has none for. */
  message: string | null;
  /** No answer at all: the connection was lost, rather than the request refused. */
  isConnectionLost: boolean;
}

type Answer = { data: any; failure: null } | { data: null; failure: RequestFailure };

@Component({
  tag: 'jgroup-bank-id',
  styleUrl: 'jgroup-bank-id.css',
  shadow: true,
  assetsDirs: ['./../assets'],
})
export class JgroupBankId {
  /** Events */
  /** Fired when an attempt is over without a result: the cancel button, "try again" after an order that failed, or at once when the backend could not answer - detail is then { error, message }, the code and the text the widget shows. Use it to reset any "a BankID attempt is in progress" state a consuming app keeps of its own. */
  @Event() cancelled!: EventEmitter;
  /** Fired once collect() resolves with a terminal 'complete' status - detail carries the raw collect response, success or business-logic error. */
  @Event() completed!: EventEmitter;
  /** Fired once the initial auth/sign request has succeeded and a transaction is under way - detail carries { flowType }, so consumers can tell the same-device app hand-off (flowType: 'app', which then shows nothing of its own until the visitor returns) apart from the qr flow's own continuously-updating UI. */
  @Event() started!: EventEmitter;

  /** Props */
  /** Whether this widget performs an authentication or a signing flow. */
  @Prop() readonly type!: 'auth' | 'sign';
  /** Endpoint that starts a signing transaction - required when type is 'sign'. */
  @Prop() readonly signUrl!: string;
  /** Endpoint that starts an authentication transaction - required when type is 'auth'. */
  @Prop() readonly authUrl!: string;
  /** Endpoint polled for the transaction's current status. */
  @Prop() readonly collectUrl!: string;
  /** Endpoint called to cancel an in-progress transaction. */
  @Prop() readonly cancelUrl!: string;
  /** Auto-starts the flow immediately on mount, skipping the start button - desktop (qr flow) only. */
  @Prop() readonly autoStartSingleOption = false;
  /** Renders the widget with its dark color scheme. */
  @Prop() readonly darkTheme = false;
  /** Corner style for the start button and its BankID badge: 'full' (the default) is a pill/circle, 'md' is still visibly rounded (rounded-xl/rounded-lg) but not a full pill/circle. */
  @Prop() readonly rounded: 'full' | 'md' = 'full';
  /** Stretches the start buttons to the full width of the container, like a consuming app's own full-width buttons, instead of the width of their text. */
  @Prop() readonly block = false;
  /** UI language for all widget copy. */
  @Prop() readonly language: 'sv' | 'en' = 'sv';
  /** Sent as the Authorization header (e.g. "Bearer <token>") with every request to the auth/sign/collect/cancel endpoints, for backends that authenticate the widget with a token instead of a session cookie (for example inside an iframe, where third-party cookies are blocked). */
  @Prop() readonly authorization?: string;
  /** Remembers a started transaction in this tab (sessionStorage) and resumes it after a page reload - polling the same transaction instead of starting a new one. Off by default. */
  @Prop() readonly resume = false;

  /** Under the QR code, how long is left to scan it: a countdown and a bar. Off with show-time-left="false". */
  @Prop() readonly showTimeLeft = true;

  /** Watchers for prop validation */
  @Watch('type')
  validateType(newValue: string) {
    if (!['auth', 'sign'].includes(newValue)) {
      this.throwError(
        'The `type` attribute is required and must be either `auth` or `sign`.',
      );
    }
  }

  @Watch('signUrl')
  validateSignUrl(newValue: string) {
    if (this.type === 'sign' && newValue === undefined) {
      this.throwError(
        'The `sign-url` attribute is required when `type` is set to `sign`.',
      );
    }
  }

  @Watch('authUrl')
  validateAuthUrl(newValue: string) {
    if (this.type === 'auth' && newValue === undefined) {
      this.throwError(
        'The `auth-url` attribute is required when `type` is set to `auth`.',
      );
    }
  }

  @Watch('collectUrl')
  validateCollectUrl(newValue: string) {
    if (newValue === undefined) {
      this.throwError('The `collect-url` attribute is required.');
    }
  }

  @Watch('cancelUrl')
  validateCancelUrl(newValue: string) {
    if (newValue === undefined) {
      this.throwError('The `cancel-url` attribute is required.');
    }
  }

  /** Visibility change listener */
  @Listen('visibilitychange', { target: 'document' })
  handleVisibilityChange() {
    if (document.visibilityState === 'hidden') return;

    const hashParams: { initiated?: string } = getHashParams(location.hash);
    const userStarted = window.history.state?.triggeredByUser === true;
    const flowInitiated = hashParams.initiated !== undefined;

    // Only resume polling if the flow was genuinely started
    if (
      this.isInProgress &&
      !this.isPolling &&
      this.currentTransactionId &&
      (flowInitiated || userStarted || this.isResumed)
    ) {
      this.pollCollect(this.currentTransactionId);
    }
  }

  /** State */
  @State() flowType!: 'app' | 'qr';
  @State() isMobileOrTablet: boolean = false;
  @State() isStarting: boolean = false;
  @State() isStartingOnAnotherDevice: boolean = false;
  @State() isInProgress: boolean = false;
  @State() isCancelling: boolean = false;
  @State() statusHintCode: string | null = null;
  @State() status: string | null = null;
  // The backend's text for a failure, used when statusHintCode is a code of its own.
  @State() failureMessage: string | null = null;
  @State() qrCodeImageUrl: string | null = null;
  // When the QR order was created, and the clock the countdown reads.
  @State() qrStartedAt: number | null = null;
  @State() now: number = Date.now();

  /** Internal */
  private axios = axios.create({ withCredentials: true, withXSRFToken: true });
  private TAG = '[jgroup-bank-id]';
  private propsValid = true;
  private propsValidationErrorMessage: string | null = null;
  private isPolling = false;
  // Set while a failure that `cancelled` has already been fired for is shown.
  private isFailureReported = false;
  private currentTransactionId: string | null = null;
  // Set when this load picked up a transaction started before a reload (`resume`).
  private isResumed = false;

  // A remembered transaction older than this is ignored: BankID orders expire well before it.
  private static readonly RESUME_MAX_AGE_MS = 10 * 60 * 1000;

  // BankID's QR order must be scanned within 30 seconds of being created; after that it is gone.
  private static readonly QR_SECONDS = 30;

  // Hint codes BankID sends before the QR code has been scanned; any other means it has been.
  private static readonly WAITING_FOR_SCAN = [null, 'outstandingTransaction', 'noClient'];

  // Polls in a row that may get no answer at all before the order is given up: on a phone the
  // connection often drops for a moment, while the person is in the BankID app.
  private static readonly MAX_LOST_POLLS = 5;

  private ticker: number | undefined;

  // Not `translate`: in the custom-elements build this class is the element,
  // and HTMLElement.translate reflects to an attribute. Reads `language` per
  // call, since it is set after the constructor has run.
  private t(...keys: string[]): string {
    return createTranslateFunction(this.language)(...keys);
  }

  /** Lifecycle */
  componentWillLoad() {
    registerInterFont();
    this.validateProps();
    window.history.replaceState({}, '', null);

    this.init = this.init.bind(this);
    this.startOnAnotherDevice = this.startOnAnotherDevice.bind(this);
    this.pollCollect = this.pollCollect.bind(this);
    this.reset = this.reset.bind(this);
    this.cancel = this.cancel.bind(this);
    this.setFlowTypeBasedOnDevice();

    // After a reload: carry on with the transaction this tab started, instead of a new one.
    const remembered = this.resume ? this.rememberedTransaction() : null;

    if (remembered !== null) {
      this.flowType = remembered.flowType;
      this.qrStartedAt = remembered.flowType === 'qr' ? remembered.startedAt : null;
      this.startTicker();
      this.currentTransactionId = remembered.transactionId;
      this.isInProgress = true;
      this.isResumed = true;
      setTimeout(() => this.pollCollect(remembered.transactionId), 0);
      return;
    }

    if (
      this.autoStartSingleOption &&
      !this.isMobileOrTablet &&
      this.flowType === 'qr'
    ) {
      setTimeout(() => this.init(), 0);
    }
  }

  /** UI Rendering */
  render() {
    if (!this.propsValid) {
      return (
        <p role='alert'>{this.propsValidationErrorMessage}</p>
      );
    }

    return (
      // data-theme picks the scheme's colors in jgroup-bank-id.css.
      <Host data-theme={this.darkTheme ? 'dark' : 'light'}>
        {this.shouldRenderStartButtons && (
          // A grid, not flex - a grid's single implicit column auto-sizes
          // to its widest row (justify-items defaults to stretch), so both
          // buttons match the wider one's own natural content width
          // exactly, whichever that is - robust across languages/
          // translations rather than a number tuned for one piece of text.
          // With block, the column is the container's full width instead.
          <div class={this.block ? 'grid' : 'grid justify-center'}>
            <StartButton
              isOutlined={false}
              block={this.block}
              rounded={this.rounded}
              onClick={this.init}
              isLoading={this.isStarting && !this.isStartingOnAnotherDevice}
              text={
                this.flowType === 'qr' && !this.isStartingOnAnotherDevice
                  ? this.t('start-qr')
                  : this.t('start-app')
              }
            />
            {this.isMobileOrTablet && (
              <div class='mt-4'>
                <StartButton
                  isOutlined={true}
                  rounded={this.rounded}
                  onClick={this.startOnAnotherDevice}
                  isLoading={this.isStarting && this.isStartingOnAnotherDevice}
                  text={this.t('start-qr-another-device')}
                />
              </div>
            )}
          </div>
        )}

        {this.shouldRenderStatusHint && (
          <Alert
            message={this.statusHintMessage}
            type={this.status === 'failed' ? 'error' : 'info'}
            tryAgainButtonText={this.t('try-again')}
            onTryAgainButtonClick={this.reset}
            darkTheme={this.darkTheme}
          />
        )}

        {this.shouldRenderQrImage && (
          <div
            class='w-fit mx-auto mb-4 p-3 rounded-xl animate-fade border bg-[color:var(--jbid-qr-background)] border-[color:var(--jbid-qr-border)]'
          >
            <img
              src={this.qrCodeImageUrl ?? undefined}
              alt={this.t('qr-code-alt')}
              class='block rounded-lg'
            />
          </div>
        )}

        {this.shouldRenderTimeLeft && (
          <div
            class='w-full max-w-[220px] mx-auto mb-4 animate-fade'
            data-test-id='time-left'
          >
            <div
              class='h-1.5 rounded-full overflow-hidden bg-[color:var(--jbid-progress-track)]'
              role='progressbar'
              aria-label={this.timeLeftText}
              aria-valuemin={0}
              aria-valuemax={JgroupBankId.QR_SECONDS}
              aria-valuenow={this.secondsLeft}
            >
              <div
                class='h-full rounded-full bg-[color:var(--jbid-progress-bar)] transition-[width] duration-1000 ease-linear motion-reduce:transition-none'
                style={{ width: `${(this.secondsLeft / JgroupBankId.QR_SECONDS) * 100}%` }}
              />
            </div>
            <p class='mt-2 text-center text-sm text-[color:var(--jbid-muted-text)]'>{this.timeLeftText}</p>
          </div>
        )}

        {this.shouldRenderAppInProgressMessage && (
          <p
            data-test-id='app-in-progress-message'
            aria-live='polite'
            class='text-center animate-fade'
          >
            {this.t('app-in-progress')}
          </p>
        )}

        {this.shouldRenderCancelButton && (
          <p class='text-center animate-fade'>
            <CancelButton
              onClick={this.cancel}
              text={this.t('cancel')}
              isLoading={this.isCancelling}
            />
          </p>
        )}
      </Host>
    );
  }

  /** Computed */
  private get shouldRenderCancelButton() {
    return this.flowType === 'qr' && (this.isInProgress || this.isCancelling);
  }

  private get secondsLeft(): number {
    if (this.qrStartedAt === null) {
      return JgroupBankId.QR_SECONDS;
    }

    return Math.max(0, JgroupBankId.QR_SECONDS - Math.floor((this.now - this.qrStartedAt) / 1000));
  }

  // Only while the QR code waits to be scanned: then the person has their own time in the app.
  private get shouldRenderTimeLeft() {
    return this.showTimeLeft
      && this.shouldRenderQrImage
      && this.qrStartedAt !== null
      && JgroupBankId.WAITING_FOR_SCAN.includes(this.statusHintCode);
  }

  private get timeLeftText(): string {
    const seconds = this.secondsLeft;

    if (seconds === 0) {
      return this.t('qr-time-up');
    }

    return this.t(seconds === 1 ? 'qr-time-left-one' : 'qr-time-left').replace('{seconds}', String(seconds));
  }

  private startTicker() {
    if (this.ticker === undefined && this.showTimeLeft) {
      this.now = Date.now();
      this.ticker = window.setInterval(() => {
        this.now = Date.now();

        if (this.secondsLeft === 0) {
          this.stopTicker();
        }
      }, 1000);
    }
  }

  private stopTicker() {
    window.clearInterval(this.ticker);
    this.ticker = undefined;
  }

  disconnectedCallback() {
    this.stopTicker();
  }

  private get shouldRenderQrImage() {
    return (
      this.isInProgress &&
      this.flowType === 'qr' &&
      this.qrCodeImageUrl !== null
    );
  }

  // The app flow never polls collect-url until the visitor returns from
  // the native app (see handleVisibilityChange), so statusHintCode - the
  // only other thing that renders anything for the app flow, via the
  // Alert below - stays null the entire time the visitor is away. Without
  // this, the widget renders nothing at all for that whole stretch.
  private get shouldRenderAppInProgressMessage() {
    return (
      this.isInProgress &&
      this.flowType === 'app' &&
      this.statusHintCode === null
    );
  }

  private get shouldRenderStatusHint() {
    return this.statusHintCode !== null && this.isInProgress !== null;
  }

  /**
   * The flow's own text for the hint code, else the code's, else BankID's
   * generic one for the status: BankID adds hint codes without notice and
   * asks for RFA21 while pending and RFA22 when failed - never the key.
   */
  private get statusHintMessage() {
    const generic = this.status === 'pending' ? 'hintcode-pending' : 'hintcode-unknown';
    const code = this.statusHintCode ?? '';

    if (code === '') {
      return this.t(generic);
    }

    const own = [`hintcode-${this.flowType}-${code}`, `hintcode-${code}`];

    // translate() answers with the first key itself when it has none of them.
    return this.failureMessage !== null && this.t(...own) === own[0]
      ? this.failureMessage
      : this.t(...own, generic);
  }

  private get shouldRenderStartButtons() {
    return (
      !this.isInProgress &&
      this.status !== 'complete' &&
      this.statusHintCode === null
    );
  }

  /** Actions */
  private startOnAnotherDevice() {
    this.isStartingOnAnotherDevice = true;
    this.flowType = 'qr';
    this.init();
  }

  private setFlowTypeBasedOnDevice() {
    const { isMobileOrTablet } = useDevice();
    this.isMobileOrTablet = isMobileOrTablet;
    this.flowType = isMobileOrTablet ? 'app' : 'qr';
  }

  private validateProps() {
    try {
      this.validateType(this.type);
      this.validateSignUrl(this.signUrl);
      this.validateAuthUrl(this.authUrl);
      this.validateCollectUrl(this.collectUrl);
      this.validateCancelUrl(this.cancelUrl);
    } catch (error: any) {
      this.propsValid = false;
      this.propsValidationErrorMessage = error.message;
      console.error(error);
    }
  }

  private throwError(message: string) {
    throw new Error(`${this.TAG} ${message}`);
  }

  private async init() {
    const url = this.type === 'auth' ? this.authUrl : this.signUrl;
    this.isStarting = true;

    const { data: transaction, failure } = await this.post(url);

    if (failure !== null) {
      console.error(`${this.TAG} Failed starting '${this.type}' transaction`);
      await this.fail(failure);
      return;
    }

    this.started.emit({ flowType: this.flowType });
    window.history.pushState({ triggeredByUser: true }, '', null);
    await this.handleInitComplete(transaction);
  }

  private async handleInitComplete({
    autoStartToken,
    transactionId,
  }: {
    autoStartToken: string;
    transactionId: string;
  }) {
    this.currentTransactionId = transactionId;
    this.isInProgress = true;
    this.rememberTransaction(transactionId);
    if (this.flowType === 'qr') {
      this.qrStartedAt = Date.now();
      this.startTicker();
      this.isStarting = false;
      await this.pollCollect(transactionId);
    } else if (this.flowType === 'app') {
      const returnUrl = this.createReturnUrl();
      window.location.href = `https://app.bankid.com/?autostarttoken=${autoStartToken}&redirect=${returnUrl}`;
    }
  }

  private async pollCollect(transactionId: string | null = null) {
    if (this.isPolling || !this.isInProgress) return;

    this.isPolling = true;
    let lostPolls = 0;
    let hasBeenAnswered = false;

    while (this.isPolling && !this.isCancelling) {
      const { data: response, failure } = await this.post(this.collectUrl);

      // Cancelled, and perhaps started again, while waiting for this answer.
      if (!this.isPolling || this.currentTransactionId !== transactionId) break;

      if (failure !== null) {
        if (failure.isConnectionLost && ++lostPolls < JgroupBankId.MAX_LOST_POLLS) {
          await this.delay(1000);
          continue;
        }

        // After a reload the server may have dropped the order long ago: nothing has gone wrong
        // for the person, who can simply start again.
        if (this.isResumed && !hasBeenAnswered && !failure.isConnectionLost) {
          await this.reset(true);
          break;
        }

        await this.fail(failure);
        break;
      }

      lostPolls = 0;
      hasBeenAnswered = true;

      if (transactionId && response.transactionId !== transactionId) {
        console.error(`${this.TAG} transactionId mismatch`);
        this.isPolling = false;
        // A resumed transaction that is no longer the server's current one is only forgotten:
        // cancelling would stop whatever the server is doing now (another tab's order, say).
        await this.reset(this.isResumed);
        break;
      }

      if (this.flowType === 'qr') {
        this.qrCodeImageUrl = await getQrCodeImageUrl(response.qrCode);
      }

      this.statusHintCode = response.hintCode;
      this.status = response.status;

      switch (response.status) {
        case 'pending':
          await this.delay(1000);
          break;

        case 'failed':
          this.forgetTransaction();
          this.isPolling = false;
          this.isInProgress = false;
          this.isStarting = false;
          break;

        case 'complete':
          this.forgetTransaction();
          this.isPolling = false;
          this.isInProgress = false;
          this.isStarting = false;
          this.status = null;
          this.statusHintCode = null;
          window.location.hash = '';
          this.completed.emit(response);
          break;

        default:
          console.warn(
            `${this.TAG} pollCollect returned unknown status '${response.status}'`,
          );
          this.isPolling = false;
          break;
      }
    }
  }

  /**
   * A request that got no usable answer ends the flow as a failed order does: with the reason
   * and a "try again" button, instead of silently going back to the start button.
   */
  private async fail(failure: RequestFailure) {
    this.stopTicker();
    this.isPolling = false;

    // The order may still be open at BankID, where nobody is waiting for it any more.
    if (this.isInProgress) {
      await this.post(this.cancelUrl);
    }

    this.forgetTransaction();
    this.isInProgress = false;
    this.isStarting = false;
    this.failureMessage = failure.message;
    this.status = 'failed';
    this.statusHintCode = failure.code ?? 'unknown';
    this.isFailureReported = true;
    this.cancelled.emit({ error: this.statusHintCode, message: this.statusHintMessage });
  }

  private async cancel() {
    if (this.isCancelling || !this.isInProgress) return;

    this.isCancelling = true;
    this.isPolling = false;

    try {
      await this.post(this.cancelUrl);
    } finally {
      this.isCancelling = false;
      await this.reset(true); // skip the cancel request inside reset
    }
  }

  private async reset(skipCancel = false) {
    this.stopTicker();
    this.qrStartedAt = null;
    if (this.isInProgress && !skipCancel) {
      this.isCancelling = true;
      await this.post(this.cancelUrl);
    }

    this.forgetTransaction();
    this.isResumed = false;
    window.history.pushState({}, '', null);
    this.isInProgress = false;
    this.isStarting = false;
    this.isStartingOnAnotherDevice = false;
    this.isCancelling = false;
    this.statusHintCode = null;
    this.status = null;
    this.failureMessage = null;
    this.qrCodeImageUrl = null;
    this.setFlowTypeBasedOnDevice();
    this.isPolling = false;

    // "Try again" after a failure the page was told about when it happened.
    if (this.isFailureReported) {
      this.isFailureReported = false;
      return;
    }

    // Every caller of reset() - the explicit cancel button, the Alert's
    // own "try again" after a failure, a dropped/mismatched poll response
    // - represents the same observable transition back to idle. Emitting
    // it here once, rather than only from cancel() as before, means a
    // consuming app's own "is a BankID attempt in progress" state (e.g.
    // hiding an alternate login form while this widget is active) gets a
    // signal to reset too, regardless of which path got the widget back
    // to idle. Previously only the explicit cancel button fired this -
    // "try again" silently reset the widget's own state with no signal at
    // all, leaving a consuming app's "ongoing" flag stuck true forever.
    this.cancelled.emit();
  }

  /** Remembering a started transaction across a reload (the `resume` prop) */
  private get resumeStorageKey() {
    return `jgroup-bank-id:${this.type}:${this.collectUrl}`;
  }

  private rememberTransaction(transactionId: string) {
    if (!this.resume) return;

    try {
      window.sessionStorage.setItem(
        this.resumeStorageKey,
        JSON.stringify({ transactionId, flowType: this.flowType, startedAt: Date.now() }),
      );
    } catch {
      // Storage unavailable (private mode, quota): a reload then starts afresh, as without `resume`.
    }
  }

  private rememberedTransaction(): { transactionId: string; flowType: 'app' | 'qr'; startedAt: number } | null {
    try {
      const remembered = JSON.parse(window.sessionStorage.getItem(this.resumeStorageKey) ?? 'null');

      if (
        typeof remembered?.transactionId !== 'string' ||
        (remembered.flowType !== 'app' && remembered.flowType !== 'qr') ||
        typeof remembered.startedAt !== 'number' ||
        Date.now() - remembered.startedAt > JgroupBankId.RESUME_MAX_AGE_MS
      ) {
        this.forgetTransaction();
        return null;
      }

      return { transactionId: remembered.transactionId, flowType: remembered.flowType, startedAt: remembered.startedAt };
    } catch {
      return null;
    }
  }

  private forgetTransaction() {
    try {
      window.sessionStorage.removeItem(this.resumeStorageKey);
    } catch {
      // Nothing to forget.
    }
  }

  private createReturnUrl() {
    const device = useDevice();
    const { protocol, host, pathname, search } = window.location;

    // Rebuild URL without any hash
    const baseUrl = `${protocol}//${host}${pathname}${search}`;

    // Device-specific deep links
    if (device.isChromeOnAppleDevice || device.isChromeOnAndroidMobile)
      return encodeURIComponent('googlechrome://');
    if (device.isFirefoxOnAppleDevice) return encodeURIComponent('firefox://');
    if (device.isOperaTouchOnAppleDevice)
      return encodeURIComponent(
        `${baseUrl.replace('http', 'touch-http')}#initiated=true`,
      );

    // Default return URL with clean hash
    return encodeURIComponent(`${baseUrl}#initiated=true`);
  }

  private async post(url: string): Promise<Answer> {
    try {
      const response = this.authorization
        ? await this.axios.post(url, undefined, {
            headers: { Authorization: this.authorization },
          })
        : await this.axios.post(url);

      // laravel-bank-id 1.x answers a failure with an empty 200.
      return response.data
        ? { data: response.data, failure: null }
        : { data: null, failure: { code: null, message: null, isConnectionLost: false } };
    } catch (error: any) {
      console.error(`${this.TAG} request failed`, error);

      return { data: null, failure: this.readFailure(error) };
    }
  }

  /**
   * The message is only trusted together with an error code: without one it is the framework's
   * own ("Server Error", "CSRF token mismatch."), which says nothing to the person.
   */
  private readFailure(error: any): RequestFailure {
    const code = error?.response?.data?.error;
    const message = error?.response?.data?.message;
    const hasCode = typeof code === 'string' && code !== '';

    return {
      code: hasCode ? code : null,
      message: hasCode && typeof message === 'string' && message !== '' ? message : null,
      isConnectionLost: error?.response === undefined,
    };
  }

  private delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
