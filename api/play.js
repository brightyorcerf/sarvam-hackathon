import { playApi } from './_play.js';
import { hasStore, store } from './_store.js';

export const { GET, POST } = playApi({ store, ready: hasStore });
