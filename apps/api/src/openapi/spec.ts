import {
  clientBody, clientQuery, clientUpdateBody, featureBody, featureUpdateBody, permissionActions,
  roleBody, rolePermissionSchema, roleUpdateBody,
} from '../features/access/access.schema.js';
import { adminBootstrapBody, loginBody, roles } from '../features/auth/auth.schema.js';
import { customerLoginBody, customerOrderQuery, pushTokenBody } from '../features/customer-auth/customer-auth.schema.js';
import { customerBody, customerQuery } from '../features/customers/customers.schema.js';
import {
  dateProperty, orderBody, orderQuery, orderUpdateBody, paymentAmountProperty, paymentModeProperty,
  paymentStatusProperty, statusProperty, thumbnailImageProperty, totalAmountProperty,
} from '../features/orders/orders.schema.js';
import { object, uuid, type Schema } from '../http/validation.js';

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const string = { type: 'string' };
const dateTime = { type: 'string', format: 'date-time' };
const count = { type: 'integer', minimum: 0 };
const customerId = 'cf15b2de-4ff9-4e50-afbb-6df8c5a7703b';
const id = '59c6d833-cc9a-4144-937a-8ac3e5300c20';
const clientId = 'ad1b49d5-92d1-47af-a09a-5a16efc6c061';
const time = '2026-12-14T07:00:00.000Z';
const sampleCustomerInput = { name: 'Example Customer', phone: '+91 00000 00000', address: 'Example area, Jaipur', verified: true };
const customer = { id: customerId, clientId, srno: 1, ...sampleCustomerInput, createdAt: time, updatedAt: time };
const clientOrder = {
  id, srno: 1, orderNumber: 'TL-000001', status: 'received', paymentStatus: 'unpaid', paymentMode: '',
  totalAmount: 125000, paymentAmount: 0, thumbnailImage: '',
  fulfillmentDate: '2026-12-17', overdue: false, createdAt: time,
};
const order = { ...clientOrder, clientId, customerId, customerName: customer.name, notes: 'Example tailoring note', updatedAt: time };
const account = { id, email: 'admin@example.test', role: 'admin', customerId: null, rbacRoleId: null, rbacRoleName: null, permissions: [] };
const sampleFeature = { id, key: 'orders', name: 'Orders', actions: [...permissionActions], active: true, showInBottomTab: true, tabOrder: 3, createdAt: time, updatedAt: time };
const samplePermission = { featureKey: 'orders', read: true, create: true, edit: false, delete: false };
const sampleRbacRole = { id, name: 'Client', permissions: [samplePermission], createdAt: time, updatedAt: time };
const sampleClient = {
  id, name: 'Asha Tailors', mobileNumber: '+91 98765 43210', labelName: 'Jaipur Branch',
  email: 'asha@example.test', roleId: id, roleName: 'Client', accountId: id, createdAt: time, updatedAt: time,
};

const orderFields = {
  id: uuid, srno: { type: 'integer', minimum: 1 }, orderNumber: string, fulfillmentDate: dateProperty, status: statusProperty,
  paymentStatus: paymentStatusProperty, paymentMode: paymentModeProperty, overdue: { type: 'boolean' }, createdAt: dateTime,
  totalAmount: { ...totalAmountProperty, type: ['integer', 'null'] },
  paymentAmount: { ...paymentAmountProperty, type: ['integer', 'null'] },
  thumbnailImage: thumbnailImageProperty,
};
const pagination = object({ page: { type: 'integer', minimum: 1 }, pageSize: { type: 'integer', minimum: 1, maximum: 100 },
  totalItems: count, totalPages: count });
const samplePage = <T>(item: T) => ({ items: [item], pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 } });
const pageOf = (items: Schema) => object({ items: { type: 'array', items }, pagination: ref('Pagination') });

const response = (description: string, schema: Schema, example?: unknown) => ({
  description,
  content: { 'application/json': { schema, ...(example === undefined ? {} : { example }) } },
});
const request = (name: string, example: unknown) => ({
  required: true,
  content: { 'application/json': { schema: ref(name), example } },
});

const errors = {
  400: ['VALIDATION_ERROR', 'Check the request fields.'],
  401: ['UNAUTHENTICATED', 'A valid session is required.'],
  403: ['FORBIDDEN', 'Admin access is required.'],
  404: ['NOT_FOUND', 'Resource not found.'],
  413: ['PAYLOAD_TOO_LARGE', 'The request body is too large.'],
  415: ['UNSUPPORTED_MEDIA_TYPE', 'Use an application/json request body.'],
  429: ['TOO_MANY_REQUESTS', 'Please try again shortly.'],
  500: ['INTERNAL_ERROR', 'An unexpected error occurred.'],
} as const;
type ErrorStatus = keyof typeof errors;
function errorResponses(...codes: ErrorStatus[]) {
  return Object.fromEntries([...codes, 500 as const].map((code) => {
    const [name, message] = errors[code];
    return [code, response(message, ref('Error'), { error: { code: name, message } })];
  }));
}

const duplicateCreate = response('The retry key already belongs to a different request.', ref('Error'), {
  error: { code: 'IDEMPOTENCY_CONFLICT', message: 'This key was already used for a different request.' },
});

const idParameter = { name: 'id', in: 'path', required: true, description: 'Resource UUID.', schema: uuid };
const keyParameter = {
  name: 'Idempotency-Key', in: 'header', required: false,
  description: 'Reuse the same key for retries of the same create request. Keys are valid for 24 hours per account and endpoint.',
  schema: { type: 'string', pattern: '^[A-Za-z0-9_-]{8,128}$' }, example: 'mobile-create-001',
};
const queryParameters = (schema: Schema, search: string) => Object.entries(schema.properties as Record<string, Schema>)
  .map(([name, property]) => ({
    name, in: 'query', required: false, schema: property,
    description: ({ page: 'Page number, starting at 1.', pageSize: 'Maximum records to return.', q: search,
      status: 'Only show orders with this status.' } as Record<string, string>)[name],
  }));
const created = (description: string, schema: Schema, example: unknown, location: string) => ({
  ...response(description, schema, example),
  headers: { Location: { description: 'Path to the created resource.', schema: string, example: location } },
});
const noSecurity = { security: [] };

export const openapi = {
  openapi: '3.1.0',
  info: { title: 'TailorCare API', version: '0.1.0', description: 'Customer records and tailoring orders for a single shop.' },
  servers: [{ url: '/' }],
  security: [{ bearerAuth: [] }],
  tags: ['System', 'Authentication', 'Customer App', 'Customers', 'Orders', 'Overview', 'Features', 'Roles', 'Clients'].map((name) => ({ name })),
  paths: {
    '/health': {
      get: { ...noSecurity, tags: ['System'], operationId: 'getHealth', summary: 'Check the API process',
        responses: { 200: response('The API is running.', ref('Health'), { status: 'ok' }), ...errorResponses() } },
    },
    '/api/v1/auth/login': {
      post: { ...noSecurity, tags: ['Authentication'], operationId: 'login', summary: 'Start a session',
        description: 'The optional role must match the stored account role. It does not grant permissions.',
        requestBody: request('LoginInput', { email: 'admin@example.test', password: 'example-only-password', role: 'admin' }),
        responses: { 200: response('Session issued.', ref('Session'), {
          token: 'example-only', tokenType: 'Bearer', expiresAt: '2026-12-14T19:00:00.000Z', account,
        }), ...errorResponses(400, 401, 413, 415, 429),
        401: response('Invalid credentials or role.', ref('Error'), {
          error: { code: 'INVALID_CREDENTIALS', message: 'Email, password, or selected role is incorrect.' },
        }) },
      },
    },
    '/api/v1/auth/me': {
      get: { tags: ['Authentication'], operationId: 'getCurrentAccount', summary: 'Read the authenticated account',
        responses: { 200: response('Account.', ref('Account'), account), ...errorResponses(401) } },
    },
    '/api/v1/auth/logout': {
      post: { tags: ['Authentication'], operationId: 'logout', summary: 'Revoke the current session',
        responses: { 204: { description: 'Session revoked.' }, ...errorResponses(401) } },
    },
    '/api/v1/customer-auth/login': {
      post: { tags: ['Customer App'], operationId: 'customerLogin', summary: 'Sign in to the customer app with a verified phone number',
        security: [],
        requestBody: request('CustomerLoginInput', { clientId, phone: '+91 00000 00000' }),
        responses: {
          200: response('Customer session created.', ref('CustomerSession'), { token: 'example-token', expiresAt: time, customer, shopName: 'Sunrise Tailors' }),
          ...errorResponses(400, 403, 404, 413, 415, 429),
        } },
    },
    '/api/v1/customer-auth/me': {
      get: { tags: ['Customer App'], operationId: 'getCustomerProfile', summary: 'Read the signed-in customer profile',
        responses: { 200: response('Customer profile.', ref('CustomerActor'), { customer, clientId, shopName: 'Sunrise Tailors' }), ...errorResponses(401, 403) } },
    },
    '/api/v1/customer-auth/logout': {
      post: { tags: ['Customer App'], operationId: 'customerLogout', summary: 'Revoke the customer app session',
        responses: { 204: { description: 'Customer session revoked.' }, ...errorResponses(401) } },
    },
    '/api/v1/customer-auth/push-token': {
      post: { tags: ['Customer App'], operationId: 'registerCustomerPushToken', summary: 'Register an Expo push token for order notifications',
        requestBody: request('PushTokenInput', { expoPushToken: 'ExponentPushToken[example]' }),
        responses: { 200: response('Push token registered.', ref('PushTokenResult'), { registered: true }), ...errorResponses(400, 401, 404, 413, 415) } },
    },
    '/api/v1/customer-auth/orders': {
      get: { tags: ['Customer App'], operationId: 'listCustomerOrders', summary: 'List orders for the signed-in customer',
        parameters: queryParameters(customerOrderQuery, 'Search by order number.'),
        responses: { 200: response('Customer order page.', ref('OrderPage'), samplePage(order)), ...errorResponses(400, 401, 403) } },
    },
    '/api/v1/customer-auth/orders/{id}': {
      get: { tags: ['Customer App'], operationId: 'getCustomerOrder', summary: 'Get a single order for the signed-in customer',
        parameters: [idParameter],
        responses: { 200: response('Customer order.', ref('AdminOrder'), order), ...errorResponses(400, 401, 403, 404) } },
    },
    '/api/v1/customer-auth/orders/{id}/thumbnail': {
      get: { tags: ['Customer App'], operationId: 'getCustomerOrderThumbnail', summary: 'Fetch a signed order thumbnail image for rich push notifications',
        security: [],
        parameters: [
          idParameter,
          { name: 'sig', in: 'query', required: true, schema: string, description: 'HMAC-SHA256 signature from the push notification payload.' },
        ],
        responses: {
          200: { description: 'Order thumbnail image bytes.', content: { 'image/jpeg': { schema: { type: 'string', format: 'binary' } } } },
          ...errorResponses(400, 403, 404),
        } },
    },
    '/api/v1/customers': {
      get: { tags: ['Customers'], operationId: 'listCustomers', summary: 'List customers as an admin',
        description: 'Sorted by name and ID.',
        parameters: queryParameters(customerQuery, 'Search by name or phone digits.'),
        responses: { 200: response('Customer page.', ref('CustomerPage'), samplePage(customer)), ...errorResponses(400, 401, 403) } },
      post: { tags: ['Customers'], operationId: 'createCustomer', summary: 'Add a customer as an admin',
        parameters: [keyParameter], requestBody: request('CustomerInput', sampleCustomerInput),
        responses: { 201: created('Customer created or replayed.', ref('Customer'), customer, `/api/v1/customers/${customerId}`),
          ...errorResponses(400, 401, 403, 413, 415), 409: duplicateCreate } },
    },
    '/api/v1/customers/next-srno': {
      get: { tags: ['Customers'], operationId: 'nextCustomerSrno', summary: 'Preview the next customer serial number for the active client',
        responses: { 200: response('Next serial number.', ref('NextCustomerSrno'), { nextSrno: 1 }), ...errorResponses(400, 401, 403) } },
    },
    '/api/v1/customers/{id}': {
      get: { tags: ['Customers'], operationId: 'getCustomer', summary: 'Get a customer as an admin',
        parameters: [idParameter],
        responses: { 200: response('Customer.', ref('Customer'), customer), ...errorResponses(400, 401, 403, 404) } },
      patch: { tags: ['Customers'], operationId: 'updateCustomer', summary: 'Update a customer',
        parameters: [idParameter], requestBody: request('CustomerInput', sampleCustomerInput),
        responses: { 200: response('Updated customer.', ref('Customer'), customer), ...errorResponses(400, 401, 403, 404), 409: duplicateCreate } },
      delete: { tags: ['Customers'], operationId: 'deleteCustomer', summary: 'Delete a customer',
        parameters: [idParameter],
        responses: { 204: { description: 'Customer deleted.' }, ...errorResponses(400, 401, 403, 404) } },
    },
    '/api/v1/orders': {
      get: { tags: ['Orders'], operationId: 'listOrders', summary: 'List accessible orders',
        description: 'Admins must select a client and see only that client’s orders. Client accounts see their own orders, including the creation date. Internal notes and update timestamps are admin-only. Sorted by fulfillment date and ID.',
        parameters: queryParameters(orderQuery, 'Search by order number. Admins can also search by customer name.'),
        responses: { 200: response('Order page.', ref('OrderPage'), samplePage(order)), ...errorResponses(400, 401) } },
      post: { tags: ['Orders'], operationId: 'createOrder', summary: 'Create an order as an admin',
        description: 'Send the order total and cumulative amount received separately in paise. Older callers may omit both amounts, which are then returned as null.',
        parameters: [keyParameter],
        requestBody: request('OrderInput', {
          customerId, fulfillmentDate: order.fulfillmentDate, notes: order.notes, totalAmount: order.totalAmount,
          paymentStatus: 'unpaid', paymentAmount: 0,
        }),
        responses: { 201: created('Order created or replayed.', ref('AdminOrder'), order, `/api/v1/orders/${id}`),
          ...errorResponses(400, 401, 403, 404, 413, 415), 409: duplicateCreate } },
    },
    '/api/v1/orders/{id}': {
      get: { tags: ['Orders'], operationId: 'getOrder', summary: 'Get an accessible order',
        description: 'Clients receive 404 for orders linked to a different customer.',
        parameters: [idParameter],
        responses: { 200: response('Order.', ref('VisibleOrder'), clientOrder), ...errorResponses(400, 401, 404) } },
      patch: { tags: ['Orders'], operationId: 'updateOrder', summary: 'Update order status or payment details as an admin',
        description: 'Payment amount replaces the cumulative amount received, in paise. A partial payment must be above zero and below the total. A paid order must match the total. An unpaid order with a total records zero received.',
        parameters: [idParameter], requestBody: request('OrderUpdateInput', { paymentStatus: 'partial', paymentAmount: 50000, paymentMode: 'UPI' }),
        responses: { 200: response('Updated order.', ref('AdminOrder'), { ...order, paymentStatus: 'partial', paymentAmount: 50000, paymentMode: 'UPI' }),
          ...errorResponses(401, 403, 404, 413, 415),
          400: response('Invalid order or payment fields.', ref('Error'), {
            error: { code: 'VALIDATION_ERROR', message: 'Check the order amounts.', fields: [
              { field: 'paymentAmount', message: 'Enter an amount greater than zero and below the order total.' },
            ] },
          }),
          409: response('The order payment changed concurrently.', ref('Error'), {
            error: { code: 'ORDER_CHANGED', message: 'Reload the order and try again.' },
          }) } },
    },
    '/api/v1/overview': {
      get: { tags: ['Overview'], operationId: 'getOverview', summary: 'Read shop totals as an admin',
        description: 'The week runs Monday through Sunday in the shop timezone. Upcoming orders are limited to ten.',
        responses: { 200: response('Shop overview.', ref('Overview'), {
          timezone: 'Asia/Kolkata', today: '2026-12-14', weekStart: '2026-12-14', weekEnd: '2026-12-20',
          totalCustomers: 1, openOrders: 1, overdueOrders: 0, dueThisWeek: 1, upcomingOrders: [order],
        }), ...errorResponses(401, 403) } },
    },
    '/api/v1/features': {
      get: { tags: ['Features'], operationId: 'listFeatures', summary: 'List features as an admin',
        responses: { 200: response('Features.', ref('FeatureList'), { items: [sampleFeature] }), ...errorResponses(401, 403) } },
      post: { tags: ['Features'], operationId: 'createFeature', summary: 'Create a feature as an admin',
        requestBody: request('FeatureInput', { name: 'Invoices', key: 'invoices' }),
        responses: { 201: response('Feature created.', ref('Feature'), sampleFeature), ...errorResponses(400, 401, 403, 413, 415) } },
    },
    '/api/v1/features/{id}': {
      patch: { tags: ['Features'], operationId: 'updateFeature', summary: 'Update a feature as an admin',
        parameters: [idParameter],
        requestBody: request('FeatureUpdateInput', { name: 'Orders', active: true, showInBottomTab: true, tabOrder: 3 }),
        responses: { 200: response('Updated feature.', ref('Feature'), sampleFeature), ...errorResponses(400, 401, 403, 404) } },
      delete: { tags: ['Features'], operationId: 'deleteFeature', summary: 'Delete a custom feature as an admin',
        parameters: [idParameter],
        responses: { 204: { description: 'Feature deleted.' }, ...errorResponses(400, 401, 403, 404) } },
    },
    '/api/v1/roles': {
      get: { tags: ['Roles'], operationId: 'listRoles', summary: 'List RBAC roles as an admin',
        responses: { 200: response('Roles.', ref('RbacRoleList'), { items: [sampleRbacRole] }), ...errorResponses(401, 403) } },
      post: { tags: ['Roles'], operationId: 'createRole', summary: 'Create an RBAC role as an admin',
        requestBody: request('RbacRoleInput', { name: 'Client', permissions: [samplePermission] }),
        responses: { 201: response('Role created.', ref('RbacRole'), sampleRbacRole), ...errorResponses(400, 401, 403, 413, 415) } },
    },
    '/api/v1/roles/{id}': {
      patch: { tags: ['Roles'], operationId: 'updateRole', summary: 'Update an RBAC role as an admin',
        parameters: [idParameter],
        requestBody: request('RbacRoleUpdateInput', { name: 'Client', permissions: [samplePermission] }),
        responses: { 200: response('Role updated.', ref('RbacRole'), sampleRbacRole), ...errorResponses(400, 401, 403, 404, 413, 415) } },
      delete: { tags: ['Roles'], operationId: 'deleteRole', summary: 'Delete an unused RBAC role as an admin',
        parameters: [idParameter],
        responses: { 204: { description: 'Role deleted.' }, ...errorResponses(400, 401, 403, 404) } },
    },
    '/api/v1/clients': {
      get: { tags: ['Clients'], operationId: 'listClients', summary: 'List clients as an admin',
        parameters: queryParameters(clientQuery, 'Search by name, label, mobile, or email.'),
        responses: { 200: response('Client page.', ref('ClientPage'), samplePage(sampleClient)), ...errorResponses(400, 401, 403) } },
      post: { tags: ['Clients'], operationId: 'createClient', summary: 'Create a client account as an admin',
        requestBody: request('ClientInput', {
          name: sampleClient.name, mobileNumber: sampleClient.mobileNumber, labelName: sampleClient.labelName,
          email: sampleClient.email, password: 'example-password', roleId: id,
        }),
        responses: { 201: created('Client created.', ref('Client'), sampleClient, `/api/v1/clients/${id}`),
          ...errorResponses(400, 401, 403, 404, 413, 415) } },
    },
    '/api/v1/clients/{id}': {
      get: { tags: ['Clients'], operationId: 'getClient', summary: 'Get a client as an admin',
        parameters: [idParameter],
        responses: { 200: response('Client.', ref('Client'), sampleClient), ...errorResponses(400, 401, 403, 404) } },
      patch: { tags: ['Clients'], operationId: 'updateClient', summary: 'Update a client as an admin',
        parameters: [idParameter],
        requestBody: request('ClientUpdateInput', { labelName: 'Main Branch', roleId: id }),
        responses: { 200: response('Client updated.', ref('Client'), sampleClient), ...errorResponses(400, 401, 403, 404, 413, 415) } },
      delete: { tags: ['Clients'], operationId: 'deleteClient', summary: 'Delete a client as an admin',
        parameters: [idParameter],
        responses: { 204: { description: 'Client deleted.' }, ...errorResponses(400, 401, 403, 404) } },
    },
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', description: 'Opaque token returned by login.' } },
    schemas: {
      Health: object({ status: { const: 'ok' } }),
      Error: object({ error: object({ code: string, message: string,
        fields: { type: 'array', items: object({ field: string, message: string }) } }, ['code', 'message']) }),
      LoginInput: loginBody,
      CustomerInput: customerBody,
      OrderInput: orderBody,
      OrderUpdateInput: orderUpdateBody,
      Account: object({
        id: uuid, email: { type: 'string', format: 'email' }, role: { type: 'string', enum: [...roles] },
        customerId: { anyOf: [uuid, { type: 'null' }] },
        clientId: { anyOf: [uuid, { type: 'null' }] },
        rbacRoleId: { anyOf: [uuid, { type: 'null' }] },
        rbacRoleName: { anyOf: [string, { type: 'null' }] },
        permissions: { type: 'array', items: rolePermissionSchema },
      }, ['id', 'email', 'role', 'customerId']),
      FeatureInput: featureBody,
      FeatureUpdateInput: featureUpdateBody,
      Feature: object({
        id: uuid, key: string, name: string,
        actions: { type: 'array', items: { type: 'string', enum: [...permissionActions] } },
        active: { type: 'boolean' },
        showInBottomTab: { type: 'boolean' }, tabOrder: { type: 'integer' },
        createdAt: dateTime, updatedAt: dateTime,
      }),
      FeatureList: object({ items: { type: 'array', items: ref('Feature') } }),
      RbacRoleInput: roleBody,
      RbacRoleUpdateInput: roleUpdateBody,
      RbacRole: object({
        id: uuid, name: string, permissions: { type: 'array', items: rolePermissionSchema },
        createdAt: dateTime, updatedAt: dateTime,
      }),
      RbacRoleList: object({ items: { type: 'array', items: ref('RbacRole') } }),
      ClientInput: clientBody,
      ClientUpdateInput: clientUpdateBody,
      Client: object({
        id: uuid, name: string, mobileNumber: string, labelName: string,
        email: { type: 'string', format: 'email' }, roleId: uuid, roleName: string,
        accountId: uuid, createdAt: dateTime, updatedAt: dateTime,
      }),
      ClientPage: pageOf(ref('Client')),
      Session: object({ token: string, tokenType: { const: 'Bearer' }, expiresAt: dateTime, account: ref('Account') }),
      CustomerLoginInput: customerLoginBody,
      PushTokenInput: pushTokenBody,
      PushTokenResult: object({ registered: { type: 'boolean' } }),
      CustomerSession: object({ token: string, expiresAt: dateTime, customer: ref('Customer'), shopName: string }),
      CustomerActor: object({ customer: ref('Customer'), clientId: uuid, shopName: string }),
      Customer: object({
        id: uuid, clientId: uuid, srno: { type: 'integer', minimum: 1 },
        name: string, phone: string, address: string, verified: { type: 'boolean' },
        createdAt: dateTime, updatedAt: dateTime,
      }),
      NextCustomerSrno: object({ nextSrno: { type: 'integer', minimum: 1 } }),
      Pagination: pagination,
      CustomerPage: pageOf(ref('Customer')),
      ClientOrder: object(orderFields),
      AdminOrder: object({ ...orderFields, clientId: uuid, customerId: uuid, customerName: string, notes: string, updatedAt: dateTime }),
      VisibleOrder: { oneOf: [ref('AdminOrder'), ref('ClientOrder')] },
      OrderPage: { anyOf: [pageOf(ref('AdminOrder')), pageOf(ref('ClientOrder'))] },
      Overview: object({
        timezone: string, today: dateProperty, weekStart: dateProperty, weekEnd: dateProperty,
        totalCustomers: count, openOrders: count, dueThisWeek: count, overdueOrders: count,
        upcomingOrders: { type: 'array', items: ref('AdminOrder'), maxItems: 10 },
      }),
    },
  },
};

export function createOpenapi(includeAdminBootstrap: boolean) {
  if (!includeAdminBootstrap) return openapi;
  return {
    ...openapi,
    paths: {
      ...openapi.paths,
      '/api/v1/auth/bootstrap/admin': {
        post: {
          tags: ['Authentication'],
          operationId: 'bootstrapAdmin',
          summary: 'Create admin (temporary)',
          description: 'This operation exists only while ADMIN_BOOTSTRAP_KEY is configured. It creates an admin account without starting a session.',
          security: [{ adminBootstrapKey: [] }],
          requestBody: request('AdminBootstrapInput', { email: 'owner@example.test', password: 'example-only-password' }),
          responses: {
            201: response('Admin account created.', ref('Account'), account),
            ...errorResponses(400, 413, 415, 429),
            403: response('Bootstrap key is missing or incorrect.', ref('Error'), {
              error: { code: 'ADMIN_BOOTSTRAP_FORBIDDEN', message: 'A valid admin bootstrap key is required.' },
            }),
            409: response('Email already in use.', ref('Error'), {
              error: { code: 'ACCOUNT_EXISTS', message: 'An account already uses that email or customer.' },
            }),
          },
        },
      },
    },
    components: {
      securitySchemes: {
        ...openapi.components.securitySchemes,
        adminBootstrapKey: { type: 'apiKey', in: 'header', name: 'X-Admin-Bootstrap-Key' },
      },
      schemas: { ...openapi.components.schemas, AdminBootstrapInput: adminBootstrapBody },
    },
  };
}
