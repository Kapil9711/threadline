import type { CustomersRepository } from '../customers/customers.repository.js';
import type { OrdersRepository } from '../orders/orders.repository.js';
import { adminOrder } from '../orders/orders.service.js';
import { shopDay, upcomingEnd, weekBounds } from '../../calendar.js';

export class OverviewService {
  constructor(
    private readonly customers: Pick<CustomersRepository, 'count'>,
    private readonly orders: Pick<OrdersRepository, 'summary' | 'upcoming'>,
    private readonly clock: () => Date,
    private readonly timezone: string,
  ) {}

  async get(clientId?: string) {
    const today = shopDay(this.clock(), this.timezone);
    const { weekStart, weekEnd } = weekBounds(today);
    const windowEnd = upcomingEnd(today, 7);
    const [totalCustomers, summary, orders] = await Promise.all([
      this.customers.count(clientId), this.orders.summary(today, today, windowEnd, clientId), this.orders.upcoming(today, clientId),
    ]);
    return {
      timezone: this.timezone, today, weekStart, weekEnd, totalCustomers, ...summary,
      upcomingOrders: orders.map((order) => adminOrder(order, today)),
    };
  }
}
