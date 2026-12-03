import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  ANONYMOUS_CATEGORIES,
  appendAnonymousFeedback,
  getServerDb,
  hashPassword,
  issueSessionToken,
  listAnonymousFeedback,
  recomputeCompanyLoyaltyAndOrders,
  sanitizeDbForInternalClient,
  sanitizeUserDto,
  saveServerDb,
  updateAnonymousFeedbackStatus,
  verifyPassword,
  verifySessionToken,
} from './db.ts';
import type { AnonymousCategory, AnonymousStatus } from './db.ts';
import {
  computeAdminEmployeePerformance,
  computeAdminPurchaseInsights,
  computeAdminSalesAnalytics,
} from './analytics.ts';
import {
  buildWorkspaceZipBuffer,
  collectWorkspaceFiles,
  getGithubConfig,
  pushWorkspaceToGithub,
} from './github.ts';
import {
  buildDefaultLoyaltyConfig,
  buildInitialServerDb,
  normalizeServerLoyaltyTier,
  syncOverdueWorkNotifications,
} from './seed.ts';
import type { ServerLoyaltyTier, ServerUserRecord } from './seed.ts';

interface AuthenticatedRequest extends Request {
  authUser?: ServerUserRecord;
}

const SESSION_COOKIE_NAME = 'ruangrupa_session';

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function isSecureRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return req.secure || forwardedProto === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400${secureFlag}`
  );
}

function clearSessionCookie(req: Request, res: Response): void {
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureFlag}`
  );
}

function getBearerToken(req: Request): string {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || '';
}

function hasAuthorizationBearer(req: Request): boolean {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') && header.slice(7).trim().length > 0;
}

function isSameOriginCookieMutation(req: Request): boolean {
  if (hasAuthorizationBearer(req)) return true;
  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  if (!expectedHost) return true;
  if (typeof origin === 'string' && origin) {
    try {
      return new URL(origin).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }
  if (typeof referer === 'string' && referer) {
    try {
      return new URL(referer).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }
  return true;
}

function authenticateMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !isSameOriginCookieMutation(req)) {
    res.status(403).json({ error: 'Permintaan lintas origin tidak diizinkan.' });
    return;
  }
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah kedaluwarsa.' });
    return;
  }
  const db = getServerDb();
  const user = db.users.find((u) => u.id === payload.uid);
  if (!user || user.status !== 'Active') {
    res.status(401).json({ error: 'Akun tidak ditemukan atau sedang dinonaktifkan.' });
    return;
  }
  if ((user.tokenVersion || 1) !== payload.ver) {
    res.status(401).json({ error: 'Sesi dicabut setelah perubahan kredensial. Silakan login ulang.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireRole(roles: Array<'customer' | 'staff' | 'admin'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    authenticateMiddleware(req, res, () => {
      if (!req.authUser || !roles.includes(req.authUser.role)) {
        res.status(403).json({
          error: 'Akses ditolak. Peran Anda tidak memiliki izin untuk mengakses resource ini.',
        });
        return;
      }
      next();
    });
  };
}

function formatNowLabel(): string {
  return new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((req, _res, next) => {
    const reqWithFlag = req as Request & { _body?: boolean };
    if (req.body !== undefined && typeof req.body === 'object' && req.body !== null) {
      reqWithFlag._body = true;
    }
    next();
  });

  app.use(express.json({ limit: '6mb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // =========================================================================
  // 1. AUTHENTICATION & BOOTSTRAP ROUTES (CUSTOMER, INTERNAL STAFF & ADMIN)
  // =========================================================================
  app.get('/api/auth/status', (_req, res) => {
    const db = getServerDb();
    const admin = db.users.find((u) => u.role === 'admin');
    const employeesNeedPassword = db.users
      .filter((u) => u.role === 'staff' && !u.passwordHash)
      .map((u) => u.identifier);
    res.json({
      adminConfigured: Boolean(admin?.passwordHash),
      employeesNeedPassword,
    });
  });

  app.post('/api/auth/admin-setup', (req, res) => {
    const { adminPassword, initialEmployeePassword } = req.body || {};
    if (typeof adminPassword !== 'string' || adminPassword.trim().length < 6) {
      res.status(400).json({ error: 'Kata sandi Admin minimal 6 karakter.' });
      return;
    }

    const db = getServerDb();
    const admin = db.users.find((u) => u.role === 'admin');
    if (!admin) {
      res.status(500).json({ error: 'Akun Administrator tidak ditemukan.' });
      return;
    }
    if (admin.passwordHash) {
      res.status(409).json({ error: 'Kata sandi Admin sudah dikonfigurasi sebelumnya.' });
      return;
    }

    const adminHash = hashPassword(adminPassword.trim());
    admin.passwordSalt = adminHash.salt;
    admin.passwordHash = adminHash.hash;
    admin.updatedAt = new Date().toISOString().slice(0, 10);

    if (typeof initialEmployeePassword === 'string' && initialEmployeePassword.trim().length >= 6) {
      const empPlain = initialEmployeePassword.trim();
      for (const u of db.users) {
        if (u.role === 'staff' && !u.passwordHash) {
          const empHash = hashPassword(empPlain);
          u.passwordSalt = empHash.salt;
          u.passwordHash = empHash.hash;
          u.updatedAt = new Date().toISOString().slice(0, 10);
        }
      }
    }

    saveServerDb(db);
    const token = issueSessionToken(admin);
    setSessionCookie(req, res, token);
    res.json({ token, user: sanitizeUserDto(admin) });
  });

  app.post('/api/auth/claim-account', (req, res) => {
    const { identifier, password } = req.body || {};
    if (typeof identifier !== 'string' || !identifier.trim()) {
      res.status(400).json({ error: 'Masukkan username atau email akun.' });
      return;
    }
    if (typeof password !== 'string' || password.trim().length < 6) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }

    const cleanId = identifier.trim().toLowerCase();
    const db = getServerDb();
    const target = db.users.find(
      (u) =>
        (u.identifier.toLowerCase() === cleanId || u.email.toLowerCase() === cleanId) &&
        u.role === 'staff'
    );

    if (!target) {
      res.status(404).json({ error: 'Akun internal tidak ditemukan.' });
      return;
    }
    if (target.status !== 'Active') {
      res.status(403).json({ error: 'Akun sedang dinonaktifkan oleh Admin.' });
      return;
    }
    if (target.passwordHash) {
      res.status(409).json({
        error: 'Akun ini sudah memiliki kata sandi. Silakan login atau minta Admin reset kata sandi.',
      });
      return;
    }

    const { salt, hash } = hashPassword(password.trim());
    target.passwordSalt = salt;
    target.passwordHash = hash;
    target.updatedAt = new Date().toISOString().slice(0, 10);
    saveServerDb(db);

    const token = issueSessionToken(target);
    setSessionCookie(req, res, token);
    res.json({ token, user: sanitizeUserDto(target) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body || {};
    if (typeof identifier !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username/email dan kata sandi wajib diisi.' });
      return;
    }
    const cleanId = identifier.trim().toLowerCase();
    const db = getServerDb();
    const user = db.users.find(
      (u) =>
        u.identifier.toLowerCase() === cleanId ||
        u.email.toLowerCase() === cleanId ||
        (u.role === 'admin' && (cleanId === 'admin' || cleanId === '@admin'))
    );
    if (!user) {
      res.status(401).json({ error: 'Username / email atau kata sandi salah.' });
      return;
    }
    if (user.status !== 'Active') {
      res.status(403).json({ error: 'Akun Anda berstatus nonaktif. Hubungi Administrator.' });
      return;
    }
    if (!user.passwordHash) {
      res.status(409).json({
        code: user.role === 'admin' ? 'ADMIN_SETUP_REQUIRED' : 'PASSWORD_SETUP_REQUIRED',
        error:
          user.role === 'admin'
            ? 'Kata sandi Admin belum diatur. Lakukan pengaturan awal terlebih dahulu.'
            : 'Kata sandi akun ini belum diaktivasi. Buat kata sandi baru atau hubungi Admin.',
      });
      return;
    }

    const ok = verifyPassword(password, user.passwordSalt, user.passwordHash);
    if (!ok) {
      res.status(401).json({ error: 'Username / email atau kata sandi salah.' });
      return;
    }

    const token = issueSessionToken(user);
    setSessionCookie(req, res, token);
    res.json({ token, user: sanitizeUserDto(user) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const allDevices = Boolean(req.body?.allDevices);
    let revokedAllSessions = false;

    if (allDevices) {
      if (!isSameOriginCookieMutation(req)) {
        res.status(403).json({ error: 'Permintaan lintas origin tidak diizinkan.' });
        return;
      }
      const token = getBearerToken(req);
      const payload = token ? verifySessionToken(token) : null;
      if (payload) {
        const db = getServerDb();
        const user = db.users.find((u) => u.id === payload.uid);
        if (user && (user.tokenVersion || 1) === payload.ver) {
          user.tokenVersion = (user.tokenVersion || 1) + 1;
          user.updatedAt = new Date().toISOString().slice(0, 10);
          saveServerDb(db);
          revokedAllSessions = true;
        }
      }
    }

    clearSessionCookie(req, res);
    res.json({ ok: true, revokedAllSessions });
  });

  app.get('/api/auth/me', authenticateMiddleware, (req: AuthenticatedRequest, res) => {
    const token = getBearerToken(req);
    res.json({ token, user: sanitizeUserDto(req.authUser!) });
  });

  // =========================================================================
  // 1B. CUSTOMER PORTAL ROUTES (ROLE: 'customer' | 'staff' | 'admin')
  // =========================================================================
  app.get(
    '/api/customer/portal',
    requireRole(['customer', 'staff', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = getServerDb();
      const actorId = req.authUser!.identifier.toLowerCase();
      const actorEmail = req.authUser!.email.toLowerCase();
      const actorName = req.authUser!.fullName.toLowerCase();

      const activePromos = (Array.isArray(db.websitePromos) ? db.websitePromos : []).filter(
        (p) => Boolean(p.isActive)
      );

      const mySurveys = (Array.isArray(db.customerSurveys) ? db.customerSurveys : []).filter(
        (s) =>
          String(s.createdBy || '').toLowerCase() === actorId ||
          String(s.ptName || '').toLowerCase() === actorName
      );

      const myComplaints = (Array.isArray(db.customerComplaints) ? db.customerComplaints : []).filter(
        (c) =>
          String(c.createdBy || '').toLowerCase() === actorId ||
          String(c.ptName || '').toLowerCase() === actorName
      );

      const myWishlistProductIds = Array.from(
        new Set(
          (Array.isArray(db.websiteEngagementEvents) ? db.websiteEngagementEvents : [])
            .filter(
              (ev) =>
                ev.eventType === 'wishlist_add' &&
                Number(ev.productId) > 0 &&
                (String(ev.ptName || '').toLowerCase() === actorId ||
                  String(ev.ptName || '').toLowerCase() === actorName)
            )
            .map((ev) => Number(ev.productId))
        )
      );

      const myOrders = (Array.isArray(db.orders) ? db.orders : [])
        .filter(
          (o) =>
            o.customerId === req.authUser!.id ||
            String(o.customerUsername || '').toLowerCase() === actorId ||
            String(o.customerEmail || '').toLowerCase() === actorEmail ||
            (req.authUser!.role === 'admin' || req.authUser!.role === 'staff')
        )
        .slice()
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

      res.json({
        settings: db.settings,
        products: db.products,
        promos: activePromos,
        mySurveys,
        myComplaints,
        myWishlistProductIds,
        myOrders,
      });
    }
  );

  app.post(
    '/api/customer/orders',
    requireRole(['customer', 'staff', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const {
        items,
        customerName,
        customerEmail,
        customerPhone,
        address,
        city,
        notes,
        paymentMethod,
        promoCode,
      } = req.body || {};

      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'Keranjang belanja masih kosong.' });
        return;
      }
      if (typeof customerName !== 'string' || !customerName.trim()) {
        res.status(400).json({ error: 'Nama penerima wajib diisi.' });
        return;
      }
      if (typeof customerPhone !== 'string' || !customerPhone.trim()) {
        res.status(400).json({ error: 'Nomor WhatsApp / telepon penerima wajib diisi.' });
        return;
      }
      if (typeof address !== 'string' || address.trim().length < 5) {
        res.status(400).json({ error: 'Alamat pengiriman lengkap wajib diisi.' });
        return;
      }

      const db = getServerDb();
      const validatedLines: Array<{
        product: (typeof db.products)[number];
        qty: number;
      }> = [];

      for (const rawItem of items) {
        const pid = Number(rawItem?.productId);
        const qty = Math.max(1, Math.floor(Number(rawItem?.qty) || 0));
        const prod = db.products.find((p) => p.id === pid);
        if (!prod) {
          res.status(404).json({ error: `Produk ID ${pid} tidak ditemukan di katalog.` });
          return;
        }
        if (prod.stock < qty) {
          res.status(409).json({
            error: `Stok ${prod.name} tidak mencukupi (tersedia ${prod.stock}, diminta ${qty}).`,
          });
          return;
        }
        validatedLines.push({ product: prod, qty });
      }

      const cleanPromo = typeof promoCode === 'string' ? promoCode.trim().toUpperCase() : '';
      const activeWebsitePromo = cleanPromo
        ? (Array.isArray(db.websitePromos) ? db.websitePromos : []).find(
            (p) => Boolean(p.isActive) && String(p.code || '').toUpperCase() === cleanPromo
          )
        : undefined;
      const promoCodePct = activeWebsitePromo
        ? Math.min(80, Math.max(0, Number(activeWebsitePromo.discountPercent) || 0))
        : 0;

      // Single-discount guarantee (never stack catalog promo + promo code on the same item)
      let grossBeforeDiscount = 0;
      let catalogSubtotal = 0;
      let finalItemsSubtotal = 0;

      const orderItems = validatedLines.map(({ product, qty }) => {
        const itemCatalogPct = Math.min(80, Math.max(0, Number(product.promoDiscount) || 0));
        const catalogUnit =
          itemCatalogPct > 0 ? Math.round(product.price * (1 - itemCatalogPct / 100)) : product.price;
        const effectivePct = Math.max(itemCatalogPct, promoCodePct);
        const finalUnit =
          effectivePct > 0 ? Math.round(product.price * (1 - effectivePct / 100)) : product.price;

        grossBeforeDiscount += product.price * qty;
        catalogSubtotal += catalogUnit * qty;
        finalItemsSubtotal += finalUnit * qty;

        return {
          productId: product.id,
          name: product.name,
          qty,
          unitPrice: finalUnit,
          image: product.image,
        };
      });

      const appliedPromoExtraDiscount = Math.max(0, catalogSubtotal - finalItemsSubtotal);
      const totalDiscountSaved = Math.max(0, grossBeforeDiscount - finalItemsSubtotal);

      const cityTrimmed = typeof city === 'string' && city.trim() ? city.trim() : 'Jakarta';
      const methodTrimmed =
        typeof paymentMethod === 'string' && paymentMethod.trim()
          ? paymentMethod.trim()
          : 'Transfer Bank BCA / Mandiri';
      const isPickupOrFreeShip =
        finalItemsSubtotal >= 3000000 ||
        cityTrimmed.toLowerCase().includes('ambil') ||
        methodTrimmed.toLowerCase().includes('showroom');
      const shippingFee = isPickupOrFreeShip ? 0 : 75000;
      const totalAmount = finalItemsSubtotal + shippingFee;

      const isInstantMethod =
        methodTrimmed.toLowerCase().includes('qris') ||
        methodTrimmed.toLowerCase().includes('kartu') ||
        methodTrimmed.toLowerCase().includes('e-wallet');

      const nowMs = Date.now();
      const orderSeq = (Array.isArray(db.orders) ? db.orders.length : 0) + 1;
      const orderNumber = `ORD-RRL-${new Date(nowMs).getFullYear()}-${String(orderSeq).padStart(4, '0')}`;

      for (const { product, qty } of validatedLines) {
        product.stock = Math.max(0, product.stock - qty);
        product.totalSold = (product.totalSold || 0) + qty;
      }

      if (activeWebsitePromo && appliedPromoExtraDiscount > 0) {
        activeWebsitePromo.redemptionsCount = Number(activeWebsitePromo.redemptionsCount || 0) + 1;
      }

      const newOrder = {
        orderNumber,
        customerId: req.authUser!.id,
        customerUsername: req.authUser!.identifier,
        customerName: customerName.trim(),
        customerEmail:
          typeof customerEmail === 'string' && customerEmail.trim()
            ? customerEmail.trim()
            : req.authUser!.email,
        customerPhone: customerPhone.trim(),
        address: address.trim(),
        city: cityTrimmed,
        notes: typeof notes === 'string' ? notes.trim() : '',
        paymentMethod: methodTrimmed,
        paymentStatus: (isInstantMethod ? 'Lunas' : 'Menunggu Pembayaran') as
          | 'Lunas'
          | 'Menunggu Pembayaran',
        orderStatus: isInstantMethod ? 'Diproses & Siap Kirim' : 'Menunggu Konfirmasi Pembayaran',
        subtotalAmount: catalogSubtotal,
        discountCode: appliedPromoExtraDiscount > 0 ? cleanPromo : undefined,
        discountAmount: totalDiscountSaved,
        shippingFee,
        totalAmount,
        items: orderItems,
        createdAt: formatNowLabel(),
        createdAtMs: nowMs,
      };

      db.orders = [newOrder, ...(Array.isArray(db.orders) ? db.orders : [])];
      saveServerDb(db);

      res.status(201).json({
        ok: true,
        order: newOrder,
        products: db.products,
      });
    }
  );

  app.patch(
    '/api/customer/orders/:orderNumber/pay',
    requireRole(['customer', 'staff', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const targetNo = String(req.params.orderNumber || '').trim();
      const db = getServerDb();
      const order = (Array.isArray(db.orders) ? db.orders : []).find(
        (o) => o.orderNumber === targetNo
      );
      if (!order) {
        res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
        return;
      }
      const actorId = req.authUser!.identifier.toLowerCase();
      const isOwner =
        order.customerId === req.authUser!.id ||
        String(order.customerUsername || '').toLowerCase() === actorId ||
        req.authUser!.role === 'admin' ||
        req.authUser!.role === 'staff';
      if (!isOwner) {
        res.status(403).json({ error: 'Anda tidak memiliki akses ke pesanan ini.' });
        return;
      }
      order.paymentStatus = 'Lunas';
      order.orderStatus = 'Diproses & Siap Kirim';
      saveServerDb(db);
      res.json({ ok: true, order });
    }
  );

  app.post(
    '/api/customer/events',
    requireRole(['customer', 'staff', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const { eventType, promoId, productId, utm_source, utm_medium, utm_campaign } =
        req.body || {};
      const validEvents = ['promo_view', 'promo_click', 'product_view', 'wishlist_add', 'cart_add'];
      if (!validEvents.includes(eventType)) {
        res.status(400).json({ error: 'Jenis aktivitas tidak valid.' });
        return;
      }
      const db = getServerDb();
      const promos = Array.isArray(db.websitePromos) ? db.websitePromos : [];
      const events = Array.isArray(db.websiteEngagementEvents) ? db.websiteEngagementEvents : [];
      const promo = promoId ? promos.find((p) => Number(p.id) === Number(promoId)) : undefined;
      const product = productId ? db.products.find((p) => p.id === Number(productId)) : undefined;

      if (promo) {
        if (eventType === 'promo_view') promo.viewsCount = Number(promo.viewsCount || 0) + 1;
        if (eventType === 'promo_click') promo.clicksCount = Number(promo.clicksCount || 0) + 1;
      }

      const nextId = events.reduce((m, e) => Math.max(m, Number(e.id) || 0), 0) + 1;
      const nowMs = Date.now();
      const record = {
        id: nextId,
        eventType,
        promoId: promo ? Number(promo.id) : undefined,
        promoCode: promo ? String(promo.code) : undefined,
        productId: product ? product.id : undefined,
        productName: product ? product.name : undefined,
        companyId: undefined,
        ptName: req.authUser?.identifier || 'pelanggan',
        utm_source: typeof utm_source === 'string' ? utm_source.trim() : undefined,
        utm_medium: typeof utm_medium === 'string' ? utm_medium.trim() : undefined,
        utm_campaign: typeof utm_campaign === 'string' ? utm_campaign.trim() : undefined,
        createdAt: formatNowLabel(),
        createdAtMs: nowMs,
      };
      db.websiteEngagementEvents = [record, ...events];
      saveServerDb(db);
      res.status(201).json({ ok: true, event: record });
    }
  );

  app.post(
    '/api/customer/surveys',
    requireRole(['customer', 'staff', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const { csatScore, npsScore, cesScore, comment } = req.body || {};
      const csat = Number(csatScore);
      const nps = Number(npsScore);
      const ces = Number(cesScore);
      if (
        !Number.isFinite(csat) ||
        csat < 1 ||
        csat > 5 ||
        !Number.isFinite(nps) ||
        nps < 0 ||
        nps > 10 ||
        !Number.isFinite(ces) ||
        ces < 1 ||
        ces > 5
      ) {
        res.status(400).json({
          error: 'Skor survei di luar rentang valid (CSAT 1-5, NPS 0-10, CES 1-5).',
        });
        return;
      }
      const db = getServerDb();
      const list = Array.isArray(db.customerSurveys) ? db.customerSurveys : [];
      const nextId = list.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0) + 1;
      const isoDate = new Date().toISOString().slice(0, 10);
      const parsedMs = Date.parse(`${isoDate}T12:00:00+07:00`);
      const record = {
        id: nextId,
        companyId: 0,
        ptName: req.authUser?.fullName || 'Pelanggan Ruangrupa Living',
        csatScore: csat,
        npsScore: nps,
        cesScore: ces,
        comment: typeof comment === 'string' ? comment.trim() : '',
        surveyDate: isoDate,
        surveyDateMs: Number.isFinite(parsedMs) ? parsedMs : Date.now(),
        createdBy: req.authUser?.identifier || 'pelanggan',
      };
      db.customerSurveys = [record, ...list];
      saveServerDb(db);
      res.status(201).json({ ok: true, record });
    }
  );

  app.post(
    '/api/customer/complaints',
    requireRole(['customer', 'staff', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const { category, description } = req.body || {};
      if (typeof description !== 'string' || description.trim().length < 5) {
        res.status(400).json({ error: 'Deskripsi keluhan atau pertanyaan minimal 5 karakter.' });
        return;
      }
      const db = getServerDb();
      const list = Array.isArray(db.customerComplaints) ? db.customerComplaints : [];
      const nextId = list.reduce((m, c) => Math.max(m, Number(c.id) || 0), 0) + 1;
      const nowMs = Date.now();
      const record = {
        id: nextId,
        ticketCode: `CMP-TKT-${String(nextId).padStart(4, '0')}`,
        companyId: 0,
        ptName: req.authUser?.fullName || 'Pelanggan Ruangrupa Living',
        category:
          typeof category === 'string' && category.trim() ? category.trim() : 'Layanan & Produk',
        description: description.trim(),
        status: 'Terbuka',
        openedAt: formatNowLabel(),
        openedAtMs: nowMs,
        resolvedAt: undefined,
        resolvedAtMs: null,
        assignedTo: 'A',
        createdBy: req.authUser?.identifier || 'pelanggan',
      };
      db.customerComplaints = [record, ...list];
      saveServerDb(db);
      res.status(201).json({ ok: true, record });
    }
  );

  // =========================================================================
  // 2. CRM & WORKSPACE ROUTES (ROLE: 'staff' | 'admin')
  // =========================================================================
  app.get('/api/internal/crm', requireRole(['staff', 'admin']), (_req, res) => {
    const db = getServerDb();
    const synced = syncOverdueWorkNotifications(
      db.workSchedules || [],
      db.workNotifications || [],
      Date.now()
    );
    if (JSON.stringify(synced) !== JSON.stringify(db.workNotifications || [])) {
      db.workNotifications = synced;
      saveServerDb(db);
    }
    res.json({ db: sanitizeDbForInternalClient(db) });
  });

  app.put('/api/internal/crm', requireRole(['staff', 'admin']), (req: AuthenticatedRequest, res) => {
    const incoming = req.body?.db;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'Payload database CRM tidak valid.' });
      return;
    }
    const db = getServerDb();
    const isAdminActor = req.authUser?.role === 'admin';
    const existingById = new Map(db.b2bCompanies.map((c) => [c.id, c]));

    // Never allow CRM sync to mutate users/roles/passwords
    if (Array.isArray(incoming.products)) db.products = incoming.products;
    if (Array.isArray(incoming.b2bCompanies)) {
      db.b2bCompanies = incoming.b2bCompanies.map((comp: Record<string, unknown>) => {
        const isCust = Boolean(comp?.isCustomer);
        const compId = Number(comp?.id);
        const prev = existingById.get(compId);
        const typedComp = comp as unknown as (typeof db.b2bCompanies)[number];
        return recomputeCompanyLoyaltyAndOrders({
          ...typedComp,
          approvedGoldDiscount15: isAdminActor
            ? typedComp.approvedGoldDiscount15
            : prev?.approvedGoldDiscount15,
          approvedGoldDiscountBy: isAdminActor
            ? typedComp.approvedGoldDiscountBy
            : prev?.approvedGoldDiscountBy,
          approvedGoldDiscountAt: isAdminActor
            ? typedComp.approvedGoldDiscountAt
            : prev?.approvedGoldDiscountAt,
          // Strict rule: prospects cannot store contract orders or B2B discounts until approved as official client
          orders: isCust && Array.isArray(comp?.orders) ? typedComp.orders : [],
        });
      });
    }
    if (Array.isArray(incoming.b2bDiscounts)) db.b2bDiscounts = incoming.b2bDiscounts;
    if (Array.isArray(incoming.workSchedules)) {
      db.workSchedules = incoming.workSchedules;
    }
    if (Array.isArray(incoming.marketingCosts) && isAdminActor) {
      db.marketingCosts = incoming.marketingCosts;
    }
    if (incoming.loyaltyConfig && typeof incoming.loyaltyConfig === 'object' && isAdminActor) {
      if (Array.isArray(incoming.loyaltyConfig.tierRules)) {
        db.loyaltyConfig = {
          tierRules: incoming.loyaltyConfig.tierRules,
          updatedAt: incoming.loyaltyConfig.updatedAt || db.loyaltyConfig?.updatedAt,
          updatedBy: incoming.loyaltyConfig.updatedBy || db.loyaltyConfig?.updatedBy,
        };
      }
    }
    if (Array.isArray(incoming.couponRedemptions)) {
      db.couponRedemptions = incoming.couponRedemptions;
    }
    if (Array.isArray(incoming.emailCampaigns)) {
      db.emailCampaigns = incoming.emailCampaigns;
    }
    if (Array.isArray(incoming.websitePromos)) {
      db.websitePromos = incoming.websitePromos;
    }
    if (Array.isArray(incoming.websiteEngagementEvents)) {
      db.websiteEngagementEvents = incoming.websiteEngagementEvents;
    }
    if (Array.isArray(incoming.customerSurveys)) {
      db.customerSurveys = incoming.customerSurveys;
    }
    if (Array.isArray(incoming.customerComplaints)) {
      db.customerComplaints = incoming.customerComplaints;
    }
    if (
      incoming.earlyWarningThresholds &&
      typeof incoming.earlyWarningThresholds === 'object' &&
      isAdminActor
    ) {
      db.earlyWarningThresholds = {
        ...db.earlyWarningThresholds,
        ...incoming.earlyWarningThresholds,
      };
    }
    if (Array.isArray(incoming.earlyWarningCases)) {
      db.earlyWarningCases = incoming.earlyWarningCases;
    }
    if (incoming.settings && typeof incoming.settings === 'object') {
      db.settings = { ...db.settings, ...incoming.settings };
    }
    if ('b2bDraft' in incoming) {
      db.b2bDraft = incoming.b2bDraft;
    }

    db.workNotifications = syncOverdueWorkNotifications(
      db.workSchedules || [],
      db.workNotifications || [],
      Date.now()
    );

    saveServerDb(db);
    res.json({ db: sanitizeDbForInternalClient(db) });
  });

  app.post('/api/internal/reset', requireRole(['staff', 'admin']), (_req, res) => {
    const currentDb = getServerDb();
    const freshOperational = buildInitialServerDb(Date.now());
    freshOperational.users = currentDb.users;
    saveServerDb(freshOperational);
    res.json({ db: sanitizeDbForInternalClient(freshOperational) });
  });

  // =========================================================================
  // 2B. CRM KPI & ENGAGEMENT ROUTES (STAFF & ADMIN WITH RBAC)
  // =========================================================================
  app.patch('/api/crm/companies/:id/source', requireRole(['admin']), (req: AuthenticatedRequest, res) => {
    const companyId = Number(req.params.id);
    const { customerSource, firstTouchAttribution, lastTouchAttribution, campaignName, reason } =
      req.body || {};
    if (typeof customerSource !== 'string' || !customerSource.trim()) {
      res.status(400).json({ error: 'Sumber customer wajib dipilih.' });
      return;
    }
    const db = getServerDb();
    const company = db.b2bCompanies.find((c) => c.id === companyId);
    if (!company) {
      res.status(404).json({ error: 'Data perusahaan/pelanggan tidak ditemukan.' });
      return;
    }
    const prevSource = company.customerSource || 'Belum Diketahui';
    const nextSource = customerSource.trim() as typeof company.customerSource;
    const nowMs = Date.now();
    const history = Array.isArray(company.sourceHistory) ? [...company.sourceHistory] : [];
    const nextHistId = history.reduce((m, h) => Math.max(m, h.id), 0) + 1;
    history.unshift({
      id: nextHistId,
      previousSource: prevSource,
      nextSource: String(nextSource),
      reason: typeof reason === 'string' && reason.trim() ? reason.trim() : 'Koreksi sumber oleh Admin',
      editedBy: req.authUser?.identifier || '@admin',
      editedAt: formatNowLabel(),
      editedAtMs: nowMs,
    });
    company.customerSource = nextSource;
    if (typeof firstTouchAttribution === 'string' && firstTouchAttribution.trim()) {
      company.firstTouchAttribution = firstTouchAttribution.trim();
    }
    if (typeof lastTouchAttribution === 'string' && lastTouchAttribution.trim()) {
      company.lastTouchAttribution = lastTouchAttribution.trim();
    }
    if (typeof campaignName === 'string') {
      company.campaignName = campaignName.trim();
    }
    company.sourceHistory = history;
    saveServerDb(db);
    res.json({ ok: true, company, db: sanitizeDbForInternalClient(db) });
  });

  app.post('/api/crm/marketing-costs', requireRole(['admin']), (req: AuthenticatedRequest, res) => {
    const { channel, campaignName, periodDate, amountIdr, notes } = req.body || {};
    const numAmount = Number(amountIdr);
    if (typeof channel !== 'string' || !channel.trim()) {
      res.status(400).json({ error: 'Kanal akuisisi wajib dipilih.' });
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount < 0) {
      res.status(400).json({ error: 'Nominal biaya akuisisi tidak valid.' });
      return;
    }
    const db = getServerDb();
    const list = Array.isArray(db.marketingCosts) ? db.marketingCosts : [];
    const nextId = list.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
    const isoDate =
      typeof periodDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(periodDate)
        ? periodDate
        : new Date().toISOString().slice(0, 10);
    const parsedMs = Date.parse(`${isoDate}T12:00:00+07:00`);
    const record = {
      id: nextId,
      channel: channel.trim(),
      campaignName: typeof campaignName === 'string' ? campaignName.trim() : '',
      periodDate: isoDate,
      periodDateMs: Number.isFinite(parsedMs) ? parsedMs : Date.now(),
      amountIdr: Math.round(numAmount),
      notes: typeof notes === 'string' ? notes.trim() : '',
      createdBy: req.authUser?.identifier || '@admin',
      createdAt: formatNowLabel(),
    };
    db.marketingCosts = [record, ...list];
    saveServerDb(db);
    res.status(201).json({ ok: true, record, db: sanitizeDbForInternalClient(db) });
  });

  app.delete('/api/crm/marketing-costs/:id', requireRole(['admin']), (req, res) => {
    const id = Number(req.params.id);
    const db = getServerDb();
    db.marketingCosts = (db.marketingCosts || []).filter((r) => Number(r.id) !== id);
    saveServerDb(db);
    res.json({ ok: true, db: sanitizeDbForInternalClient(db) });
  });

  app.put('/api/crm/loyalty-config', requireRole(['admin']), (req: AuthenticatedRequest, res) => {
    const incoming = req.body?.loyaltyConfig;
    if (!incoming || typeof incoming !== 'object' || !Array.isArray(incoming.tierRules)) {
      res.status(400).json({ error: 'Konfigurasi aturan tingkatan loyalitas tidak valid.' });
      return;
    }
    const db = getServerDb();
    const defaults = buildDefaultLoyaltyConfig();
    const allowedTiers: ServerLoyaltyTier[] = ['Reguler', 'Copper', 'Silver', 'Gold'];
    const normalizedRules = allowedTiers.map((tierName) => {
      const defRule = defaults.tierRules.find((d) => d.tier === tierName)!;
      const match = incoming.tierRules.find(
        (r: { tier?: string }) => normalizeServerLoyaltyTier(r?.tier) === tierName
      );
      if (!match) return defRule;
      return {
        tier: tierName,
        minPurchases:
          Number.isFinite(Number(match.minPurchases)) && Number(match.minPurchases) >= 0
            ? Math.floor(Number(match.minPurchases))
            : defRule.minPurchases,
        maxPurchases:
          match.maxPurchases === null
            ? null
            : Number.isFinite(Number(match.maxPurchases))
            ? Math.floor(Number(match.maxPurchases))
            : defRule.maxPurchases,
        discountPercent:
          Number.isFinite(Number(match.discountPercent))
            ? Math.min(50, Math.max(0, Number(match.discountPercent)))
            : defRule.discountPercent,
        benefitSummary:
          typeof match.benefitSummary === 'string' && match.benefitSummary.trim()
            ? match.benefitSummary.trim()
            : defRule.benefitSummary,
      };
    });

    db.loyaltyConfig = {
      tierRules: normalizedRules,
      updatedAt: formatNowLabel(),
      updatedBy: req.authUser?.identifier || '@admin',
    };
    saveServerDb(db);
    res.json({ ok: true, loyaltyConfig: db.loyaltyConfig, db: sanitizeDbForInternalClient(db) });
  });

  app.post(
    '/api/crm/companies/:id/approve-gold-discount',
    requireRole(['admin']),
    (req: AuthenticatedRequest, res) => {
      const companyId = Number(req.params.id);
      const approve = Boolean(req.body?.approve);
      const db = getServerDb();
      const company = db.b2bCompanies.find((c) => c.id === companyId);
      if (!company) {
        res.status(404).json({ error: 'Pelanggan tidak ditemukan.' });
        return;
      }
      const recomputed = recomputeCompanyLoyaltyAndOrders(company);
      company.loyaltyTier = recomputed.loyaltyTier;
      company.loyaltyDiscountPercent = recomputed.loyaltyDiscountPercent;
      company.completedPurchaseCount = recomputed.completedPurchaseCount;
      company.approvedGoldDiscount15 = approve;
      company.approvedGoldDiscountBy = approve ? req.authUser?.identifier || '@admin' : undefined;
      company.approvedGoldDiscountAt = approve ? formatNowLabel() : undefined;
      saveServerDb(db);
      res.json({ ok: true, company, db: sanitizeDbForInternalClient(db) });
    }
  );

  app.post('/api/crm/coupons', requireRole(['admin']), (req: AuthenticatedRequest, res) => {
    const { code, title, kind, targetTier, companyId, discountPercent } = req.body || {};
    if (typeof code !== 'string' || !code.trim() || typeof title !== 'string' || !title.trim()) {
      res.status(400).json({ error: 'Kode dan judul kupon/reward wajib diisi.' });
      return;
    }
    const db = getServerDb();
    const company = db.b2bCompanies.find((c) => c.id === Number(companyId));
    if (!company) {
      res.status(404).json({ error: 'Pelanggan penerima kupon tidak ditemukan.' });
      return;
    }
    if (!company.isCustomer) {
      res.status(400).json({ error: 'Kupon & diskon loyalitas hanya berlaku untuk customer perusahaan B2B.' });
      return;
    }
    const list = Array.isArray(db.couponRedemptions) ? db.couponRedemptions : [];
    const nextId = list.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
    const nowMs = Date.now();
    const normalizedTarget =
      targetTier === 'ALL' || !targetTier ? 'ALL' : normalizeServerLoyaltyTier(String(targetTier));
    const record = {
      id: nextId,
      code: code.trim().toUpperCase(),
      title: title.trim(),
      kind: kind === 'reward' ? 'reward' : 'discount',
      targetTier: normalizedTarget,
      companyId: company.id,
      ptName: company.ptName,
      discountPercent: Math.min(80, Math.max(0, Number(discountPercent) || 0)),
      status: 'Diterbitkan',
      requiresAdminApproval: true,
      approvedByAdmin: req.authUser?.identifier || '@admin',
      approvedAt: formatNowLabel(),
      issuedAt: formatNowLabel(),
      issuedAtMs: nowMs,
      redeemedAt: undefined,
      redeemedAtMs: null,
    };
    db.couponRedemptions = [record, ...list];
    saveServerDb(db);
    res.status(201).json({ ok: true, record, db: sanitizeDbForInternalClient(db) });
  });

  app.post('/api/crm/coupons/:id/redeem', requireRole(['staff', 'admin']), (req, res) => {
    const couponId = Number(req.params.id);
    const { orderNumber } = req.body || {};
    const db = getServerDb();
    const target = (db.couponRedemptions || []).find((c) => Number(c.id) === couponId);
    if (!target) {
      res.status(404).json({ error: 'Kupon / reward tidak ditemukan.' });
      return;
    }
    target.status = 'Digunakan';
    target.orderNumber = typeof orderNumber === 'string' ? orderNumber.trim() : '';
    target.redeemedAt = formatNowLabel();
    target.redeemedAtMs = Date.now();
    saveServerDb(db);
    res.json({ ok: true, record: target, db: sanitizeDbForInternalClient(db) });
  });

  app.post('/api/crm/email-campaigns', requireRole(['staff', 'admin']), (req: AuthenticatedRequest, res) => {
    const {
      name,
      subject,
      targetSegment,
      targetProductCategory,
      recipientCompanyIds,
      sentCount,
      failedCount,
      openedCount,
      clickedCount,
      respondedCount,
      unsubscribedCount,
      convertedCount,
      trackingSupported,
      notes,
    } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || typeof subject !== 'string' || !subject.trim()) {
      res.status(400).json({ error: 'Nama kampanye dan subjek email wajib diisi.' });
      return;
    }
    const db = getServerDb();
    const list = Array.isArray(db.emailCampaigns) ? db.emailCampaigns : [];
    const nextId = list.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
    const nowMs = Date.now();
    const recipients = Array.isArray(recipientCompanyIds)
      ? recipientCompanyIds.map((x) => Number(x)).filter((n) => Number.isFinite(n))
      : [];
    const sCount = Math.max(0, Number(sentCount ?? recipients.length) || 0);
    const record = {
      id: nextId,
      campaignCode: `CMP-${new Date(nowMs).getFullYear()}-${String(nextId).padStart(3, '0')}`,
      name: name.trim(),
      subject: subject.trim(),
      targetSegment: targetSegment || 'ALL',
      targetProductCategory: typeof targetProductCategory === 'string' ? targetProductCategory.trim() : '',
      recipientCompanyIds: recipients,
      sentCount: sCount,
      failedCount: Math.max(0, Number(failedCount) || 0),
      openedCount: trackingSupported ? Math.min(sCount, Math.max(0, Number(openedCount) || 0)) : 0,
      clickedCount: trackingSupported ? Math.min(sCount, Math.max(0, Number(clickedCount) || 0)) : 0,
      respondedCount: Math.min(sCount, Math.max(0, Number(respondedCount) || 0)),
      unsubscribedCount: Math.min(sCount, Math.max(0, Number(unsubscribedCount) || 0)),
      convertedCount: Math.min(sCount, Math.max(0, Number(convertedCount) || 0)),
      trackingSupported: Boolean(trackingSupported),
      notes: typeof notes === 'string' ? notes.trim() : '',
      createdBy: req.authUser?.identifier || 'Staff',
      sentAt: formatNowLabel(),
      sentAtMs: nowMs,
    };
    db.emailCampaigns = [record, ...list];
    saveServerDb(db);
    res.status(201).json({ ok: true, record, db: sanitizeDbForInternalClient(db) });
  });

  app.patch('/api/crm/email-campaigns/:id/metrics', requireRole(['staff', 'admin']), (req, res) => {
    const id = Number(req.params.id);
    const db = getServerDb();
    const camp = (db.emailCampaigns || []).find((c) => Number(c.id) === id);
    if (!camp) {
      res.status(404).json({ error: 'Kampanye email tidak ditemukan.' });
      return;
    }
    const patch = req.body || {};
    for (const field of [
      'sentCount',
      'failedCount',
      'openedCount',
      'clickedCount',
      'respondedCount',
      'unsubscribedCount',
      'convertedCount',
    ]) {
      if (field in patch && Number.isFinite(Number(patch[field]))) {
        camp[field] = Math.max(0, Number(patch[field]));
      }
    }
    if ('trackingSupported' in patch) {
      camp.trackingSupported = Boolean(patch.trackingSupported);
    }
    saveServerDb(db);
    res.json({ ok: true, record: camp, db: sanitizeDbForInternalClient(db) });
  });

  app.post('/api/crm/website-promos', requireRole(['admin']), (req, res) => {
    const { code, title, description, targetTier, discountPercent } = req.body || {};
    if (typeof code !== 'string' || !code.trim() || typeof title !== 'string' || !title.trim()) {
      res.status(400).json({ error: 'Kode dan judul promo website wajib diisi.' });
      return;
    }
    const db = getServerDb();
    const list = Array.isArray(db.websitePromos) ? db.websitePromos : [];
    const nextId = list.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
    const nowMs = Date.now();
    const promo = {
      id: nextId,
      code: code.trim().toUpperCase(),
      title: title.trim(),
      description: typeof description === 'string' ? description.trim() : '',
      targetTier:
        targetTier === 'ALL' || !targetTier ? 'ALL' : normalizeServerLoyaltyTier(String(targetTier)),
      discountPercent: Math.min(80, Math.max(0, Number(discountPercent) || 0)),
      isActive: true,
      viewsCount: 0,
      clicksCount: 0,
      redemptionsCount: 0,
      createdAt: formatNowLabel(),
      createdAtMs: nowMs,
    };
    db.websitePromos = [promo, ...list];
    saveServerDb(db);
    res.status(201).json({ ok: true, promo, db: sanitizeDbForInternalClient(db) });
  });

  app.post('/api/crm/website-events', requireRole(['staff', 'admin']), (req, res) => {
    const {
      eventType,
      promoId,
      productId,
      companyId,
      utm_source,
      utm_medium,
      utm_campaign,
      linkedOrderNumber,
    } = req.body || {};
    const validEvents = ['promo_view', 'promo_click', 'product_view', 'wishlist_add', 'cart_add'];
    if (!validEvents.includes(eventType)) {
      res.status(400).json({ error: 'Jenis event website tidak valid.' });
      return;
    }
    const db = getServerDb();
    const promos = Array.isArray(db.websitePromos) ? db.websitePromos : [];
    const events = Array.isArray(db.websiteEngagementEvents) ? db.websiteEngagementEvents : [];
    const promo = promoId ? promos.find((p) => Number(p.id) === Number(promoId)) : undefined;
    const product = productId ? db.products.find((p) => p.id === Number(productId)) : undefined;
    const company = companyId ? db.b2bCompanies.find((c) => c.id === Number(companyId)) : undefined;

    if (promo) {
      if (eventType === 'promo_view') promo.viewsCount = Number(promo.viewsCount || 0) + 1;
      if (eventType === 'promo_click') promo.clicksCount = Number(promo.clicksCount || 0) + 1;
      if (linkedOrderNumber) promo.redemptionsCount = Number(promo.redemptionsCount || 0) + 1;
    }

    const nextId = events.reduce((m, e) => Math.max(m, Number(e.id) || 0), 0) + 1;
    const nowMs = Date.now();
    const record = {
      id: nextId,
      eventType,
      promoId: promo ? Number(promo.id) : undefined,
      promoCode: promo ? String(promo.code) : undefined,
      productId: product ? product.id : undefined,
      productName: product ? product.name : undefined,
      companyId: company ? company.id : undefined,
      ptName: company ? company.ptName : undefined,
      utm_source: typeof utm_source === 'string' ? utm_source.trim() : undefined,
      utm_medium: typeof utm_medium === 'string' ? utm_medium.trim() : undefined,
      utm_campaign: typeof utm_campaign === 'string' ? utm_campaign.trim() : undefined,
      linkedOrderNumber:
        company && typeof linkedOrderNumber === 'string' && linkedOrderNumber.trim()
          ? linkedOrderNumber.trim()
          : undefined,
      createdAt: formatNowLabel(),
      createdAtMs: nowMs,
    };
    db.websiteEngagementEvents = [record, ...events];
    saveServerDb(db);
    res.status(201).json({ ok: true, event: record, db: sanitizeDbForInternalClient(db) });
  });

  app.post('/api/crm/surveys', requireRole(['staff', 'admin']), (req: AuthenticatedRequest, res) => {
    const { companyId, csatScore, npsScore, cesScore, comment, surveyDate } = req.body || {};
    const db = getServerDb();
    const company = db.b2bCompanies.find((c) => c.id === Number(companyId));
    if (!company) {
      res.status(404).json({ error: 'Pelanggan responden survei tidak ditemukan.' });
      return;
    }
    const csat = Number(csatScore);
    const nps = Number(npsScore);
    const ces = Number(cesScore);
    if (
      !Number.isFinite(csat) ||
      csat < 1 ||
      csat > 5 ||
      !Number.isFinite(nps) ||
      nps < 0 ||
      nps > 10 ||
      !Number.isFinite(ces) ||
      ces < 1 ||
      ces > 5
    ) {
      res.status(400).json({ error: 'Skor survei di luar rentang valid (CSAT 1-5, NPS 0-10, CES 1-5).' });
      return;
    }
    const list = Array.isArray(db.customerSurveys) ? db.customerSurveys : [];
    const nextId = list.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0) + 1;
    const isoDate =
      typeof surveyDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(surveyDate)
        ? surveyDate
        : new Date().toISOString().slice(0, 10);
    const parsedMs = Date.parse(`${isoDate}T12:00:00+07:00`);
    const record = {
      id: nextId,
      companyId: company.id,
      ptName: company.ptName,
      csatScore: csat,
      npsScore: nps,
      cesScore: ces,
      comment: typeof comment === 'string' ? comment.trim() : '',
      surveyDate: isoDate,
      surveyDateMs: Number.isFinite(parsedMs) ? parsedMs : Date.now(),
      createdBy: req.authUser?.identifier || 'Staff',
    };
    db.customerSurveys = [record, ...list];
    saveServerDb(db);
    res.status(201).json({ ok: true, record, db: sanitizeDbForInternalClient(db) });
  });

  app.post('/api/crm/complaints', requireRole(['staff', 'admin']), (req: AuthenticatedRequest, res) => {
    const { companyId, category, description, assignedTo } = req.body || {};
    const db = getServerDb();
    const company = db.b2bCompanies.find((c) => c.id === Number(companyId));
    if (!company) {
      res.status(404).json({ error: 'Pelanggan terkait keluhan tidak ditemukan.' });
      return;
    }
    if (typeof description !== 'string' || description.trim().length < 5) {
      res.status(400).json({ error: 'Deskripsi keluhan minimal 5 karakter.' });
      return;
    }
    const list = Array.isArray(db.customerComplaints) ? db.customerComplaints : [];
    const nextId = list.reduce((m, c) => Math.max(m, Number(c.id) || 0), 0) + 1;
    const nowMs = Date.now();
    const record = {
      id: nextId,
      ticketCode: `CMP-TKT-${String(nextId).padStart(4, '0')}`,
      companyId: company.id,
      ptName: company.ptName,
      category: typeof category === 'string' && category.trim() ? category.trim() : 'Layanan & Produk',
      description: description.trim(),
      status: 'Terbuka',
      openedAt: formatNowLabel(),
      openedAtMs: nowMs,
      resolvedAt: undefined,
      resolvedAtMs: null,
      assignedTo:
        typeof assignedTo === 'string' && assignedTo.trim()
          ? assignedTo.trim()
          : company.assignedStaff || req.authUser?.identifier || 'A',
    };
    db.customerComplaints = [record, ...list];
    saveServerDb(db);
    res.status(201).json({ ok: true, record, db: sanitizeDbForInternalClient(db) });
  });

  app.patch('/api/crm/complaints/:id', requireRole(['staff', 'admin']), (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body || {};
    if (!['Terbuka', 'Diproses', 'Selesai'].includes(status)) {
      res.status(400).json({ error: 'Status keluhan harus Terbuka, Diproses, atau Selesai.' });
      return;
    }
    const db = getServerDb();
    const ticket = (db.customerComplaints || []).find((c) => Number(c.id) === id);
    if (!ticket) {
      res.status(404).json({ error: 'Tiket keluhan tidak ditemukan.' });
      return;
    }
    ticket.status = status;
    if (status === 'Selesai') {
      ticket.resolvedAt = formatNowLabel();
      ticket.resolvedAtMs = Date.now();
    } else {
      ticket.resolvedAt = undefined;
      ticket.resolvedAtMs = null;
    }
    saveServerDb(db);
    res.json({ ok: true, record: ticket, db: sanitizeDbForInternalClient(db) });
  });

  app.put('/api/crm/early-warning/thresholds', requireRole(['admin']), (req: AuthenticatedRequest, res) => {
    const incoming = req.body?.thresholds;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'Konfigurasi batas peringatan tidak valid.' });
      return;
    }
    const db = getServerDb();
    db.earlyWarningThresholds = {
      ...db.earlyWarningThresholds,
      furnitureInactivityDays: Math.max(60, Number(incoming.furnitureInactivityDays) || 180),
      loyalInactivityDays: Math.max(45, Number(incoming.loyalInactivityDays) || 120),
      frequencyDropPct: Math.max(5, Math.min(95, Number(incoming.frequencyDropPct) || 30)),
      retentionDropPct: Math.max(1, Math.min(90, Number(incoming.retentionDropPct) || 10)),
      emailOpenDropPct: Math.max(5, Math.min(95, Number(incoming.emailOpenDropPct) || 25)),
      complaintSpikePct: Math.max(5, Math.min(200, Number(incoming.complaintSpikePct) || 25)),
      updatedAt: formatNowLabel(),
      updatedBy: req.authUser?.identifier || '@admin',
    };
    saveServerDb(db);
    res.json({ ok: true, thresholds: db.earlyWarningThresholds, db: sanitizeDbForInternalClient(db) });
  });

  app.patch('/api/crm/early-warning/cases', requireRole(['staff', 'admin']), (req: AuthenticatedRequest, res) => {
    const {
      alertKey,
      companyId,
      companyName,
      issueType,
      decliningIndicator,
      prevValue,
      currValue,
      pctChange,
      severity,
      recommendedAction,
      handlingStatus,
      handlingNotes,
    } = req.body || {};
    if (typeof alertKey !== 'string' || !alertKey.trim()) {
      res.status(400).json({ error: 'Kunci peringatan (alertKey) wajib disertakan.' });
      return;
    }
    if (!['Baru', 'Ditindaklanjuti', 'Selesai', 'Diabaikan'].includes(handlingStatus)) {
      res.status(400).json({ error: 'Status penanganan peringatan tidak valid.' });
      return;
    }
    const db = getServerDb();
    const list = Array.isArray(db.earlyWarningCases) ? [...db.earlyWarningCases] : [];
    const nowMs = Date.now();
    const existingIdx = list.findIndex((c) => c.alertKey === alertKey);
    if (existingIdx >= 0) {
      list[existingIdx] = {
        ...list[existingIdx],
        handlingStatus,
        handlingNotes: typeof handlingNotes === 'string' ? handlingNotes.trim() : String(list[existingIdx].handlingNotes || ''),
        updatedBy: req.authUser?.identifier || 'Staff',
        updatedAtMs: nowMs,
      };
    } else {
      const nextId = list.reduce((m, c) => Math.max(m, Number(c.id) || 0), 0) + 1;
      list.unshift({
        id: nextId,
        alertKey: alertKey.trim(),
        companyId: Number(companyId) || 0,
        companyName: typeof companyName === 'string' ? companyName : '-',
        issueType: typeof issueType === 'string' ? issueType : '-',
        decliningIndicator: typeof decliningIndicator === 'string' ? decliningIndicator : '-',
        prevValue: typeof prevValue === 'string' ? prevValue : '-',
        currValue: typeof currValue === 'string' ? currValue : '-',
        pctChange: typeof pctChange === 'number' ? pctChange : null,
        severity: ['Informasi', 'Warning', 'Critical'].includes(severity) ? severity : 'Warning',
        recommendedAction: typeof recommendedAction === 'string' ? recommendedAction : '',
        alertDate: formatNowLabel(),
        alertDateMs: nowMs,
        handlingStatus,
        handlingNotes: typeof handlingNotes === 'string' ? handlingNotes.trim() : '',
        updatedBy: req.authUser?.identifier || 'Staff',
        updatedAtMs: nowMs,
      });
    }
    db.earlyWarningCases = list;
    saveServerDb(db);
    res.json({ ok: true, db: sanitizeDbForInternalClient(db) });
  });

  app.post('/api/internal/feedback', requireRole(['staff', 'admin']), (req, res) => {
    const { title, category, message } = req.body || {};
    if (typeof title !== 'string' || title.trim().length < 3 || title.trim().length > 140) {
      res.status(400).json({ error: 'Judul masukan wajib diisi (3 - 140 karakter).' });
      return;
    }
    if (
      typeof category !== 'string' ||
      !(ANONYMOUS_CATEGORIES as readonly string[]).includes(category)
    ) {
      res.status(400).json({ error: 'Kategori masukan tidak valid.' });
      return;
    }
    if (typeof message !== 'string' || message.trim().length < 5 || message.trim().length > 4000) {
      res.status(400).json({ error: 'Isi pesan masukan wajib diisi (5 - 4000 karakter).' });
      return;
    }

    const created = appendAnonymousFeedback({
      title: title.trim(),
      category: category as AnonymousCategory,
      message: message.trim(),
    });

    res.status(201).json({
      ok: true,
      id: created.id,
      createdAt: created.createdAt,
      status: created.status,
    });
  });

  // =========================================================================
  // 3. ADMIN EXECUTIVE ROUTES (ROLE: 'admin')
  // =========================================================================
  app.get('/api/admin/sales', requireRole(['admin']), (req, res) => {
    const rawPeriod = String(req.query.period || 'all');
    const period = (['all', 'daily', 'weekly', 'monthly', 'yearly', 'custom'].includes(rawPeriod)
      ? rawPeriod
      : 'all') as 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
    const start = typeof req.query.start === 'string' ? req.query.start : '';
    const end = typeof req.query.end === 'string' ? req.query.end : '';

    const db = getServerDb();
    const analytics = computeAdminSalesAnalytics(db, period, start, end);
    res.json(analytics);
  });

  app.get('/api/admin/purchase-insights', requireRole(['admin']), (req, res) => {
    const rawPeriod = String(req.query.period || 'all');
    const period = (['all', 'daily', 'weekly', 'monthly', 'yearly', 'custom'].includes(rawPeriod)
      ? rawPeriod
      : 'all') as 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
    const start = typeof req.query.start === 'string' ? req.query.start : '';
    const end = typeof req.query.end === 'string' ? req.query.end : '';

    const db = getServerDb();
    const insights = computeAdminPurchaseInsights(db, period, start, end);
    res.json(insights);
  });

  app.get('/api/admin/employees', requireRole(['admin']), (_req, res) => {
    const db = getServerDb();
    const employees = db.users
      .filter((u) => u.role === 'staff')
      .map((u) => ({
        id: u.id,
        employeeCode: u.employeeCode,
        username: u.identifier,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        department: u.department,
        position: u.position,
        monthlyTaskTarget: u.monthlyTaskTarget,
        status: u.status,
        hasPassword: Boolean(u.passwordHash),
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      }));
    res.json({ employees });
  });

  app.post('/api/admin/employees', requireRole(['admin']), (req, res) => {
    const {
      username,
      fullName,
      email,
      phone,
      department,
      position,
      monthlyTaskTarget,
      password,
    } = req.body || {};

    if (typeof username !== 'string' || !username.trim()) {
      res.status(400).json({ error: 'Username karyawan wajib diisi.' });
      return;
    }
    if (typeof fullName !== 'string' || !fullName.trim()) {
      res.status(400).json({ error: 'Nama lengkap karyawan wajib diisi.' });
      return;
    }
    if (typeof password !== 'string' || password.trim().length < 6) {
      res.status(400).json({ error: 'Kata sandi awal minimal 6 karakter.' });
      return;
    }

    const cleanUsername = username.trim();
    const db = getServerDb();
    if (
      db.users.some(
        (u) =>
          u.identifier.toLowerCase() === cleanUsername.toLowerCase() ||
          (email && u.email.toLowerCase() === String(email).trim().toLowerCase())
      )
    ) {
      res.status(409).json({ error: 'Username atau email sudah digunakan akun lain.' });
      return;
    }

    const nextId = db.users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
    const todayIso = new Date().toISOString().slice(0, 10);
    const { salt, hash } = hashPassword(password.trim());

    const created: ServerUserRecord = {
      id: nextId,
      employeeCode: `EMP-${cleanUsername.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || nextId}`,
      identifier: cleanUsername,
      fullName: fullName.trim(),
      email:
        typeof email === 'string' && email.trim()
          ? email.trim().toLowerCase()
          : `${cleanUsername.toLowerCase()}@ruangrupaliving.id`,
      phone: typeof phone === 'string' && phone.trim() ? phone.trim() : '-',
      role: 'staff',
      department: typeof department === 'string' && department.trim() ? department.trim() : 'Corporate Furniture Sales',
      position: typeof position === 'string' && position.trim() ? position.trim() : 'Konsultan Furnitur',
      monthlyTaskTarget: Math.max(1, Math.round(Number(monthlyTaskTarget) || 8)),
      status: 'Active',
      passwordSalt: salt,
      passwordHash: hash,
      tokenVersion: 1,
      createdAt: todayIso,
      updatedAt: todayIso,
    };

    db.users.push(created);
    saveServerDb(db);

    res.status(201).json({
      employee: {
        id: created.id,
        employeeCode: created.employeeCode,
        username: created.identifier,
        fullName: created.fullName,
        email: created.email,
        phone: created.phone,
        department: created.department,
        position: created.position,
        monthlyTaskTarget: created.monthlyTaskTarget,
        status: created.status,
        hasPassword: true,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      },
    });
  });

  app.patch('/api/admin/employees/:id', requireRole(['admin']), (req, res) => {
    const empId = Number(req.params.id);
    const db = getServerDb();
    const emp = db.users.find((u) => u.id === empId && u.role === 'staff');
    if (!emp) {
      res.status(404).json({ error: 'Akun karyawan tidak ditemukan.' });
      return;
    }

    const { username, fullName, email, phone, department, position, monthlyTaskTarget, status } =
      req.body || {};

    if (typeof username === 'string' && username.trim()) {
      const nextUsername = username.trim();
      const duplicate = db.users.some(
        (u) => u.id !== emp.id && u.identifier.toLowerCase() === nextUsername.toLowerCase()
      );
      if (duplicate) {
        res.status(409).json({ error: 'Username sudah dipakai oleh pengguna lain.' });
        return;
      }
      emp.identifier = nextUsername;
    }
    if (typeof fullName === 'string' && fullName.trim()) emp.fullName = fullName.trim();
    if (typeof email === 'string' && email.trim()) emp.email = email.trim().toLowerCase();
    if (typeof phone === 'string') emp.phone = phone.trim() || '-';
    if (typeof department === 'string' && department.trim()) emp.department = department.trim();
    if (typeof position === 'string' && position.trim()) emp.position = position.trim();
    if (monthlyTaskTarget !== undefined) {
      emp.monthlyTaskTarget = Math.max(1, Math.round(Number(monthlyTaskTarget) || 8));
    }
    if (status === 'Active' || status === 'Inactive') {
      if (emp.status !== status) {
        emp.status = status;
        if (status === 'Inactive') {
          emp.tokenVersion = (emp.tokenVersion || 1) + 1;
        }
      }
    }
    emp.updatedAt = new Date().toISOString().slice(0, 10);

    saveServerDb(db);
    res.json({
      employee: {
        id: emp.id,
        employeeCode: emp.employeeCode,
        username: emp.identifier,
        fullName: emp.fullName,
        email: emp.email,
        phone: emp.phone,
        department: emp.department,
        position: emp.position,
        monthlyTaskTarget: emp.monthlyTaskTarget,
        status: emp.status,
        hasPassword: Boolean(emp.passwordHash),
        createdAt: emp.createdAt,
        updatedAt: emp.updatedAt,
      },
    });
  });

  app.post('/api/admin/employees/:id/reset-password', requireRole(['admin']), (req, res) => {
    const empId = Number(req.params.id);
    const { newPassword } = req.body || {};
    if (typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }

    const db = getServerDb();
    const emp = db.users.find((u) => u.id === empId && u.role === 'staff');
    if (!emp) {
      res.status(404).json({ error: 'Akun karyawan tidak ditemukan.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword.trim());
    emp.passwordSalt = salt;
    emp.passwordHash = hash;
    emp.tokenVersion = (emp.tokenVersion || 1) + 1;
    emp.updatedAt = new Date().toISOString().slice(0, 10);
    saveServerDb(db);

    res.json({ ok: true, username: emp.identifier });
  });

  app.get('/api/admin/performance', requireRole(['admin']), (req, res) => {
    const rawPeriod = String(req.query.period || '30d');
    const period = (['7d', '30d', '1y', 'custom'].includes(rawPeriod)
      ? rawPeriod
      : '30d') as '7d' | '30d' | '1y' | 'custom';
    const start = typeof req.query.start === 'string' ? req.query.start : '';
    const end = typeof req.query.end === 'string' ? req.query.end : '';
    const employee = typeof req.query.employee === 'string' ? req.query.employee : 'ALL';

    const db = getServerDb();
    const perf = computeAdminEmployeePerformance(db, period, start, end, employee);
    res.json(perf);
  });

  app.get('/api/admin/feedback', requireRole(['admin']), (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : 'ALL';
    const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const items = listAnonymousFeedback({ status, category, q });
    res.json({ items });
  });

  app.patch('/api/admin/feedback/:id', requireRole(['admin']), (req, res) => {
    const feedbackId = String(req.params.id || '').trim();
    const { status, followUpNote } = req.body || {};
    if (!['Baru', 'Diproses', 'Selesai'].includes(status)) {
      res.status(400).json({ error: 'Status masukan harus Baru, Diproses, atau Selesai.' });
      return;
    }
    const updated = updateAnonymousFeedbackStatus(feedbackId, {
      status: status as AnonymousStatus,
      followUpNote: typeof followUpNote === 'string' ? followUpNote : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Data masukan anonim tidak ditemukan.' });
      return;
    }
    res.json({ item: updated });
  });

  app.get('/api/admin/work-notifications', requireRole(['admin']), (_req, res) => {
    const db = getServerDb();
    const nowMs = Date.now();
    const synced = syncOverdueWorkNotifications(
      db.workSchedules || [],
      db.workNotifications || [],
      nowMs
    );
    if (JSON.stringify(synced) !== JSON.stringify(db.workNotifications || [])) {
      db.workNotifications = synced;
      saveServerDb(db);
    }

    const activeOverdue = synced.filter((n) => !n.isResolved);
    const unreadCount = activeOverdue.filter((n) => !n.isRead).length;
    const byPicMap = new Map<
      string,
      { picUsername: string; picFullName: string; overdueCount: number; unreadCount: number }
    >();

    for (const n of activeOverdue) {
      const prev = byPicMap.get(n.picUsername) || {
        picUsername: n.picUsername,
        picFullName: n.picFullName,
        overdueCount: 0,
        unreadCount: 0,
      };
      prev.overdueCount += 1;
      if (!n.isRead) prev.unreadCount += 1;
      byPicMap.set(n.picUsername, prev);
    }

    res.json({
      notifications: synced,
      overdueCount: activeOverdue.length,
      unreadCount,
      summaryByPic: Array.from(byPicMap.values()).sort(
        (a, b) => b.overdueCount - a.overdueCount
      ),
    });
  });

  app.post('/api/admin/work-notifications/:id/read', requireRole(['admin']), (req, res) => {
    const notifId = Number(req.params.id);
    const db = getServerDb();
    const target = (db.workNotifications || []).find((n) => n.id === notifId);
    if (!target) {
      res.status(404).json({ error: 'Notifikasi pekerjaan tidak ditemukan.' });
      return;
    }
    target.isRead = true;
    saveServerDb(db);
    res.json({ ok: true, notification: target });
  });

  app.post('/api/admin/work-notifications/read-all', requireRole(['admin']), (_req, res) => {
    const db = getServerDb();
    (db.workNotifications || []).forEach((n) => {
      n.isRead = true;
    });
    saveServerDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/work-schedules/:id/resolve', requireRole(['admin']), (req, res) => {
    const scheduleId = Number(req.params.id);
    const db = getServerDb();
    const sched = (db.workSchedules || []).find((s) => s.id === scheduleId);
    if (!sched) {
      res.status(404).json({ error: 'Jadwal kerja tidak ditemukan.' });
      return;
    }
    sched.status = 'Selesai';
    sched.completedAt = formatNowLabel();
    sched.completedAtMs = Date.now();
    (db.workNotifications || []).forEach((n) => {
      if (n.scheduleId === scheduleId) {
        n.isResolved = true;
        n.isRead = true;
      }
    });
    saveServerDb(db);
    res.json({ ok: true, schedule: sched });
  });

  // =========================================================================
  // 4. GITHUB SYNC & CODE BUNDLE EXPORT ROUTES
  // =========================================================================
  app.get('/api/github/status', (_req, res) => {
    const cfg = getGithubConfig();
    const files = collectWorkspaceFiles();
    res.json({
      ...cfg,
      localFileCount: files.length,
    });
  });

  app.post('/api/github/push', async (req, res) => {
    if (
      !isSameOriginCookieMutation(req) ||
      req.headers['x-requested-with'] !== 'XMLHttpRequest'
    ) {
      res.status(403).json({ error: 'Permintaan lintas origin tidak diizinkan.' });
      return;
    }
    try {
      const { branch, commitMessage } = req.body || {};
      const result = await pushWorkspaceToGithub({
        branch: typeof branch === 'string' ? branch : undefined,
        commitMessage: typeof commitMessage === 'string' ? commitMessage : undefined,
      });
      res.json(result);
    } catch (err) {
      const errorObj = err as Error & { status?: number };
      const status =
        typeof errorObj.status === 'number' && errorObj.status >= 400 && errorObj.status < 600
          ? errorObj.status
          : 500;
      res.status(status).json({
        error: errorObj.message || 'Gagal mengunggah kode ke GitHub.',
      });
    }
  });

  app.get('/api/github/bundle', (req, res) => {
    if (!isSameOriginCookieMutation(req)) {
      res.status(403).json({ error: 'Permintaan lintas origin tidak diizinkan.' });
      return;
    }
    const cfg = getGithubConfig();
    const zipBuffer = buildWorkspaceZipBuffer();
    const safeName = `${cfg.repo.replace(/[^A-Za-z0-9._-]/g, '_')}-updated.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  });

  return app;
}
