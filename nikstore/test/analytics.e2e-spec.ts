import { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import type { Server } from 'http';
import { Model } from 'mongoose';
import request from 'supertest';
import { createTestApp, closeTestApp } from './helpers/app.helper';
import { loginAsNewUser, parseAccessToken } from './helpers/auth.helper';
import { User, UserDocument } from 'src/modules/user/entities/user.schema';

interface VisitSummaryBody {
  today: { visitors: number; views: number };
  total: { visitors: number; views: number };
  daily: { day: string; visitors: number; views: number }[];
}

const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)';
const VISITOR_A = 'aaaaaaaa-1111-4222-8333-444444444444';
const VISITOR_B = 'bbbbbbbb-1111-4222-8333-444444444444';

describe('Visitor analytics (e2e)', () => {
  let app: INestApplication<Server>;
  let adminToken: string;
  let userToken: string;

  const hit = (vid: string, ua = BROWSER) =>
    request(app.getHttpServer())
      .post('/api/v1/analytics/hit')
      .set('User-Agent', ua)
      .send({ vid });

  const summary = (token: string, days = 7) =>
    request(app.getHttpServer())
      .get(`/api/v1/analytics/admin/visits?days=${days}`)
      .set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    app = (await createTestApp()) as INestApplication<Server>;
    // The role is baked into the token at login, so promote the account first and log in again.
    const first = await loginAsNewUser(app);
    await app
      .get<Model<UserDocument>>(getModelToken(User.name))
      .findByIdAndUpdate(parseAccessToken(first.accessToken).sub, {
        role: 'admin',
        isAdmin: true,
      });
    adminToken = (await loginAsNewUser(app, first.phone)).accessToken;
    userToken = (await loginAsNewUser(app)).accessToken;
  });

  afterAll(async () => {
    await closeTestApp(app);
  });

  it('starts at zero', async () => {
    const res = await summary(adminToken).expect(200);
    const body = res.body as VisitSummaryBody;
    expect(body.total).toEqual({ visitors: 0, views: 0 });
    expect(body.daily).toHaveLength(7);
  });

  it('counts page views, and each visitor once per day', async () => {
    await hit(VISITOR_A).expect(201);
    await hit(VISITOR_A).expect(201); // same person, second page
    await hit(VISITOR_A).expect(201); // and a third
    await hit(VISITOR_B).expect(201);

    const body = (await summary(adminToken).expect(200))
      .body as VisitSummaryBody;
    expect(body.today).toMatchObject({ visitors: 2, views: 4 });
    expect(body.total).toEqual({ visitors: 2, views: 4 });
    expect(body.daily[body.daily.length - 1]).toMatchObject({
      visitors: 2,
      views: 4,
    });
  });

  it('does not count crawlers', async () => {
    await hit('cccccccc-1111-4222-8333-444444444444', 'Googlebot/2.1').expect(
      201,
    );
    const body = (await summary(adminToken).expect(200))
      .body as VisitSummaryBody;
    expect(body.total.views).toBe(4);
  });

  it('rejects a malformed visitor id', async () => {
    await hit('<script>alert(1)</script>').expect(400);
    await request(app.getHttpServer())
      .post('/api/v1/analytics/hit')
      .send({ vid: VISITOR_A, extra: 'x' })
      .expect(400);
  });

  it('keeps the numbers away from customers and anonymous callers', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/analytics/admin/visits')
      .expect(401);
    await summary(userToken).expect(403);
  });
});
