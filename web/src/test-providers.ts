import type { Provider } from '@angular/core';

import { PADDLE_CONFIG } from './app/core/billing/web-checkout';

/** Testovi nikad ne učitavaju Paddle.js sa mreže; test koji proverava kupovinu daje svoj Paddle. */
const providers: Provider[] = [{ provide: PADDLE_CONFIG, useValue: null }];

export default providers;
