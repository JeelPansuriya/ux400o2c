sap.ui.define([
  "o2c/prototype/controller/BaseController",
  "o2c/prototype/model/formatter",
  "sap/ui/model/json/JSONModel"
], function (BaseController, formatter, JSONModel) {
  "use strict";

  return BaseController.extend("o2c.prototype.controller.CreditCheck", {
    onInit: function () {
      this._vm = new JSONModel({
        order: {},
        customer: {},
        items: [],
        available: "0.00",
        creditState: "None",
        orderState: "None",
        showGoApprovals: false,
        showGoInvoices: false
      });
      this.getView().setModel(this._vm, "cc");

      this.getRouter().getRoute("creditCheck").attachPatternMatched(this._load, this);
    },

    _load: function (oEvent) {
      var orderId = oEvent.getParameter("arguments").orderId;
      var oMain = this.getModel("main");

      var orders = oMain.getProperty("/orders") || [];
      var customers = oMain.getProperty("/customers") || [];
      var items = oMain.getProperty("/orderItems") || [];
      var products = oMain.getProperty("/products") || [];

      var order = orders.find(x => x.orderId === orderId);
      if (!order) { return this.error("Order not found: " + orderId); }

      var cust = customers.find(x => x.customerId === order.customerId) || {};
      var available = Number(cust.creditLimit || 0) - Number(cust.usedCredit || 0);

      var rows = items
        .filter(x => x.orderId === orderId)
        .map(function (it) {
          var p = products.find(x => x.productId === it.productId) || {};
          return {
            productText: (p.productName || it.productId) + " (" + it.productId + ")",
            quantity: it.quantity,
            unitPrice: Number(it.unitPrice || 0).toFixed(2),
            itemTotal: Number(it.itemTotal || 0).toFixed(2)
          };
        });

      var role = this.getModel("app").getProperty("/currentUser/role");
      var canCredit = (role === "ADMIN" || role === "CREDIT");
      var canBilling = (role === "ADMIN" || role === "BILLING");

      this._vm.setProperty("/order", order);
      this._vm.setProperty("/customer", cust);
      this._vm.setProperty("/items", rows);
      this._vm.setProperty("/available", available.toFixed(2));
      this._vm.setProperty("/creditState", formatter.statusState(order.creditStatus));
      this._vm.setProperty("/orderState", formatter.statusState(order.orderStatus));

      this._vm.setProperty("/showGoApprovals", canCredit && (order.creditStatus === "REQUIRES_APPROVAL" || order.orderStatus === "PENDING_CREDIT"));
      this._vm.setProperty("/showGoInvoices", canBilling && (order.orderStatus === "APPROVED"));
    },

    onGoApprovals: function () { this.getRouter().navTo("approvals"); },
    onGoInvoices: function () { this.getRouter().navTo("invoices"); },
    onBack: function () { this.getRouter().navTo("orders"); }
  });
});