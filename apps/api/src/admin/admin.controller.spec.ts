import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../auth/index.js';
import { AdminController } from './admin.controller.js';

/** Whether the real `RolesGuard` lets `role` through to the given route. */
function isAllowed(role: string, handler: keyof AdminController): boolean {
  const context = {
    getHandler: () => AdminController.prototype[handler],
    getClass: () => AdminController,
    switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u1', role, jti: 'j1' } }) }),
  } as unknown as ExecutionContext;
  try {
    return new RolesGuard(new Reflector()).canActivate(context);
  } catch {
    return false;
  }
}

describe('AdminController — role access', () => {
  // The pages `apps/admin`'s ROUTE_ACCESS opens to Admin reviewers, so their data must be open too.
  it.each([
    'getDashboardOverview',
    'getNotificationsOverview',
    'markAllNotificationsRead',
    'markNotificationRead',
    'getProfile',
    'updateProfile',
    'getReviewQueue',
    'getContentBankItems',
    'exportContentBankItems',
  ] as const)('lets Admins and Admin reviewers, but not students, use %s', (handler) => {
    expect(isAllowed('ADMIN', handler)).toBe(true);
    expect(isAllowed('ADMIN_REVIEWER', handler)).toBe(true);
    expect(isAllowed('STUDENT', handler)).toBe(false);
  });

  it.each([
    'getUsers',
    'createUser',
    'getUserProfile',
    'revokeUserSessions',
    'updateContentBankItemStatus',
    'deleteContentBankItem',
    'bulkUpdateContentBankStatus',
    'bulkDeleteContentBankItems',
  ] as const)('keeps %s Admin-only', (handler) => {
    expect(isAllowed('ADMIN', handler)).toBe(true);
    expect(isAllowed('ADMIN_REVIEWER', handler)).toBe(false);
  });
});
