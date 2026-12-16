import { Host, h, } from "@stencil/core";
import { getQrCodeImageUrl, useDevice, getHashParams, } from "./../../utils/utils";
import { registerInterFont } from "./../../utils/interFont";
import { createTranslateFunction } from "./localization";
import { Alert, StartButton, CancelButton } from "./components";
import axios from "axios";
export class JgroupBankId {
    constructor() {
        /** Internal */
        this.axios = axios.create({ withCredentials: true, withXSRFToken: true });
        this.TAG = '[jgroup-bank-id]';
        this.propsValid = true;
        this.propsValidationErrorMessage = null;
        this.isPolling = false;
        // Set while a failure that `cancelled` has already been fired for is shown.
        this.isFailureReported = false;
        this.currentTransactionId = null;
        // Set when this load picked up a transaction started before a reload (`resume`).
        this.isResumed = false;
        this.type = undefined;
        this.signUrl = undefined;
        this.authUrl = undefined;
        this.collectUrl = undefined;
        this.cancelUrl = undefined;
        this.autoStartSingleOption = false;
        this.darkTheme = false;
        this.rounded = 'full';
        this.block = false;
        this.language = 'sv';
        this.authorization = undefined;
        this.resume = false;
        this.showTimeLeft = true;
        this.flowType = undefined;
        this.isMobileOrTablet = false;
        this.isStarting = false;
        this.isStartingOnAnotherDevice = false;
        this.isInProgress = false;
        this.isCancelling = false;
        this.statusHintCode = null;
        this.status = null;
        this.failureMessage = null;
        this.qrCodeImageUrl = null;
        this.qrStartedAt = null;
        this.now = Date.now();
    }
    /** Watchers for prop validation */
    validateType(newValue) {
        if (!['auth', 'sign'].includes(newValue)) {
            this.throwError('The `type` attribute is required and must be either `auth` or `sign`.');
        }
    }
    validateSignUrl(newValue) {
        if (this.type === 'sign' && newValue === undefined) {
            this.throwError('The `sign-url` attribute is required when `type` is set to `sign`.');
        }
    }
    validateAuthUrl(newValue) {
        if (this.type === 'auth' && newValue === undefined) {
            this.throwError('The `auth-url` attribute is required when `type` is set to `auth`.');
        }
    }
    validateCollectUrl(newValue) {
        if (newValue === undefined) {
            this.throwError('The `collect-url` attribute is required.');
        }
    }
    validateCancelUrl(newValue) {
        if (newValue === undefined) {
            this.throwError('The `cancel-url` attribute is required.');
        }
    }
    /** Visibility change listener */
    handleVisibilityChange() {
        var _a;
        if (document.visibilityState === 'hidden')
            return;
        const hashParams = getHashParams(location.hash);
        const userStarted = ((_a = window.history.state) === null || _a === void 0 ? void 0 : _a.triggeredByUser) === true;
        const flowInitiated = hashParams.initiated !== undefined;
        // Only resume polling if the flow was genuinely started
        if (this.isInProgress &&
            !this.isPolling &&
            this.currentTransactionId &&
            (flowInitiated || userStarted || this.isResumed)) {
            this.pollCollect(this.currentTransactionId);
        }
    }
    // Not `translate`: in the custom-elements build this class is the element,
    // and HTMLElement.translate reflects to an attribute. Reads `language` per
    // call, since it is set after the constructor has run.
    t(...keys) {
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
        if (this.autoStartSingleOption &&
            !this.isMobileOrTablet &&
            this.flowType === 'qr') {
            setTimeout(() => this.init(), 0);
        }
    }
    /** UI Rendering */
    render() {
        var _a;
        if (!this.propsValid) {
            return (h("p", { role: 'alert' }, this.propsValidationErrorMessage));
        }
        return (
        // data-theme picks the scheme's colors in jgroup-bank-id.css.
        h(Host, { "data-theme": this.darkTheme ? 'dark' : 'light' }, this.shouldRenderStartButtons && (
        // A grid, not flex - a grid's single implicit column auto-sizes
        // to its widest row (justify-items defaults to stretch), so both
        // buttons match the wider one's own natural content width
        // exactly, whichever that is - robust across languages/
        // translations rather than a number tuned for one piece of text.
        // With block, the column is the container's full width instead.
        h("div", { class: this.block ? 'grid' : 'grid justify-center' }, h(StartButton, { isOutlined: false, block: this.block, rounded: this.rounded, onClick: this.init, isLoading: this.isStarting && !this.isStartingOnAnotherDevice, text: this.flowType === 'qr' && !this.isStartingOnAnotherDevice
                ? this.t('start-qr')
                : this.t('start-app') }), this.isMobileOrTablet && (h("div", { class: 'mt-4' }, h(StartButton, { isOutlined: true, rounded: this.rounded, onClick: this.startOnAnotherDevice, isLoading: this.isStarting && this.isStartingOnAnotherDevice, text: this.t('start-qr-another-device') }))))), this.shouldRenderStatusHint && (h(Alert, { message: this.statusHintMessage, type: this.status === 'failed' ? 'error' : 'info', tryAgainButtonText: this.t('try-again'), onTryAgainButtonClick: this.reset, darkTheme: this.darkTheme })), this.shouldRenderQrImage && (h("div", { class: 'w-fit mx-auto mb-4 p-3 rounded-xl animate-fade border bg-[color:var(--jbid-qr-background)] border-[color:var(--jbid-qr-border)]' }, h("img", { src: (_a = this.qrCodeImageUrl) !== null && _a !== void 0 ? _a : undefined, alt: this.t('qr-code-alt'), class: 'block rounded-lg' }))), this.shouldRenderTimeLeft && (h("div", { class: 'w-full max-w-[220px] mx-auto mb-4 animate-fade', "data-test-id": 'time-left' }, h("div", { class: 'h-1.5 rounded-full overflow-hidden bg-[color:var(--jbid-progress-track)]', role: 'progressbar', "aria-label": this.timeLeftText, "aria-valuemin": 0, "aria-valuemax": JgroupBankId.QR_SECONDS, "aria-valuenow": this.secondsLeft }, h("div", { class: 'h-full rounded-full bg-[color:var(--jbid-progress-bar)] transition-[width] duration-1000 ease-linear motion-reduce:transition-none', style: { width: `${(this.secondsLeft / JgroupBankId.QR_SECONDS) * 100}%` } })), h("p", { class: 'mt-2 text-center text-sm text-[color:var(--jbid-muted-text)]' }, this.timeLeftText))), this.shouldRenderAppInProgressMessage && (h("p", { "data-test-id": 'app-in-progress-message', "aria-live": 'polite', class: 'text-center animate-fade' }, this.t('app-in-progress'))), this.shouldRenderCancelButton && (h("p", { class: 'text-center animate-fade' }, h(CancelButton, { onClick: this.cancel, text: this.t('cancel'), isLoading: this.isCancelling })))));
    }
    /** Computed */
    get shouldRenderCancelButton() {
        return this.flowType === 'qr' && (this.isInProgress || this.isCancelling);
    }
    get secondsLeft() {
        if (this.qrStartedAt === null) {
            return JgroupBankId.QR_SECONDS;
        }
        return Math.max(0, JgroupBankId.QR_SECONDS - Math.floor((this.now - this.qrStartedAt) / 1000));
    }
    // Only while the QR code waits to be scanned: then the person has their own time in the app.
    get shouldRenderTimeLeft() {
        return this.showTimeLeft
            && this.shouldRenderQrImage
            && this.qrStartedAt !== null
            && JgroupBankId.WAITING_FOR_SCAN.includes(this.statusHintCode);
    }
    get timeLeftText() {
        const seconds = this.secondsLeft;
        if (seconds === 0) {
            return this.t('qr-time-up');
        }
        return this.t(seconds === 1 ? 'qr-time-left-one' : 'qr-time-left').replace('{seconds}', String(seconds));
    }
    startTicker() {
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
    stopTicker() {
        window.clearInterval(this.ticker);
        this.ticker = undefined;
    }
    disconnectedCallback() {
        this.stopTicker();
    }
    get shouldRenderQrImage() {
        return (this.isInProgress &&
            this.flowType === 'qr' &&
            this.qrCodeImageUrl !== null);
    }
    // The app flow never polls collect-url until the visitor returns from
    // the native app (see handleVisibilityChange), so statusHintCode - the
    // only other thing that renders anything for the app flow, via the
    // Alert below - stays null the entire time the visitor is away. Without
    // this, the widget renders nothing at all for that whole stretch.
    get shouldRenderAppInProgressMessage() {
        return (this.isInProgress &&
            this.flowType === 'app' &&
            this.statusHintCode === null);
    }
    get shouldRenderStatusHint() {
        return this.statusHintCode !== null && this.isInProgress !== null;
    }
    /**
     * The flow's own text for the hint code, else the code's, else BankID's
     * generic one for the status: BankID adds hint codes without notice and
     * asks for RFA21 while pending and RFA22 when failed - never the key.
     */
    get statusHintMessage() {
        var _a;
        const generic = this.status === 'pending' ? 'hintcode-pending' : 'hintcode-unknown';
        const code = (_a = this.statusHintCode) !== null && _a !== void 0 ? _a : '';
        if (code === '') {
            return this.t(generic);
        }
        const own = [`hintcode-${this.flowType}-${code}`, `hintcode-${code}`];
        // translate() answers with the first key itself when it has none of them.
        return this.failureMessage !== null && this.t(...own) === own[0]
            ? this.failureMessage
            : this.t(...own, generic);
    }
    get shouldRenderStartButtons() {
        return (!this.isInProgress &&
            this.status !== 'complete' &&
            this.statusHintCode === null);
    }
    /** Actions */
    startOnAnotherDevice() {
        this.isStartingOnAnotherDevice = true;
        this.flowType = 'qr';
        this.init();
    }
    setFlowTypeBasedOnDevice() {
        const { isMobileOrTablet } = useDevice();
        this.isMobileOrTablet = isMobileOrTablet;
        this.flowType = isMobileOrTablet ? 'app' : 'qr';
    }
    validateProps() {
        try {
            this.validateType(this.type);
            this.validateSignUrl(this.signUrl);
            this.validateAuthUrl(this.authUrl);
            this.validateCollectUrl(this.collectUrl);
            this.validateCancelUrl(this.cancelUrl);
        }
        catch (error) {
            this.propsValid = false;
            this.propsValidationErrorMessage = error.message;
            console.error(error);
        }
    }
    throwError(message) {
        throw new Error(`${this.TAG} ${message}`);
    }
    async init() {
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
    async handleInitComplete({ autoStartToken, transactionId, }) {
        this.currentTransactionId = transactionId;
        this.isInProgress = true;
        this.rememberTransaction(transactionId);
        if (this.flowType === 'qr') {
            this.qrStartedAt = Date.now();
            this.startTicker();
            this.isStarting = false;
            await this.pollCollect(transactionId);
        }
        else if (this.flowType === 'app') {
            const returnUrl = this.createReturnUrl();
            window.location.href = `https://app.bankid.com/?autostarttoken=${autoStartToken}&redirect=${returnUrl}`;
        }
    }
    async pollCollect(transactionId = null) {
        if (this.isPolling || !this.isInProgress)
            return;
        this.isPolling = true;
        let lostPolls = 0;
        let hasBeenAnswered = false;
        while (this.isPolling && !this.isCancelling) {
            const { data: response, failure } = await this.post(this.collectUrl);
            // Cancelled, and perhaps started again, while waiting for this answer.
            if (!this.isPolling || this.currentTransactionId !== transactionId)
                break;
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
                    console.warn(`${this.TAG} pollCollect returned unknown status '${response.status}'`);
                    this.isPolling = false;
                    break;
            }
        }
    }
    /**
     * A request that got no usable answer ends the flow as a failed order does: with the reason
     * and a "try again" button, instead of silently going back to the start button.
     */
    async fail(failure) {
        var _a;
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
        this.statusHintCode = (_a = failure.code) !== null && _a !== void 0 ? _a : 'unknown';
        this.isFailureReported = true;
        this.cancelled.emit({ error: this.statusHintCode, message: this.statusHintMessage });
    }
    async cancel() {
        if (this.isCancelling || !this.isInProgress)
            return;
        this.isCancelling = true;
        this.isPolling = false;
        try {
            await this.post(this.cancelUrl);
        }
        finally {
            this.isCancelling = false;
            await this.reset(true); // skip the cancel request inside reset
        }
    }
    async reset(skipCancel = false) {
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
    get resumeStorageKey() {
        return `jgroup-bank-id:${this.type}:${this.collectUrl}`;
    }
    rememberTransaction(transactionId) {
        if (!this.resume)
            return;
        try {
            window.sessionStorage.setItem(this.resumeStorageKey, JSON.stringify({ transactionId, flowType: this.flowType, startedAt: Date.now() }));
        }
        catch (_a) {
            // Storage unavailable (private mode, quota): a reload then starts afresh, as without `resume`.
        }
    }
    rememberedTransaction() {
        var _a;
        try {
            const remembered = JSON.parse((_a = window.sessionStorage.getItem(this.resumeStorageKey)) !== null && _a !== void 0 ? _a : 'null');
            if (typeof (remembered === null || remembered === void 0 ? void 0 : remembered.transactionId) !== 'string' ||
                (remembered.flowType !== 'app' && remembered.flowType !== 'qr') ||
                typeof remembered.startedAt !== 'number' ||
                Date.now() - remembered.startedAt > JgroupBankId.RESUME_MAX_AGE_MS) {
                this.forgetTransaction();
                return null;
            }
            return { transactionId: remembered.transactionId, flowType: remembered.flowType, startedAt: remembered.startedAt };
        }
        catch (_b) {
            return null;
        }
    }
    forgetTransaction() {
        try {
            window.sessionStorage.removeItem(this.resumeStorageKey);
        }
        catch (_a) {
            // Nothing to forget.
        }
    }
    createReturnUrl() {
        const device = useDevice();
        const { protocol, host, pathname, search } = window.location;
        // Rebuild URL without any hash
        const baseUrl = `${protocol}//${host}${pathname}${search}`;
        // Device-specific deep links
        if (device.isChromeOnAppleDevice || device.isChromeOnAndroidMobile)
            return encodeURIComponent('googlechrome://');
        if (device.isFirefoxOnAppleDevice)
            return encodeURIComponent('firefox://');
        if (device.isOperaTouchOnAppleDevice)
            return encodeURIComponent(`${baseUrl.replace('http', 'touch-http')}#initiated=true`);
        // Default return URL with clean hash
        return encodeURIComponent(`${baseUrl}#initiated=true`);
    }
    async post(url) {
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
        }
        catch (error) {
            console.error(`${this.TAG} request failed`, error);
            return { data: null, failure: this.readFailure(error) };
        }
    }
    /**
     * The message is only trusted together with an error code: without one it is the framework's
     * own ("Server Error", "CSRF token mismatch."), which says nothing to the person.
     */
    readFailure(error) {
        var _a, _b, _c, _d;
        const code = (_b = (_a = error === null || error === void 0 ? void 0 : error.response) === null || _a === void 0 ? void 0 : _a.data) === null || _b === void 0 ? void 0 : _b.error;
        const message = (_d = (_c = error === null || error === void 0 ? void 0 : error.response) === null || _c === void 0 ? void 0 : _c.data) === null || _d === void 0 ? void 0 : _d.message;
        const hasCode = typeof code === 'string' && code !== '';
        return {
            code: hasCode ? code : null,
            message: hasCode && typeof message === 'string' && message !== '' ? message : null,
            isConnectionLost: (error === null || error === void 0 ? void 0 : error.response) === undefined,
        };
    }
    delay(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
    static get is() { return "jgroup-bank-id"; }
    static get encapsulation() { return "shadow"; }
    static get originalStyleUrls() {
        return {
            "$": ["jgroup-bank-id.css"]
        };
    }
    static get styleUrls() {
        return {
            "$": ["jgroup-bank-id.css"]
        };
    }
    static get assetsDirs() { return ["./../assets"]; }
    static get properties() {
        return {
            "type": {
                "type": "string",
                "mutable": false,
                "complexType": {
                    "original": "'auth' | 'sign'",
                    "resolved": "\"auth\" | \"sign\"",
                    "references": {}
                },
                "required": true,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "Whether this widget performs an authentication or a signing flow."
                },
                "attribute": "type",
                "reflect": false
            },
            "signUrl": {
                "type": "string",
                "mutable": false,
                "complexType": {
                    "original": "string",
                    "resolved": "string",
                    "references": {}
                },
                "required": true,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "Endpoint that starts a signing transaction - required when type is 'sign'."
                },
                "attribute": "sign-url",
                "reflect": false
            },
            "authUrl": {
                "type": "string",
                "mutable": false,
                "complexType": {
                    "original": "string",
                    "resolved": "string",
                    "references": {}
                },
                "required": true,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "Endpoint that starts an authentication transaction - required when type is 'auth'."
                },
                "attribute": "auth-url",
                "reflect": false
            },
            "collectUrl": {
                "type": "string",
                "mutable": false,
                "complexType": {
                    "original": "string",
                    "resolved": "string",
                    "references": {}
                },
                "required": true,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "Endpoint polled for the transaction's current status."
                },
                "attribute": "collect-url",
                "reflect": false
            },
            "cancelUrl": {
                "type": "string",
                "mutable": false,
                "complexType": {
                    "original": "string",
                    "resolved": "string",
                    "references": {}
                },
                "required": true,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "Endpoint called to cancel an in-progress transaction."
                },
                "attribute": "cancel-url",
                "reflect": false
            },
            "autoStartSingleOption": {
                "type": "boolean",
                "mutable": false,
                "complexType": {
                    "original": "false",
                    "resolved": "boolean",
                    "references": {}
                },
                "required": false,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "Auto-starts the flow immediately on mount, skipping the start button - desktop (qr flow) only."
                },
                "attribute": "auto-start-single-option",
                "reflect": false,
                "defaultValue": "false"
            },
            "darkTheme": {
                "type": "boolean",
                "mutable": false,
                "complexType": {
                    "original": "false",
                    "resolved": "boolean",
                    "references": {}
                },
                "required": false,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "Renders the widget with its dark color scheme."
                },
                "attribute": "dark-theme",
                "reflect": false,
                "defaultValue": "false"
            },
            "rounded": {
                "type": "string",
                "mutable": false,
                "complexType": {
                    "original": "'full' | 'md'",
                    "resolved": "\"full\" | \"md\"",
                    "references": {}
                },
                "required": false,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "Corner style for the start button and its BankID badge: 'full' (the default) is a pill/circle, 'md' is still visibly rounded (rounded-xl/rounded-lg) but not a full pill/circle."
                },
                "attribute": "rounded",
                "reflect": false,
                "defaultValue": "'full'"
            },
            "block": {
                "type": "boolean",
                "mutable": false,
                "complexType": {
                    "original": "false",
                    "resolved": "boolean",
                    "references": {}
                },
                "required": false,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "Stretches the start buttons to the full width of the container, like a consuming app's own full-width buttons, instead of the width of their text."
                },
                "attribute": "block",
                "reflect": false,
                "defaultValue": "false"
            },
            "language": {
                "type": "string",
                "mutable": false,
                "complexType": {
                    "original": "'sv' | 'en'",
                    "resolved": "\"en\" | \"sv\"",
                    "references": {}
                },
                "required": false,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "UI language for all widget copy."
                },
                "attribute": "language",
                "reflect": false,
                "defaultValue": "'sv'"
            },
            "authorization": {
                "type": "string",
                "mutable": false,
                "complexType": {
                    "original": "string",
                    "resolved": "string",
                    "references": {}
                },
                "required": false,
                "optional": true,
                "docs": {
                    "tags": [],
                    "text": "Sent as the Authorization header (e.g. \"Bearer <token>\") with every request to the auth/sign/collect/cancel endpoints, for backends that authenticate the widget with a token instead of a session cookie (for example inside an iframe, where third-party cookies are blocked)."
                },
                "attribute": "authorization",
                "reflect": false
            },
            "resume": {
                "type": "boolean",
                "mutable": false,
                "complexType": {
                    "original": "false",
                    "resolved": "boolean",
                    "references": {}
                },
                "required": false,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "Remembers a started transaction in this tab (sessionStorage) and resumes it after a page reload - polling the same transaction instead of starting a new one. Off by default."
                },
                "attribute": "resume",
                "reflect": false,
                "defaultValue": "false"
            },
            "showTimeLeft": {
                "type": "boolean",
                "mutable": false,
                "complexType": {
                    "original": "true",
                    "resolved": "boolean",
                    "references": {}
                },
                "required": false,
                "optional": false,
                "docs": {
                    "tags": [],
                    "text": "Under the QR code, how long is left to scan it: a countdown and a bar. Off with show-time-left=\"false\"."
                },
                "attribute": "show-time-left",
                "reflect": false,
                "defaultValue": "true"
            }
        };
    }
    static get states() {
        return {
            "flowType": {},
            "isMobileOrTablet": {},
            "isStarting": {},
            "isStartingOnAnotherDevice": {},
            "isInProgress": {},
            "isCancelling": {},
            "statusHintCode": {},
            "status": {},
            "failureMessage": {},
            "qrCodeImageUrl": {},
            "qrStartedAt": {},
            "now": {}
        };
    }
    static get events() {
        return [{
                "method": "cancelled",
                "name": "cancelled",
                "bubbles": true,
                "cancelable": true,
                "composed": true,
                "docs": {
                    "tags": [],
                    "text": "Fired when an attempt is over without a result: the cancel button, \"try again\" after an order that failed, or at once when the backend could not answer - detail is then { error, message }, the code and the text the widget shows. Use it to reset any \"a BankID attempt is in progress\" state a consuming app keeps of its own."
                },
                "complexType": {
                    "original": "any",
                    "resolved": "any",
                    "references": {}
                }
            }, {
                "method": "completed",
                "name": "completed",
                "bubbles": true,
                "cancelable": true,
                "composed": true,
                "docs": {
                    "tags": [],
                    "text": "Fired once collect() resolves with a terminal 'complete' status - detail carries the raw collect response, success or business-logic error."
                },
                "complexType": {
                    "original": "any",
                    "resolved": "any",
                    "references": {}
                }
            }, {
                "method": "started",
                "name": "started",
                "bubbles": true,
                "cancelable": true,
                "composed": true,
                "docs": {
                    "tags": [],
                    "text": "Fired once the initial auth/sign request has succeeded and a transaction is under way - detail carries { flowType }, so consumers can tell the same-device app hand-off (flowType: 'app', which then shows nothing of its own until the visitor returns) apart from the qr flow's own continuously-updating UI."
                },
                "complexType": {
                    "original": "any",
                    "resolved": "any",
                    "references": {}
                }
            }];
    }
    static get watchers() {
        return [{
                "propName": "type",
                "methodName": "validateType"
            }, {
                "propName": "signUrl",
                "methodName": "validateSignUrl"
            }, {
                "propName": "authUrl",
                "methodName": "validateAuthUrl"
            }, {
                "propName": "collectUrl",
                "methodName": "validateCollectUrl"
            }, {
                "propName": "cancelUrl",
                "methodName": "validateCancelUrl"
            }];
    }
    static get listeners() {
        return [{
                "name": "visibilitychange",
                "method": "handleVisibilityChange",
                "target": "document",
                "capture": false,
                "passive": false
            }];
    }
}
// A remembered transaction older than this is ignored: BankID orders expire well before it.
JgroupBankId.RESUME_MAX_AGE_MS = 10 * 60 * 1000;
// BankID's QR order must be scanned within 30 seconds of being created; after that it is gone.
JgroupBankId.QR_SECONDS = 30;
// Hint codes BankID sends before the QR code has been scanned; any other means it has been.
JgroupBankId.WAITING_FOR_SCAN = [null, 'outstandingTransaction', 'noClient'];
// Polls in a row that may get no answer at all before the order is given up: on a phone the
// connection often drops for a moment, while the person is in the BankID app.
JgroupBankId.MAX_LOST_POLLS = 5;
//# sourceMappingURL=jgroup-bank-id.js.map
