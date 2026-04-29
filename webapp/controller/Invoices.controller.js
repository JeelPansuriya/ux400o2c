sap.ui.define([
  "o2c/prototype/controller/BaseController",
  "sap/ui/model/json/JSONModel"
], function (BaseController, JSONModel) {
  "use strict";

  function _addDays(yyyyMmDd, days) {
    var d = new Date(yyyyMmDd + "T00:00:00");
    d.setDate(d.getDate() + days);
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + mm + "-" + dd;
  }

  function _today() {
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + mm + "-" + dd;
  }

  return BaseController.extend("o2c.prototype.controller.Invoices", {
    onInit: function () {
      this._vm = new JSONModel({
        canInvoice: this.userHasRole("BILLING"),
        eligibleOrders: []
      });
      this.getView().setModel(this._vm, "inv");

      this.getModel("app").attachPropertyChange(function () {
        this._vm.setProperty("/canInvoice", this.userHasRole("BILLING"));
      }.bind(this));

      this._refresh();
      this.getModel("main").attachPropertyChange(this._refresh.bind(this));
    },

    _refresh: function () {
      var oMain = this.getModel("main");
      var orders = oMain.getProperty("/orders") || [];
      var invoices = oMain.getProperty("/invoices") || [];
      var invoicedOrderIds = new Set((invoices || []).map(x => x.orderId));

      var eligible = orders.filter(o => o.orderStatus === "APPROVED" && !invoicedOrderIds.has(o.orderId));
      this._vm.setProperty("/eligibleOrders", eligible);
    },

    _getSelectedEligibleOrder: function () {
      var tbl = this.getView.byId("tblEligible");
      var item = tbl.getSelectedItem();
      if (!item) { return null; }
      return item.getBindingContext("inv").getObject();
    },

    onCreateInvoice: function () {
      if (!this.userHasRole("BILLING")) { return this.error("Not authorized (BILLING role required)."); }
      var sel = this._getSelectedEligibleOrder();
      if (!sel) { return this.info("Select an eligible order first."); }

      this.confirm("Create invoice for order " + sel.orderId + "?", function () {
        var oMain = this.getModel("main");
        var invoices = oMain.getProperty("/invoices") || [];

        var invDate = _today();
        invoices.push({
          invoiceId: this.nextId("IV", "invoice", 4),
          orderId: sel.orderId,
          invoiceDate: invDate,
          amount: Number(sel.totalAmount || 0),
          dueDate: _addDays(invDate, 30),
          invoiceStatus: "OPEN"
        });

        oMain.setProperty("/invoices", invoices);
        this.toast("Invoice created");
        this._refresh();
      }.bind(this));
    }
  });
});