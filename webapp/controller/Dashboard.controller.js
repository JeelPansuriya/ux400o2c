sap.ui.define([
  "o2c/prototype/controller/BaseController",
  "o2c/prototype/model/formatter",
  "sap/ui/model/json/JSONModel"
], function (BaseController, formatter, JSONModel) {
  "use strict";

  return BaseController.extend("o2c.prototype.controller.Dashboard", {
    formatter: formatter,

    onInit: function () {
      this._dash = new JSONModel({
        kpi: { orders: 0, pendingCredit: 0, openInvoices: 0, payments: 0 },
        recentOrders: [],
        creditUtilPct: 0,
        creditUtilColor: "Good",
        creditUtilText: "",
        mix: { approved: 0, pending: 0, rejected: 0 },
        canCreateOrder: false,
        canApprove: false,
        canInvoice: false,
        canPay: false
      });
      this.getView().setModel(this._dash, "dash");
      this._refresh();

      this.getModel("app").attachPropertyChange(this._refresh.bind(this));
      this.getModel("main").attachPropertyChange(this._refresh.bind(this));
    },

    _refresh: function () {
      var oMain = this.getModel("main");
      var oApp = this.getModel("app");
      var role = oApp.getProperty("/currentUser/role");

      var orders = oMain.getProperty("/orders") || [];
      var invoices = oMain.getProperty("/invoices") || [];
      var approvals = oMain.getProperty("/approvals") || [];
      var payments = oMain.getProperty("/payments") || [];
      var customers = oMain.getProperty("/customers") || [];

      var pendingCredit = orders.filter(o => o.creditStatus === "REQUIRES_APPROVAL" || o.orderStatus === "PENDING_CREDIT").length;
      var openInvoices = invoices.filter(i => i.invoiceStatus === "OPEN" || i.invoiceStatus === "OVERDUE").length;

      var mix = {
        approved: orders.filter(o => o.orderStatus === "APPROVED").length,
        pending: orders.filter(o => o.orderStatus === "PENDING_CREDIT").length,
        rejected: orders.filter(o => o.orderStatus === "REJECTED").length
      };

      var totalLimit = customers.reduce((a, c) => a + Number(c.creditLimit || 0), 0);
      var totalUsed = customers.reduce((a, c) => a + Number(c.usedCredit || 0), 0);
      var pct = totalLimit > 0 ? Math.round((totalUsed / totalLimit) * 100) : 0;

      var color = pct >= 90 ? "Error" : (pct >= 70 ? "Critical" : "Good");

      var recent = orders
        .slice()
        .sort((a, b) => (a.orderDate < b.orderDate ? 1 : -1))
        .slice(0, 6)
        .map(function (o) {
          var c = customers.find(x => x.customerId === o.customerId) || {};
          return {
            orderId: o.orderId,
            orderDate: o.orderDate,
            customerName: c.customerName || o.customerId,
            totalAmount: Number(o.totalAmount || 0).toFixed(2),
            creditStatus: o.creditStatus,
            orderStatus: o.orderStatus,
            creditState: formatter.statusState(o.creditStatus),
            orderState: formatter.statusState(o.orderStatus)
          };
        });

      this._dash.setProperty("/kpi/orders", orders.length);
      this._dash.setProperty("/kpi/pendingCredit", pendingCredit);
      this._dash.setProperty("/kpi/openInvoices", openInvoices);
      this._dash.setProperty("/kpi/payments", payments.length);
      this._dash.setProperty("/mix", mix);
      this._dash.setProperty("/recentOrders", recent);

      this._dash.setProperty("/creditUtilPct", pct);
      this._dash.setProperty("/creditUtilColor", color);
      this._dash.setProperty("/creditUtilText", "Used " + totalUsed.toFixed(2) + " of " + totalLimit.toFixed(2));

      this._dash.setProperty("/canCreateOrder", role === "ADMIN" || role === "SALES");
      this._dash.setProperty("/canApprove", role === "ADMIN" || role === "CREDIT");
      this._dash.setProperty("/canInvoice", role === "ADMIN" || role === "BILLING");
      this._dash.setProperty("/canPay", role === "ADMIN" || role === "AR");

      // keep mock approval count referenced (prevents lint unused)
      void approvals;
    },

    onCreateOrder: function () { this.getRouter().navTo("orderCreate"); },
    onApprovals: function () { this.getRouter().navTo("approvals"); },
    onInvoices: function () { this.getRouter().navTo("invoices"); },
    onPayments: function () { this.getRouter().navTo("payments"); },

    onOpenOrder: function (oEvent) {
      var ctx = oEvent.getSource().getBindingContext("dash");
      var orderId = ctx.getProperty("orderId");
      this.getRouter().navTo("creditCheck", { orderId: orderId });
    }
  });
});