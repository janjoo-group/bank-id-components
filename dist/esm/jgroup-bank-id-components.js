import { p as promiseResolve, b as bootstrapLazy } from './index-d6831cdb.js';
export { s as setNonce } from './index-d6831cdb.js';

/*
 Stencil Client Patch Browser v4.11.0 | MIT Licensed | https://stenciljs.com
 */
const patchBrowser = () => {
    const importMeta = import.meta.url;
    const opts = {};
    if (importMeta !== '') {
        opts.resourcesUrl = new URL('.', importMeta).href;
    }
    return promiseResolve(opts);
};

patchBrowser().then(options => {
  return bootstrapLazy([["jgroup-bank-id",[[1,"jgroup-bank-id",{"type":[1],"signUrl":[1,"sign-url"],"authUrl":[1,"auth-url"],"collectUrl":[1,"collect-url"],"cancelUrl":[1,"cancel-url"],"autoStartSingleOption":[4,"auto-start-single-option"],"darkTheme":[4,"dark-theme"],"rounded":[1],"block":[4],"language":[1],"authorization":[1],"resume":[4],"showTimeLeft":[4,"show-time-left"],"flowType":[32],"isMobileOrTablet":[32],"isStarting":[32],"isStartingOnAnotherDevice":[32],"isInProgress":[32],"isCancelling":[32],"statusHintCode":[32],"status":[32],"failureMessage":[32],"qrCodeImageUrl":[32],"qrStartedAt":[32],"now":[32]},[[4,"visibilitychange","handleVisibilityChange"]],{"type":["validateType"],"signUrl":["validateSignUrl"],"authUrl":["validateAuthUrl"],"collectUrl":["validateCollectUrl"],"cancelUrl":["validateCancelUrl"]}]]],["jgroup-bank-id-button",[[1,"jgroup-bank-id-button",{"label":[1],"loading":[4],"darkTheme":[4,"dark-theme"],"rounded":[1]}]]]], options);
});

//# sourceMappingURL=jgroup-bank-id-components.js.map