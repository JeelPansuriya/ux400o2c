sap.ui.define([
  "o2c/prototype/controller/BaseController",
  "o2c/prototype/model/formatter",
  "sap/ui/model/json/JSONModel"
], function (BaseController, formatter, JSONModel) {
  "use strict";

  function _today() {
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + mm + "-" + dd;
  }

  return BaseController.extend("o2c.prototype.controller.Approvals", {
    onInit: function () {
      this._vm = new JSONModel({
        canDecide: this.userHasRole("CREDIT"),
        queue: [],
        selected: {
          approval: {},
          order: {},
          customerText: "",
          creditState: "None",
          orderState: "None"
        }
      });
      this.getView().setModel(this._vm, "appr");

      this.getModel("app").attachPropertyChange(function () {
        this._vm.setProperty("/canDecide", this.userHasRole("CREDIT"));
      }.bind(this));

      this._refresh();
      this.getModel("main").attachPropertyChange(this._refresh.bind(this));
    },

    _refresh: function () {
      var oMain = this.getModel("main");
      var approvals = oMain.getProperty("/approvals") || [];
      // show all approvals but focus on PENDING first
      var q = approvals.slice().sort((a, b) => (a.decision === "PENDING" && b.decision !== "PENDING") ? -1 : 1);
      this._vm.setProperty("/queue", q);
    },

    onSelect: function () {
      var tbl = this.getview.byId("tblApprovals");
      var item = tbl.getSelectedItem();
      if (!item) { return; }

      var appr = item.getBindingContext("appr").getObject();
      var oMain = this.getModel("main");
      var orders = oMain.getProperty("/orders") || [];
      var customers = oMain.getProperty("/customers") || [];

      var order = orders.find(x => x.orderId === appr.orderId) || {};
      var cust = customers.find(x => x.customerId === order.customerId) || {};

      this._vm.setProperty("/selected/approval", appr);
      this._vm.setProperty("/selected/order", order);
      this._vm.setProperty("/selected/customerText", (cust.customerName || "") + " (" + (cust.customerId || "") + ")");
      this._vm.setProperty("/selected/creditState", formatter.statusState(order.creditStatus));
      this._vm.setProperty("/selected/orderState", formatter.statusState(order.orderStatus));
    },

    _getSelectedApprovalIndex: function () {
      var tbl = this.getView.byId("tblApprovals");
      var item = tbl.getSelectedItem();
      if (!item) { return -1; }
      var apprId = item.getBindingContext("appr").getProperty("approvalId");
      var approvals = this.getModel("main").getProperty("/approvals") || [];
      return approvals.findIndex(x => x.approvalId === apprId);
    },

    _reduceStockForOrder: function (orderId) {
      var oMain = this.getModel("main");
      var items = (oMain.getProperty("/orderItems") || []).filter(x => x.orderId === orderId);
      var products = oMain.getProperty("/products") || [];

      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var p = products.find(x => x.productId === it.productId);
        if (!p) { continue; }
        if (p.status !== "ACTIVE") { throw new Error("Product inactive: " + p.productId); }
        if (Number(p.stock) < Number(it.quantity)) { throw new Error("Insufficient stock for " + p.productId); }
      }

      items.forEach(function (it) {
        var p = products.find(x => x.productId === it.productId);
        p.stock = Number(p.stock) - Number(it.quantity);
      });

      oMain.setProperty("/products", products);
    },

    onApprove: function () {
      if (!this.userHasRole("CREDIT")) { return this.error("Not authorized (CREDIT role required)."); }
      var idx = this._getSelectedApprovalIndex();
      if (idx < 0) { return this.info("Select an approval first."); }

      var oMain = this.getModel("main");
      var approvals = oMain.getProperty("/approvals") || [];
      var appr = approvals[idx];

      if (appr.decision !== "PENDING") { return this.info("Only PENDING approvals can be decided."); }

      var orders = oMain.getProperty("/orders") || [];
      var orderIdx = orders.findIndex(x => x.orderId === appr.orderId);
      if (orderIdx < 0) { return this.error("Order not found for approval."); }

      var order = orders[orderIdx];

      this.confirm("Approve credit for order " + order.orderId + "?", function () {
        try {
          // apply order state
          order.creditStatus = "APPROVED";
          order.orderStatus = "APPROVED";
          orders[orderIdx] = order;
          oMain.setProperty("/orders", orders);

          // consume credit
          var customers = oMain.getProperty("/customers") || [];
          var cIdx = customers.findIndex(x => x.customerId === order.customerId);
          if (cIdx >= 0) {
            customers[cIdx].usedCredit = Number(customers[cIdx].usedCredit || 0) + Number(order.totalAmount || 0);
            oMain.setProperty("/customers", customers);
          }

          // reduce stock
          this._reduceStockForOrder(order.orderId);

          // update approval record
          appr.decision = "APPROVED";
          appr.approvedBy = this.getModel("app").getProperty("/currentUser/name");
          appr.approvedOn = _today();
          approvals[idx] = appr;
          oMain.setProperty("/approvals", approvals);

          this.toast("Approved: " + appr.approvalId);
          this._refresh();
        } catch (e) {
          this.error(String(e.message || e));
        }
      }.bind(this));
    },

    onReject: function () {
      if (!this.userHasRole("CREDIT")) { return this.error("Not authorized (CREDIT role required)."); }
      var idx = this._getSelectedApprovalIndex();
      if (idx < 0) { return this.info("Select an approval first."); }

      var oMain = this.getModel("main");
      var approvals = oMain.getProperty("/approvals") || [];
      var appr = approvals[idx];
      if (appr.decision !== "PENDING") { return this.info("Only PENDING approvals can be decided."); }

      var orders = oMain.getProperty("/orders") || [];
      var orderIdx = orders.findIndex(x => x.orderId === appr.orderId);
      if (orderIdx < 0) { return this.error("Order not found for approval."); }
      var order = orders[orderIdx];

      this.confirm("Reject credit for order " + order.orderId + "?", function () {
        order.creditStatus = "REJECTED";
        order.orderStatus = "REJECTED";
        orders[orderIdx] = order;
        oMain.setProperty("/orders", orders);

        appr.decision = "REJECTED";
        appr.approvedBy = this.getModel("app").getProperty("/currentUser/name");
        appr.approvedOn = _today();
        approvals[idx] = appr;
        oMain.setProperty("/approvals", approvals);

        this.toast("Rejected: " + appr.approvalId);
        this._refresh();
      }.bind(this));
    }
  });
});