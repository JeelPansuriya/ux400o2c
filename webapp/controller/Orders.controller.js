sap.ui.define([
  "o2c/prototype/controller/BaseController",
  "sap/ui/model/json/JSONModel"
], function (BaseController, JSONModel) {
  "use strict";

  return BaseController.extend("o2c.prototype.controller.Orders", {
    onInit: function () {
      var vm = new JSONModel({ canCreate: this.userHasRole("SALES") });
      this.getView().setModel(vm, "ord");
      this.getModel("app").attachPropertyChange(function () {
        vm.setProperty("/canCreate", this.userHasRole("SALES"));
      }.bind(this));
    },

    _getSelectedOrderId: function () {
      var tbl = this.getView.byId("tblOrders");
      var item = tbl.getSelectedItem();
      if (!item) { return ""; }
      return item.getBindingContext("main").getProperty("orderId");
    },

    onView: function () {
      var orderId = this._getSelectedOrderId();
      if (!orderId) { return this.info("Select an order first."); }
      this.getRouter().navTo("creditCheck", { orderId: orderId });
    },

    onCreate: function () {
      this.getRouter().navTo("orderCreate");
    }
  });
});