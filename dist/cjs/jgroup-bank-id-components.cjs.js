'use strict';

Object.defineProperty(exports, '__esModule', { value: true });

const index = require('./index-53f99675.js');
const appGlobals = require('./app-globals-3a1e7e63.js');

/*
 Stencil Client Patch Browser v4.11.0 | MIT Licensed | https://stenciljs.com
 */
const patchBrowser = () => {
    // NOTE!! This fn cannot use async/await!
    if (index.BUILD.isDev && !index.BUILD.isTesting) {
        index.consoleDevInfo('Running in development mode.');
    }
    if (index.BUILD.cloneNodeFix) {
        // opted-in to polyfill cloneNode() for slot polyfilled components
        patchCloneNodeFix(index.H.prototype);
    }
    const scriptElm = index.BUILD.scriptDataOpts
        ? Array.from(index.doc.querySelectorAll('script')).find((s) => new RegExp(`\/${index.NAMESPACE}(\\.esm)?\\.js($|\\?|#)`).test(s.src) ||
            s.getAttribute('data-stencil-namespace') === index.NAMESPACE)
        : null;
    const importMeta = (typeof document === 'undefined' ? new (require('u' + 'rl').URL)('file:' + __filename).href : (document.currentScript && document.currentScript.src || new URL('jgroup-bank-id-components.cjs.js', document.baseURI).href));
    const opts = index.BUILD.scriptDataOpts ? (scriptElm || {})['data-opts'] || {} : {};
    if (importMeta !== '') {
        opts.resourcesUrl = new URL('.', importMeta).href;
    }
    return index.promiseResolve(opts);
};
const patchCloneNodeFix = (HTMLElementPrototype) => {
    const nativeCloneNodeFn = HTMLElementPrototype.cloneNode;
    HTMLElementPrototype.cloneNode = function (deep) {
        if (this.nodeName === 'TEMPLATE') {
            return nativeCloneNodeFn.call(this, deep);
        }
        const clonedNode = nativeCloneNodeFn.call(this, false);
        const srcChildNodes = this.childNodes;
        if (deep) {
            for (let i = 0; i < srcChildNodes.length; i++) {
                // Node.ATTRIBUTE_NODE === 2, and checking because IE11
                if (srcChildNodes[i].nodeType !== 2) {
                    clonedNode.appendChild(srcChildNodes[i].cloneNode(true));
                }
            }
        }
        return clonedNode;
    };
};

patchBrowser().then(options => {
  appGlobals.globalScripts();
  return index.bootstrapLazy([["jgroup-bank-id.cjs",[[1,"jgroup-bank-id",{"type":[1],"signUrl":[1,"sign-url"],"authUrl":[1,"auth-url"],"collectUrl":[1,"collect-url"],"cancelUrl":[1,"cancel-url"],"autoStartSingleOption":[4,"auto-start-single-option"],"darkTheme":[4,"dark-theme"],"rounded":[1],"block":[4],"language":[1],"authorization":[1],"resume":[4],"showTimeLeft":[4,"show-time-left"],"flowType":[32],"isMobileOrTablet":[32],"isStarting":[32],"isStartingOnAnotherDevice":[32],"isInProgress":[32],"isCancelling":[32],"statusHintCode":[32],"status":[32],"failureMessage":[32],"qrCodeImageUrl":[32],"qrStartedAt":[32],"now":[32]},[[4,"visibilitychange","handleVisibilityChange"]],{"type":["validateType"],"signUrl":["validateSignUrl"],"authUrl":["validateAuthUrl"],"collectUrl":["validateCollectUrl"],"cancelUrl":["validateCancelUrl"]}]]],["jgroup-bank-id-button.cjs",[[1,"jgroup-bank-id-button",{"label":[1],"loading":[4],"darkTheme":[4,"dark-theme"],"rounded":[1]}]]]], options);
});

exports.setNonce = index.setNonce;

//# sourceMappingURL=jgroup-bank-id-components.cjs.js.map