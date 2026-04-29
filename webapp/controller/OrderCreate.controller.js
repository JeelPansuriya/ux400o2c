sap.ui.define([
  "o2c/prototype/controller/BaseController",
  "sap/ui/model/json/JSONModel"
], function (BaseController, JSONModel) {
  "use strict";

  function _today() {
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + mm + "-" + dd;
  }

  return BaseController.extend("o2c.prototype.controller.OrderCreate", {
    onInit: function () {
      this._vm = new JSONModel();
      this.getView().setModel(this._vm, "create");
      this._reset();
    },

    _reset: function () {
      this._vm.setData({
        header: {
          customerId: "",
          orderDate: _today(),
          totalAmount: "0.00"
        },
        items: [],
        vs: { customerId: "None" },
        hint: "Flow: Sales creates order → Credit check → Approval (if needed) → Invoice → Payment"
      });
    },

    onReset: function () {
      this.confirm("Reset current draft?", function () {
        this._reset();
        this.toast("Draft reset");
      }.bind(this));
    },

    onAddItem: function () {
      var a = this._vm.getProperty("/items") || [];
      a.push({
        productId: "",
        quantity: 1,
        unitPrice: "0.00",
        itemTotal: "0.00",
        vsQty: "None"
      });
      this._vm.setProperty("/items", a);
      this._recalc();
    },

    onRemoveItem: function (oEvent) {
      var path = oEvent.getSource().getBindingContext("create").getPath(); // /items/0
      var idx = Number(path.split("/").pop());
      var a = this._vm.getProperty("/items") || [];
      a.splice(idx, 1);
      this._vm.setProperty("/items", a);
      this._recalc();
    },

    onProductChange: function (oEvent) {
      var ctx = oEvent.getSource().getBindingContext("create");
      var path = ctx.getPath();
      var prodId = ctx.getProperty("productId");

      var products = this.getModel("main").getProperty("/products") || [];
      var p = products.find(x => x.productId === prodId);

      if (!p) {
        this._vm.setProperty(path + "/unitPrice", "0.00");
        this._vm.setProperty(path + "/itemTotal", "0.00");
        this._recalc();
        return;
      }

      this._vm.setProperty(path + "/unitPrice", Number(p.price || 0).toFixed(2));
      this._recalcRow(path);
      this._recalc();
    },

    onQtyChange: function (oEvent) {
      var ctx = oEvent.getSource().getBindingContext("create");
      var path = ctx.getPath();
      this._recalcRow(path, true);
      this._recalc();
    },

    _recalcRow: function (path, validateStock) {
      var row = this._vm.getProperty(path);
      var qty = Number(row.quantity || 0);
      var price = Number(row.unitPrice || 0);
      var prodId = row.productId;

      var vs = "None";
      if (qty <= 0) { vs = "Error"; }

      if (validateStock && prodId) {
        var products = this.getModel("main").getProperty("/products") || [];
        var p = products.find(x => x.productId === prodId);
        if (p) {
          if (p.status !== "ACTIVE") { vs = "Error"; }
          if (Number(p.stock) < qty) { vs = "Error"; }
        }
      }

      this._vm.setProperty(path + "/vsQty", vs);
      this._vm.setProperty(path + "/itemTotal", (qty * price).toFixed(2));
    },

    _recalc: function () {
      var items = this._vm.getProperty("/items") || [];
      var total = items.reduce((a, it) => a + (Number(it.itemTotal || 0)), 0);
      this._vm.setProperty("/header/totalAmount", total.toFixed(2));
    },

    _validate: function () {
      var header = this._vm.getProperty("/header");
      var items = this._vm.getProperty("/items") || [];

      var vs = { customerId: "None" };
      if (!header.customerId) { vs.customerId = "Error"; }

      this._vm.setProperty("/vs", vs);

      if (vs.customerId === "Error") { return "Customer is required."; }
      if (!items.length) { return "At least one item is required."; }

      for (var i = 0; i < items.length; i++) {
        if (!items[i].productId) { return "Each item must have a product."; }
        if (Number(items[i].quantity) <= 0) { return "Quantity must be > 0."; }
        if (items[i].vsQty === "Error") { return "Fix item quantity / stock issues."; }
      }
      return "";
    },

    onSubmit: function () {
      var err = this._validate();
      if (err) { return this.error(err); }

      var oMain = this.getModel("main");
      var header = this._vm.getProperty("/header");
      var items = this._vm.getProperty("/items") || [];

      var customers = oMain.getProperty("/customers") || [];
      var c = customers.find(x => x.customerId === header.customerId);
      if (!c) { return this.error("Customer not found."); }
      if (c.status !== "ACTIVE") { return this.error("Customer is not ACTIVE."); }

      var total = Number(header.totalAmount || 0);
      var available = Number(c.creditLimit || 0) - Number(c.usedCredit || 0);

      var creditStatus = (total <= available) ? "APPROVED" : "REQUIRES_APPROVAL";
      var orderStatus = (creditStatus === "APPROVED") ? "APPROVED" : "PENDING_CREDIT";

      var orderId = this.nextId("SO", "order", 4);

      var order = {
        orderId: orderId,
        customerId: header.customerId,
        orderDate: header.orderDate,
        totalAmount: Number(total.toFixed(2)),
        creditStatus: creditStatus,
        orderStatus: orderStatus
      };

      // persist order + items
      var aOrders = oMain.getProperty("/orders") || [];
      aOrders.push(order);
      oMain.setProperty("/orders", aOrders);

      var aItems = oMain.getProperty("/orderItems") || [];
      items.forEach(function (it) {
        aItems.push({
          itemId: this.nextId("IT", "item", 4),
          orderId: orderId,
          productId: it.productId,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice),
          itemTotal: Number(it.itemTotal)
        });
      }.bind(this));
      oMain.setProperty("/orderItems", aItems);

      // auto-create approval record if required
      if (creditStatus === "REQUIRES_APPROVAL") {
        var aAppr = oMain.getProperty("/approvals") || [];
        aAppr.push({
          approvalId: this.nextId("AP", "approval", 4),
          orderId: orderId,
          decision: "PENDING",
          remarks: "Auto-created: credit exceeded",
          approvedBy: "",
          approvedOn: ""
        });
        oMain.setProperty("/approvals", aAppr);
      } else {
        // if auto-approved: consume credit + reduce stock immediately (enterprise-like)
        c.usedCredit = Number(c.usedCredit || 0) + total;
        oMain.setProperty("/customers", customers);

        this._reduceStockForOrder(orderId);
      }

      this.toast("Order created: " + orderId);
      this.getRouter().navTo("creditCheck", { orderId: orderId });
      this._reset();
    },

    _reduceStockForOrder: function (orderId) {
      var oMain = this.getModel("main");
      var items = (oMain.getProperty("/orderItems") || []).filter(x => x.orderId === orderId);
      var products = oMain.getProperty("/products") || [];

      items.forEach(function (it) {
        var p = products.find(x => x.productId === it.productId);
        if (p) {
          p.stock = Math.max(0, Number(p.stock || 0) - Number(it.quantity || 0));
        }
      });

      oMain.setProperty("/products", products);
    }
  });
});