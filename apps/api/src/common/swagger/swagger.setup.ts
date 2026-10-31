import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { AdminModule } from '../../admin/index.js';
import { AuthModule } from '../../auth/index.js';
import { REFRESH_TOKEN_COOKIE_NAME } from '../../auth/constants/auth.constant.js';
import { StudentModule } from '../../student/index.js';

/** Where each document's UI and raw OpenAPI JSON are served. Outside the `api/v1` prefix. */
export const SWAGGER_PATHS = {
  index: 'api/docs',
  student: 'api/docs/student',
  admin: 'api/docs/admin',
} as const;

/**
 * Swagger UI groups operations by tag. Rather than tagging every route by hand, each path is
 * tagged by its first matching prefix (after `/api/v1/`). Order matters: longer prefixes first.
 */
const TAG_BY_PATH_PREFIX: ReadonlyArray<readonly [prefix: string, tag: string]> = [
  ['auth/google', 'Auth · Google OAuth'],
  ['auth', 'Auth'],
  ['student/notifications', 'Student · Notifications'],
  ['student/report-problem', 'Student · Account'],
  ['student/profile', 'Student · Account'],
  ['student/dashboard', 'Student · Dashboard'],
  ['student/study-plan', 'Student · Study Plan'],
  ['student/library', 'Student · Library'],
  ['student/progress', 'Student · Progress'],
  ['student/practice/diagnostic-items', 'Student · Diagnostic'],
  ['student/practice/sessions/{id}/diagnostic-responses', 'Student · Diagnostic'],
  ['student/practice/run-code', 'Student · Code & AI'],
  ['student/practice/explain-item', 'Student · Code & AI'],
  ['student/practice', 'Student · Practice'],
  ['student/mock-exam', 'Student · Mock Exam'],
  ['student', 'Student · Status'],
  ['admin/notifications', 'Admin · Notifications'],
  ['admin/dashboard', 'Admin · Dashboard'],
  ['admin/content-bank', 'Admin · Content Bank'],
  ['admin/profile', 'Admin · Profile'],
  ['admin/users', 'Admin · Users'],
  ['admin', 'Admin · Status'],
];

const SHARED_DESCRIPTION = [
  'Every route lives under `/api/v1`. Sign in with `POST /auth/login`, copy `accessToken` from',
  'the response, then press **Authorize** and paste it as the bearer token. Signing in here also',
  'sets the httpOnly refresh-token cookie, so `POST /auth/refresh` works from this page too.',
  '',
  'Response bodies are TypeScript interfaces from `@topsprep/types`, so their schemas show as',
  '`object` here. Each operation names its interface; see `docs/API-REFERENCE.md` for the fields.',
].join('\n');

/**
 * @description Tags each operation by its path (see `TAG_BY_PATH_PREFIX`), in place.
 */
function tagByPath(document: OpenAPIObject): OpenAPIObject {
  for (const [path, item] of Object.entries(document.paths)) {
    const relative = path.replace(/^\/api\/v1\//, '');
    const match = TAG_BY_PATH_PREFIX.find(([prefix]) => relative.startsWith(prefix));
    if (!match) continue;
    for (const operation of [item.get, item.put, item.post, item.patch, item.delete]) {
      if (operation) operation.tags = [match[1]];
    }
  }
  return document;
}

function buildDocument(
  app: INestApplication,
  title: string,
  description: string,
  include: Array<new (...args: never[]) => unknown>,
): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle(title)
    .setDescription(`${description}\n\n${SHARED_DESCRIPTION}`)
    .setVersion('v1')
    .addBearerAuth()
    .addCookieAuth(REFRESH_TOKEN_COOKIE_NAME)
    .build();
  return tagByPath(SwaggerModule.createDocument(app, config, { include }));
}

/**
 * @description Serves the Swagger UI as two documents, one per client: `/api/docs/student` (Auth
 * + Student API) and `/api/docs/admin` (Auth + Admin API), plus `/api/docs` with a picker for
 * both. Development only — `main.ts` never calls this when `NODE_ENV=production`, because the
 * docs map the whole public `/auth/*` surface (CLAUDE.md rule 7).
 */
export function setupSwagger(app: INestApplication): void {
  const student = buildDocument(
    app,
    'TOPSPREP Student API',
    'Routes the Student PWA calls: sign-in and account (`/auth`) plus everything under `/student`.',
    [AuthModule, StudentModule],
  );
  const admin = buildDocument(
    app,
    'TOPSPREP Admin API',
    'Routes the Admin panel calls: sign-in and account (`/auth`) plus everything under `/admin`.',
    [AuthModule, AdminModule],
  );

  const uiOptions = { swaggerOptions: { persistAuthorization: true } };
  SwaggerModule.setup(SWAGGER_PATHS.student, app, student, {
    ...uiOptions,
    customSiteTitle: student.info.title,
    jsonDocumentUrl: `${SWAGGER_PATHS.student}/openapi.json`,
  });
  SwaggerModule.setup(SWAGGER_PATHS.admin, app, admin, {
    ...uiOptions,
    customSiteTitle: admin.info.title,
    jsonDocumentUrl: `${SWAGGER_PATHS.admin}/openapi.json`,
  });
  // The picker page loads the two JSON documents above rather than one of its own.
  SwaggerModule.setup(SWAGGER_PATHS.index, app, student, {
    explorer: true,
    customSiteTitle: 'TOPSPREP API',
    jsonDocumentUrl: `${SWAGGER_PATHS.index}/openapi.json`,
    swaggerOptions: {
      ...uiOptions.swaggerOptions,
      urls: [
        { name: 'Student API', url: `/${SWAGGER_PATHS.student}/openapi.json` },
        { name: 'Admin API', url: `/${SWAGGER_PATHS.admin}/openapi.json` },
      ],
    },
  });
}
