import { installHandlers, resetMockApi, startMockApi } from '@spike/mock-api/browser';

// This module runs again when a handler changes, which updates the running worker in place.
installHandlers();
import.meta.turbopackHot?.accept();

export const mockApi = { reset: resetMockApi, start: startMockApi };
