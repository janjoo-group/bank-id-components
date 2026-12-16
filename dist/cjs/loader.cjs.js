'use strict';

Object.defineProperty(exports, '__esModule', { value: true });

const index = require('./index-53f99675.js');
const appGlobals = require('./app-globals-3a1e7e63.js');

const defineCustomElements = (win, options) => {
  if (typeof window === 'undefined') return undefined;
  appGlobals.globalScripts();
  return index.bootstrapLazy([["jgroup-bank-id.cjs",[[1,"jgroup-bank-id",{"type":[1],"signUrl":[1,"sign-url"],"authUrl":[1,"auth-url"],"collectUrl":[1,"collect-url"],"cancelUrl":[1,"cancel-url"],"autoStartSingleOption":[4,"auto-start-single-option"],"darkTheme":[4,"dark-theme"],"rounded":[1],"block":[4],"language":[1],"authorization":[1],"resume":[4],"showTimeLeft":[4,"show-time-left"],"flowType":[32],"isMobileOrTablet":[32],"isStarting":[32],"isStartingOnAnotherDevice":[32],"isInProgress":[32],"isCancelling":[32],"statusHintCode":[32],"status":[32],"failureMessage":[32],"qrCodeImageUrl":[32],"qrStartedAt":[32],"now":[32]},[[4,"visibilitychange","handleVisibilityChange"]],{"type":["validateType"],"signUrl":["validateSignUrl"],"authUrl":["validateAuthUrl"],"collectUrl":["validateCollectUrl"],"cancelUrl":["validateCancelUrl"]}]]],["jgroup-bank-id-button.cjs",[[1,"jgroup-bank-id-button",{"label":[1],"loading":[4],"darkTheme":[4,"dark-theme"],"rounded":[1]}]]]], options);
};

exports.setNonce = index.setNonce;
exports.defineCustomElements = defineCustomElements;

//# sourceMappingURL=loader.cjs.js.map