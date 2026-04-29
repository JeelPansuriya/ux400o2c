sap.ui.define([
  "o2c/prototype/controller/BaseController",
  "sap/ui/model/json/JSONModel"
], function (BaseController, JSONModel) {
  "use strict";

  return BaseController.extend("o2c.prototype.controller.Reports", {
    onInit: function () {
      this._vm = new JSONModel({
        ordersByStatus: [],
        invoicesByStatus: [],
        topCredit: []
      });
      this.getView().setModel(this._vm, "rep");
      this._build();
      this.getModel("main").attachPropertyChange(this._build.bind(this));
    },

    onRefresh: function () {
      this._build();
      this.toast("Reports refreshed");
    },

    _group: function (arr, keyFn, amountFn) {
      var map = new Map();
      arr.forEach(function (x) {
        var k = keyFn(x);
        var g = map.get(k) || { status: k, count: 0, amount: 0 };
        g.count += 1;
        g.amount += Number(amountFn(x) || 0);
        map.set(k, g);
      });
      return Array.from(map.values()).sort((a, b) => a.status.localeCompare(b.status)).map(function (x) {
        return {
          status: x.status,
          count: x.count,
          amount: x.amount.toFixed(2)
        };
      });
    },

    _build: function () {
      var oMain = this.getModel("main");
      var orders = oMain.getProperty("/orders") || [];
      var invoices = oMain.getProperty("/invoices") || [];
      var customers = oMain.getProperty("/customers") || [];

      this._vm.setProperty("/ordersByStatus", this._group(orders, o => o.orderStatus, o => o.totalAmount));
      this._vm.setProperty("/invoicesByStatus", this._group(invoices, i => i.invoiceStatus, i => i.amount));

      var top = customers
        .slice()
        .sort((a, b) => Number(b.usedCredit || 0) - Number(a.usedCredit || 0))
        .slice(0, 10)
        .map(function (c) {
          var limit = Number(c.creditLimit || 0);
          var used = Number(c.usedCredit || 0);
          var pct = limit > 0 ? Math.round((used / limit) * 100) : 0;
          var st = pct >= 90 ? "Error" : (pct >= 70 ? "Warning" : "Success");
          return {
            customerName: c.customerName + " (" + c.customerId + ")",
            creditLimit: limit.toFixed(2),
            usedCredit: used.toFixed(2),
            utilPct: pct,
            utilState: st
          };
        });

      this._vm.setProperty("/topCredit", top);
    }
  });
});