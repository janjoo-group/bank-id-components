import { EventEmitter } from '../../stencil-public-runtime';
export declare class JgroupBankId {
    /** Events */
    /** Fired when an attempt is over without a result: the cancel button, "try again" after an order that failed, or at once when the backend could not answer - detail is then { error, message }, the code and the text the widget shows. Use it to reset any "a BankID attempt is in progress" state a consuming app keeps of its own. */
    cancelled: EventEmitter;
    /** Fired once collect() resolves with a terminal 'complete' status - detail carries the raw collect response, success or business-logic error. */
    completed: EventEmitter;
    /** Fired once the initial auth/sign request has succeeded and a transaction is under way - detail carries { flowType }, so consumers can tell the same-device app hand-off (flowType: 'app', which then shows nothing of its own until the visitor returns) apart from the qr flow's own continuously-updating UI. */
    started: EventEmitter;
    /** Props */
    /** Whether this widget performs an authentication or a signing flow. */
    readonly type: 'auth' | 'sign';
    /** Endpoint that starts a signing transaction - required when type is 'sign'. */
    readonly signUrl: string;
    /** Endpoint that starts an authentication transaction - required when type is 'auth'. */
    readonly authUrl: string;
    /** Endpoint polled for the transaction's current status. */
    readonly collectUrl: string;
    /** Endpoint called to cancel an in-progress transaction. */
    readonly cancelUrl: string;
    /** Auto-starts the flow immediately on mount, skipping the start button - desktop (qr flow) only. */
    readonly autoStartSingleOption = false;
    /** Renders the widget with its dark color scheme. */
    readonly darkTheme = false;
    /** Corner style for the start button and its BankID badge: 'full' (the default) is a pill/circle, 'md' is still visibly rounded (rounded-xl/rounded-lg) but not a full pill/circle. */
    readonly rounded: 'full' | 'md';
    /** Stretches the start buttons to the full width of the container, like a consuming app's own full-width buttons, instead of the width of their text. */
    readonly block = false;
    /** UI language for all widget copy. */
    readonly language: 'sv' | 'en';
    /** Sent as the Authorization header (e.g. "Bearer <token>") with every request to the auth/sign/collect/cancel endpoints, for backends that authenticate the widget with a token instead of a session cookie (for example inside an iframe, where third-party cookies are blocked). */
    readonly authorization?: string;
    /** Remembers a started transaction in this tab (sessionStorage) and resumes it after a page reload - polling the same transaction instead of starting a new one. Off by default. */
    readonly resume = false;
    /** Under the QR code, how long is left to scan it: a countdown and a bar. Off with show-time-left="false". */
    readonly showTimeLeft = true;
    /** Watchers for prop validation */
    validateType(newValue: string): void;
    validateSignUrl(newValue: string): void;
    validateAuthUrl(newValue: string): void;
    validateCollectUrl(newValue: string): void;
    validateCancelUrl(newValue: string): void;
    /** Visibility change listener */
    handleVisibilityChange(): void;
    /** State */
    flowType: 'app' | 'qr';
    isMobileOrTablet: boolean;
    isStarting: boolean;
    isStartingOnAnotherDevice: boolean;
    isInProgress: boolean;
    isCancelling: boolean;
    statusHintCode: string | null;
    status: string | null;
    failureMessage: string | null;
    qrCodeImageUrl: string | null;
    qrStartedAt: number | null;
    now: number;
    /** Internal */
    private axios;
    private TAG;
    private propsValid;
    private propsValidationErrorMessage;
    private isPolling;
    private isFailureReported;
    private currentTransactionId;
    private isResumed;
    private static readonly RESUME_MAX_AGE_MS;
    private static readonly QR_SECONDS;
    private static readonly WAITING_FOR_SCAN;
    private static readonly MAX_LOST_POLLS;
    private ticker;
    private t;
    /** Lifecycle */
    componentWillLoad(): void;
    /** UI Rendering */
    render(): any;
    /** Computed */
    private get shouldRenderCancelButton();
    private get secondsLeft();
    private get shouldRenderTimeLeft();
    private get timeLeftText();
    private startTicker;
    private stopTicker;
    disconnectedCallback(): void;
    private get shouldRenderQrImage();
    private get shouldRenderAppInProgressMessage();
    private get shouldRenderStatusHint();
    /**
     * The flow's own text for the hint code, else the code's, else BankID's
     * generic one for the status: BankID adds hint codes without notice and
     * asks for RFA21 while pending and RFA22 when failed - never the key.
     */
    private get statusHintMessage();
    private get shouldRenderStartButtons();
    /** Actions */
    private startOnAnotherDevice;
    private setFlowTypeBasedOnDevice;
    private validateProps;
    private throwError;
    private init;
    private handleInitComplete;
    private pollCollect;
    /**
     * A request that got no usable answer ends the flow as a failed order does: with the reason
     * and a "try again" button, instead of silently going back to the start button.
     */
    private fail;
    private cancel;
    private reset;
    /** Remembering a started transaction across a reload (the `resume` prop) */
    private get resumeStorageKey();
    private rememberTransaction;
    private rememberedTransaction;
    private forgetTransaction;
    private createReturnUrl;
    private post;
    /**
     * The message is only trusted together with an error code: without one it is the framework's
     * own ("Server Error", "CSRF token mismatch."), which says nothing to the person.
     */
    private readFailure;
    private delay;
}
