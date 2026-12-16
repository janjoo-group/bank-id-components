# jgroup-bank-id



<!-- Auto Generated Below -->


## Properties

| Property                  | Attribute                  | Description                                                                                                                                                                                                                                                                      | Type               | Default     |
| ------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ----------- |
| `authUrl` _(required)_    | `auth-url`                 | Endpoint that starts an authentication transaction - required when type is 'auth'.                                                                                                                                                                                               | `string`           | `undefined` |
| `authorization`           | `authorization`            | Sent as the Authorization header (e.g. "Bearer <token>") with every request to the auth/sign/collect/cancel endpoints, for backends that authenticate the widget with a token instead of a session cookie (for example inside an iframe, where third-party cookies are blocked). | `string`           | `undefined` |
| `autoStartSingleOption`   | `auto-start-single-option` | Auto-starts the flow immediately on mount, skipping the start button - desktop (qr flow) only.                                                                                                                                                                                   | `boolean`          | `false`     |
| `block`                   | `block`                    | Stretches the start buttons to the full width of the container, like a consuming app's own full-width buttons, instead of the width of their text.                                                                                                                               | `boolean`          | `false`     |
| `cancelUrl` _(required)_  | `cancel-url`               | Endpoint called to cancel an in-progress transaction.                                                                                                                                                                                                                            | `string`           | `undefined` |
| `collectUrl` _(required)_ | `collect-url`              | Endpoint polled for the transaction's current status.                                                                                                                                                                                                                            | `string`           | `undefined` |
| `darkTheme`               | `dark-theme`               | Renders the widget with its dark color scheme.                                                                                                                                                                                                                                   | `boolean`          | `false`     |
| `language`                | `language`                 | UI language for all widget copy.                                                                                                                                                                                                                                                 | `"en" \| "sv"`     | `'sv'`      |
| `resume`                  | `resume`                   | Remembers a started transaction in this tab (sessionStorage) and resumes it after a page reload - polling the same transaction instead of starting a new one. Off by default.                                                                                                    | `boolean`          | `false`     |
| `rounded`                 | `rounded`                  | Corner style for the start button and its BankID badge: 'full' (the default) is a pill/circle, 'md' is still visibly rounded (rounded-xl/rounded-lg) but not a full pill/circle.                                                                                                 | `"full" \| "md"`   | `'full'`    |
| `showTimeLeft`            | `show-time-left`           | Under the QR code, how long is left to scan it: a countdown and a bar. Off with show-time-left="false".                                                                                                                                                                          | `boolean`          | `true`      |
| `signUrl` _(required)_    | `sign-url`                 | Endpoint that starts a signing transaction - required when type is 'sign'.                                                                                                                                                                                                       | `string`           | `undefined` |
| `type` _(required)_       | `type`                     | Whether this widget performs an authentication or a signing flow.                                                                                                                                                                                                                | `"auth" \| "sign"` | `undefined` |


## Events

| Event       | Description                                                                                                                                                                                                                                                                                                                        | Type               |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `cancelled` | Fired when an attempt is over without a result: the cancel button, "try again" after an order that failed, or at once when the backend could not answer - detail is then { error, message }, the code and the text the widget shows. Use it to reset any "a BankID attempt is in progress" state a consuming app keeps of its own. | `CustomEvent<any>` |
| `completed` | Fired once collect() resolves with a terminal 'complete' status - detail carries the raw collect response, success or business-logic error.                                                                                                                                                                                        | `CustomEvent<any>` |
| `started`   | Fired once the initial auth/sign request has succeeded and a transaction is under way - detail carries { flowType }, so consumers can tell the same-device app hand-off (flowType: 'app', which then shows nothing of its own until the visitor returns) apart from the qr flow's own continuously-updating UI.                    | `CustomEvent<any>` |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
