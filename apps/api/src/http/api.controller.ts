import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { AppEnv } from '@deliup/config';
import { DomainError, verifyWebhookSignature } from '@deliup/domain';
import type { Request, Response } from 'express';
import { AdminOnly, Public } from '../common/guards';
import { LoginDto, QuoteDto, RegisterDto, ReviewDto, StatusDto } from './dto';
import { ENV } from '../env.token';
import { CatalogService } from '../modules/catalog/catalog.service';
import { DeliveryService } from '../modules/delivery/delivery.service';
import { IdentityService } from '../modules/identity/identity.service';
import { OrderingService } from '../modules/ordering/ordering.service';
import { PlatformService } from '../modules/platform/platform.service';
import { RealtimeGateway } from '../modules/realtime/realtime.gateway';

@Controller()
export class ApiController {
  constructor(
    private readonly identity: IdentityService,
    private readonly catalog: CatalogService,
    private readonly ordering: OrderingService,
    private readonly delivery: DeliveryService,
    private readonly platform: PlatformService,
    private readonly realtime: RealtimeGateway,
    @Inject(ENV) private readonly env: AppEnv,
  ) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('auth/register')
  register(@Body() body: RegisterDto) {
    return this.identity.register(body);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('auth/login')
  login(@Body() body: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.identity.login(body, req, res);
  }

  @Public()
  @Post('auth/refresh')
  refresh(@Body() body: { refreshToken?: string }, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.identity.refresh(req, res, body.refreshToken);
  }

  @Post('auth/logout')
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.identity.logout(req.user!.id, req.user!.sessionId, res);
  }

  @Public()
  @Post('auth/forgot-password')
  forgot(@Body() body: { email: string }) {
    return this.identity.forgotPassword(body.email);
  }

  @Public()
  @Post('auth/reset-password')
  reset(@Body() body: { token: string; password: string }) {
    return this.identity.resetPassword(body.token, body.password);
  }

  @Public()
  @Post('auth/verify-email')
  verify(@Body() body: { token: string }) {
    return this.identity.verifyEmail(body.token);
  }

  @Post('auth/resend-verification')
  resend(@Req() req: Request) {
    return this.identity.resendVerification(req.user!.id);
  }

  @Get('auth/sessions')
  sessions(@Req() req: Request) {
    return this.identity.listSessions(req.user!.id);
  }

  @Delete('auth/sessions/:id')
  revokeSession(@Req() req: Request, @Param('id') id: string) {
    return this.identity.revokeSession(req.user!.id, id);
  }

  @Get('me')
  me(@Req() req: Request) {
    return this.identity.me(req.user!.id);
  }

  @Patch('me')
  updateMe(@Req() req: Request, @Body() body: { name?: string; phone?: string }) {
    return this.identity.updateMe(req.user!.id, body);
  }

  @Patch('me/password')
  password(@Req() req: Request, @Body() body: { currentPassword: string; password: string }) {
    return this.identity.changePassword(req.user!.id, req.user!.sessionId, body.currentPassword, body.password);
  }

  @Get('me/export')
  exportMe(@Req() req: Request) {
    return this.identity.exportMe(req.user!.id);
  }

  @Post('me/erase')
  erase(@Req() req: Request) {
    return this.identity.eraseMe(req.user!.id);
  }

  @Get('me/addresses')
  addresses(@Req() req: Request) {
    return this.identity.listAddresses(req.user!.id);
  }

  @Post('me/addresses')
  createAddress(@Req() req: Request, @Body() body: AddressBody) {
    return this.identity.createAddress(req.user!.id, body);
  }

  @Patch('me/addresses/:id')
  updateAddress(@Req() req: Request, @Param('id') id: string, @Body() body: AddressBody) {
    return this.identity.updateAddress(req.user!.id, id, body);
  }

  @Delete('me/addresses/:id')
  deleteAddress(@Req() req: Request, @Param('id') id: string) {
    return this.identity.deleteAddress(req.user!.id, id);
  }

  @Post('me/addresses/:id/default')
  primaryAddress(@Req() req: Request, @Param('id') id: string) {
    return this.identity.makePrimary(req.user!.id, id);
  }

  @Get('me/favorites')
  favorites(@Req() req: Request) {
    return this.catalog.listFavorites(req.user!.id);
  }

  @Put('me/favorites/:restaurantId')
  addFavorite(@Req() req: Request, @Param('restaurantId') restaurantId: string) {
    return this.catalog.addFavorite(req.user!.id, restaurantId);
  }

  @Delete('me/favorites/:restaurantId')
  removeFavorite(@Req() req: Request, @Param('restaurantId') restaurantId: string) {
    return this.catalog.removeFavorite(req.user!.id, restaurantId);
  }

  @Get('me/reviews')
  myReviews(@Req() req: Request) {
    return this.platform.myReviews(req.user!.id);
  }

  @Get('me/notifications')
  notifications(@Req() req: Request) {
    return this.platform.notifications(req.user!.id);
  }

  @Post('me/notifications/:id/read')
  readNotification(@Req() req: Request, @Param('id') id: string) {
    return this.platform.markRead(req.user!.id, id);
  }

  @Public()
  @Get('restaurants')
  restaurants(@Query('q') q?: string, @Query('postalCode') postalCode?: string, @Query('cursor') cursor?: string) {
    return this.catalog.search({ q, postalCode, cursor });
  }

  @Public()
  @Get('restaurants/:slug/menu')
  menu(@Param('slug') slug: string) {
    return this.catalog.menu(slug);
  }

  @Public()
  @Get('restaurants/:slug')
  restaurant(@Param('slug') slug: string) {
    return this.catalog.publicRestaurant(slug);
  }

  @Post('restaurants')
  createRestaurant(@Req() req: Request, @Body() body: RestaurantBody) {
    return this.catalog.createRestaurant(req.user!.id, body);
  }

  @Get('cart')
  cart(@Req() req: Request) {
    return this.ordering.getCart(req.user!.id);
  }

  @Post('cart/items')
  addItem(@Req() req: Request, @Body() body: { restaurantId: string; item: ItemBody; replaceCart?: boolean }) {
    return this.ordering.addItem(req.user!.id, body);
  }

  @Patch('cart/items/:id')
  updateItem(@Req() req: Request, @Param('id') id: string, @Body() body: { quantity: number }) {
    return this.ordering.updateItem(req.user!.id, id, body.quantity);
  }

  @Delete('cart/items/:id')
  removeItem(@Req() req: Request, @Param('id') id: string) {
    return this.ordering.removeItem(req.user!.id, id);
  }

  @Delete('cart')
  clearCart(@Req() req: Request) {
    return this.ordering.clearCart(req.user!.id);
  }

  @Post('cart/coupon')
  coupon(@Req() req: Request, @Body() body: { code?: string | null }) {
    return this.ordering.setCoupon(req.user!.id, body.code ?? null);
  }

  @Post('carts/merge')
  merge(@Req() req: Request, @Body() body: { restaurantId: string; items: ItemBody[] }) {
    return this.ordering.merge(req.user!.id, body);
  }

  @Post('checkout/quote')
  quote(@Req() req: Request, @Body() body: QuoteDto) {
    return this.ordering.quote(req.user!.id, body);
  }

  @Post('quotes')
  quoteAlias(@Req() req: Request, @Body() body: QuoteDto) {
    return this.ordering.quote(req.user!.id, body);
  }

  @Post('orders')
  async place(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: QuoteDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<unknown> {
    const result = await this.ordering.place(req.user!.id, body, idempotencyKey);
    res.status(result.status);
    return result.body;
  }

  @Post('orders/:id/payment')
  resolvePayment(@Req() req: Request, @Param('id') id: string, @Body() body: { outcome: string }) {
    return this.ordering.resolveSimulated(req.user!.id, id, body.outcome);
  }

  @Get('orders')
  orders(@Req() req: Request) {
    return this.ordering.listCustomer(req.user!.id);
  }

  @Get('orders/:id')
  order(@Req() req: Request, @Param('id') id: string) {
    return this.ordering.getCustomer(req.user!.id, id);
  }

  @Post('orders/:id/cancel')
  cancel(@Req() req: Request, @Param('id') id: string, @Body() body: { reason?: string }) {
    return this.ordering.cancelCustomer(req.user!.id, id, body.reason);
  }

  @Post('orders/:id/reorder')
  reorder(@Req() req: Request, @Param('id') id: string) {
    return this.ordering.reorder(req.user!.id, id);
  }

  @Post('orders/:id/review')
  review(@Req() req: Request, @Param('id') id: string, @Body() body: ReviewDto) {
    return this.platform.review(req.user!.id, id, body.rating, body.comment);
  }

  @Post('realtime/ticket')
  ticket(@Req() req: Request) {
    return this.realtime.issueTicket(req.user!.id, req.user!.sessionId);
  }

  @Get('merchant/restaurant')
  merchantRestaurant(@Req() req: Request) {
    return this.catalog.merchantRestaurant(req.user!.id, restaurantHeader(req));
  }

  @Patch('merchant/restaurant')
  updateRestaurant(@Req() req: Request, @Body() body: { name?: string; minimumOrderCents?: number | null; phone?: string }) {
    return this.catalog.updateRestaurant(req.user!.id, restaurantHeader(req), body);
  }

  @Get('merchant/catalog/categories')
  categories(@Req() req: Request) {
    return this.catalog.categories(req.user!.id, restaurantHeader(req));
  }

  @Post('merchant/catalog/categories')
  createCategory(@Req() req: Request, @Body() body: { name: string; description?: string; active?: boolean }) {
    return this.catalog.createCategory(req.user!.id, restaurantHeader(req), body);
  }

  @Delete('merchant/catalog/categories/:id')
  deleteCategory(@Req() req: Request, @Param('id') id: string) {
    return this.catalog.deleteCategory(req.user!.id, restaurantHeader(req), id);
  }

  @Get('merchant/catalog/products')
  products(@Req() req: Request) {
    return this.catalog.products(req.user!.id, restaurantHeader(req));
  }

  @Post('merchant/catalog/products')
  createProduct(@Req() req: Request, @Body() body: ProductBody) {
    return this.catalog.saveProduct(req.user!.id, restaurantHeader(req), body);
  }

  @Patch('merchant/catalog/products/:id')
  async updateProduct(@Req() req: Request, @Param('id') id: string, @Body() body: Partial<ProductBody> & { available?: boolean }) {
    if (body.available !== undefined && body.name === undefined) {
      return this.catalog.setAvailability(req.user!.id, restaurantHeader(req), id, body.available);
    }
    return this.catalog.saveProduct(req.user!.id, restaurantHeader(req), body as ProductBody, id);
  }

  @Get('merchant/coupons')
  coupons(@Req() req: Request) {
    return this.catalog.coupons(req.user!.id, restaurantHeader(req));
  }

  @Post('merchant/coupons')
  createCoupon(@Req() req: Request, @Body() body: { code: string; type: 'percent' | 'fixed'; value: number; active?: boolean }) {
    return this.catalog.createCoupon(req.user!.id, restaurantHeader(req), body);
  }

  @Get('merchant/schedule')
  schedule(@Req() req: Request) {
    return this.catalog.schedule(req.user!.id, restaurantHeader(req));
  }

  @Put('merchant/schedule')
  replaceSchedule(
    @Req() req: Request,
    @Body() body: { days: Array<{ weekday: string | number; closed: boolean; intervals: Array<{ start: string; end: string }> }> },
  ) {
    const labels = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const rows = body.days.flatMap((day) => {
      const weekday = typeof day.weekday === 'number' ? day.weekday : labels.indexOf(day.weekday);
      if (day.closed || weekday < 0) return [];
      return day.intervals.map((interval) => ({ weekday, openTime: interval.start, closeTime: interval.end }));
    });
    return this.catalog.replaceSchedule(req.user!.id, restaurantHeader(req), rows);
  }

  @Get('merchant/zones')
  zones(@Req() req: Request) {
    return this.catalog.zones(req.user!.id, restaurantHeader(req));
  }

  @Post('merchant/zones')
  createZone(@Req() req: Request, @Body() body: ZoneBody) {
    return this.catalog.saveZone(req.user!.id, restaurantHeader(req), body);
  }

  @Post('merchant/availability')
  availability(@Req() req: Request, @Body() body: { open: boolean }) {
    return this.catalog.setManual(req.user!.id, restaurantHeader(req), body.open);
  }

  @Post('merchant/media')
  @UseInterceptors(FileInterceptor('file'))
  upload(
    @Req() req: Request,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { kind?: 'LOGO' | 'COVER' | 'PRODUCT'; productId?: string },
  ) {
    return this.catalog.upload(req.user!.id, restaurantHeader(req), body.kind ?? 'PRODUCT', file, body.productId);
  }

  @Get('merchant/orders')
  merchantOrders(@Req() req: Request, @Query('scope') scope?: string) {
    return this.ordering.merchantOrders(req.user!.id, restaurantHeader(req), scope);
  }

  @Patch('merchant/orders/:id/status')
  merchantStatus(@Req() req: Request, @Param('id') id: string, @Body() body: StatusDto) {
    return this.ordering.merchantStatus(req.user!.id, restaurantHeader(req), id, body.status, body.reason, body.prepMinutes);
  }

  @Get('merchant/deliveries')
  merchantDeliveries(@Req() req: Request) {
    return this.delivery.merchantList(req.user!.id, restaurantHeader(req));
  }

  @Post('merchant/deliveries/:id/assign')
  assign(@Req() req: Request, @Param('id') id: string, @Body() body: { courierId: string }) {
    return this.delivery.assign(req.user!.id, restaurantHeader(req), id, body.courierId);
  }

  @Get('merchant/members')
  async members(@Req() req: Request) {
    const { restaurant } = await this.identity.restaurantFromHeader(req.user!.id, restaurantHeader(req));
    return this.identity.listMembers(req.user!.id, restaurant.id);
  }

  @Post('merchant/members')
  async invite(@Req() req: Request, @Body() body: { email: string; role: string }) {
    const { restaurant } = await this.identity.restaurantFromHeader(req.user!.id, restaurantHeader(req), 'team.manage');
    return this.identity.inviteMember(req.user!.id, restaurant.id, body.email, body.role, req.ip);
  }

  @Patch('merchant/members/:id')
  async memberStatus(@Req() req: Request, @Param('id') id: string, @Body() body: { status: string }) {
    const { restaurant } = await this.identity.restaurantFromHeader(req.user!.id, restaurantHeader(req), 'team.manage');
    return this.identity.updateMemberStatus(req.user!.id, restaurant.id, id, body.status);
  }

  @Get('merchant/analytics/overview')
  overview(@Req() req: Request, @Query('from') from?: string, @Query('to') to?: string) {
    const today = new Date().toISOString().slice(0, 10);
    return this.platform.overview(req.user!.id, restaurantHeader(req), from ?? today, to ?? today);
  }

  @Get('courier/profile')
  courierProfile(@Req() req: Request) {
    return this.delivery.profile(req.user!.id);
  }

  @Patch('courier/profile')
  updateCourier(@Req() req: Request, @Body() body: { phone?: string; vehicleType?: string; available?: boolean }) {
    return this.delivery.updateProfile(req.user!.id, body);
  }

  @Patch('courier/availability')
  courierAvailability(@Req() req: Request, @Body() body: { available: boolean }) {
    return this.delivery.updateProfile(req.user!.id, { available: body.available });
  }

  @Get('courier/deliveries')
  courierDeliveries(@Req() req: Request, @Query('scope') scope?: string) {
    return this.delivery.listForCourier(req.user!.id, scope);
  }

  @Get('courier/deliveries/:id')
  courierDelivery(@Req() req: Request, @Param('id') id: string) {
    return this.delivery.getOne(req.user!.id, id);
  }

  @Get('courier/offers')
  offers(@Req() req: Request) {
    return this.delivery.offers(req.user!.id);
  }

  @Post('courier/offers/:id/accept')
  acceptOffer(@Req() req: Request, @Param('id') id: string) {
    return this.delivery.accept(req.user!.id, id);
  }

  @Post('courier/offers/:id/decline')
  declineOffer(@Req() req: Request, @Param('id') id: string) {
    return this.delivery.decline(req.user!.id, id);
  }

  @Post('courier/deliveries/:id/pickup')
  pickup(@Req() req: Request, @Param('id') id: string) {
    return this.delivery.pickup(req.user!.id, id);
  }

  @Post('courier/deliveries/:id/deliver')
  deliver(@Req() req: Request, @Param('id') id: string) {
    return this.delivery.deliver(req.user!.id, id);
  }

  @Post('courier/deliveries/:id/fail')
  fail(@Req() req: Request, @Param('id') id: string, @Body() body: { reason: string }) {
    return this.delivery.fail(req.user!.id, id, body.reason);
  }

  @Get('courier/history')
  history(@Req() req: Request) {
    return this.delivery.history(req.user!.id);
  }

  @AdminOnly()
  @Get('admin/metrics')
  metrics() {
    return this.platform.adminMetrics();
  }

  @AdminOnly()
  @Get('admin/restaurants')
  adminRestaurants() {
    return this.platform.adminRestaurants();
  }

  @AdminOnly()
  @Patch('admin/restaurants/:id/status')
  restaurantStatus(@Req() req: Request, @Param('id') id: string, @Body() body: { status: string }) {
    return this.platform.setRestaurantStatus(req.user!.id, id, body.status, req.ip);
  }

  @AdminOnly()
  @Get('admin/users')
  adminUsers() {
    return this.platform.adminUsers();
  }

  @AdminOnly()
  @Patch('admin/users/:id/status')
  userStatus(@Req() req: Request, @Param('id') id: string, @Body() body: { status: string }) {
    return this.platform.setUserStatus(req.user!.id, id, body.status, req.ip);
  }

  @AdminOnly()
  @Get('admin/orders')
  adminOrders() {
    return this.ordering.listAll();
  }

  @AdminOnly()
  @Get('admin/audit')
  audit(): Promise<{
    items: Array<{ id: string; occurredAt: string; actorName: string; action: string; before: null; after: unknown }>;
    nextCursor: null;
  }> {
    return this.platform.audit();
  }

  @AdminOnly()
  @Get('admin/plans')
  plans() {
    return this.platform.plans();
  }

  @AdminOnly()
  @Post('admin/reviews/:id/hide')
  hideReview(@Param('id') id: string) {
    return this.platform.hideReview(id, true);
  }

  @Public()
  @Get('media/:id')
  media(@Param('id') id: string, @Query('exp') exp: string, @Query('sig') sig: string, @Res() res: Response) {
    return this.catalog.stream(id, exp, sig, res);
  }

  @Public()
  @Post('webhooks/payments')
  webhook(@Req() req: Request, @Headers('x-deliup-signature') signature?: string) {
    if (!this.env.WEBHOOKS_ENABLED) throw new DomainError('FORBIDDEN', 'Webhooks desabilitados.');
    const raw = req.rawBody?.toString('utf8') ?? JSON.stringify(req.body);
    if (!verifyWebhookSignature(this.env.WEBHOOK_SECRET, raw, signature)) {
      throw new DomainError('FORBIDDEN', 'Assinatura inválida.');
    }
    return { accepted: true };
  }
}

function restaurantHeader(req: Request): string | undefined {
  return req.header('x-restaurant-id') || undefined;
}

interface AddressBody {
  label?: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  postalCode: string;
  reference?: string;
  isPrimary?: boolean;
}

interface ItemBody {
  productId: string;
  quantity: number;
  note?: string;
  modifiers?: Array<{ groupId?: string; optionId: string; quantity?: number }>;
}

interface QuoteBody {
  restaurantId?: string;
  fulfillment?: string;
  fulfillmentMode?: string;
  addressId?: string | null;
  couponCode?: string | null;
  items?: ItemBody[];
}

interface ProductBody {
  name: string;
  description?: string;
  priceCents: number;
  categoryId: string;
  available: boolean;
}

interface ZoneBody {
  name: string;
  cepStart: string;
  cepEnd: string;
  feeCents: number;
  etaMinutes: number;
}

interface RestaurantBody {
  name: string;
  slug: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  postalCode: string;
  phone?: string;
}
