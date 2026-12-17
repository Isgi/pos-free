// Every tgcloud/endpoints/*.js module, by name. Telegram Serverless finds them by
// file name; on Cloudflare they are listed here (tests/cloudflare.test.js checks
// that none is missing).
import * as adjustStock from '../tgcloud/endpoints/adjustStock.js';
import * as checkout from '../tgcloud/endpoints/checkout.js';
import * as createInvite from '../tgcloud/endpoints/createInvite.js';
import * as dailyReport from '../tgcloud/endpoints/dailyReport.js';
import * as deleteCategory from '../tgcloud/endpoints/deleteCategory.js';
import * as deleteProduct from '../tgcloud/endpoints/deleteProduct.js';
import * as getProductImages from '../tgcloud/endpoints/getProductImages.js';
import * as getSale from '../tgcloud/endpoints/getSale.js';
import * as listCatalog from '../tgcloud/endpoints/listCatalog.js';
import * as listMembers from '../tgcloud/endpoints/listMembers.js';
import * as listSales from '../tgcloud/endpoints/listSales.js';
import * as listStockMovements from '../tgcloud/endpoints/listStockMovements.js';
import * as me from '../tgcloud/endpoints/me.js';
import * as ping from '../tgcloud/endpoints/ping.js';
import * as redeemInvite from '../tgcloud/endpoints/redeemInvite.js';
import * as saveCategory from '../tgcloud/endpoints/saveCategory.js';
import * as saveProduct from '../tgcloud/endpoints/saveProduct.js';
import * as sendReceipt from '../tgcloud/endpoints/sendReceipt.js';
import * as setupStore from '../tgcloud/endpoints/setupStore.js';
import * as updateMember from '../tgcloud/endpoints/updateMember.js';

export const endpoints = {
  adjustStock, checkout, createInvite, dailyReport, deleteCategory, deleteProduct, getProductImages,
  getSale, listCatalog, listMembers, listSales, listStockMovements, me, ping, redeemInvite,
  saveCategory, saveProduct, sendReceipt, setupStore, updateMember,
};
