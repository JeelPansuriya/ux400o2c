sap.ui.define([
  "sap/ui/model/json/JSONModel",
  "sap/ui/Device"
], function (JSONModel, Device) {
  "use strict";

  function _loadJSONSync(url) {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, false);
    xhr.send(null);
    if (xhr.status >= 200 && xhr.status < 300) {
      return JSON.parse(xhr.responseText);
    }
    throw new Error("Failed to load " + url + " (" + xhr.status + ")");
  }

  return {
    createMainModel: function () {
      var data = _loadJSONSync("model/mockData.json");
      var oModel = new JSONModel(data);
      oModel.setDefaultBindingMode("TwoWay");
      return oModel;
    },

    createAppModel: function () {
      var oModel = new JSONModel({
        currentUser: { id: "U001", name: "Demo User", role: "ADMIN" },
        roles: [
          { key: "SALES", text: "SALES" },
          { key: "CREDIT", text: "CREDIT" },
          { key: "BILLING", text: "BILLING" },
          { key: "AR", text: "AR" },
          { key: "ADMIN", text: "ADMIN" }
        ],
        nav: [
          { key: "dashboard", textKey: "navDashboard", icon: "sap-icon://home", allowed: ["SALES","CREDIT","BILLING","AR","ADMIN"], visible: true },
          { key: "customers", textKey: "navCustomers", icon: "sap-icon://customer", allowed: ["SALES","ADMIN"], visible: true },
          { key: "products", textKey: "navProducts", icon: "sap-icon://product", allowed: ["SALES","ADMIN"], visible: true },
          { key: "orders", textKey: "navOrders", icon: "sap-icon://sales-order", allowed: ["SALES","CREDIT","BILLING","AR","ADMIN"], visible: true },
          { key: "orderCreate", textKey: "navCreateOrder", icon: "sap-icon://create-form", allowed: ["SALES","ADMIN"], visible: true },
          { key: "approvals", textKey: "navApprovals", icon: "sap-icon://approvals", allowed: ["CREDIT","ADMIN"], visible: true },
          { key: "invoices", textKey: "navInvoices", icon: "sap-icon://invoice", allowed: ["BILLING","ADMIN"], visible: true },
          { key: "payments", textKey: "navPayments", icon: "sap-icon://money-bills", allowed: ["AR","ADMIN"], visible: true },
          { key: "reports", textKey: "navReports", icon: "sap-icon://business-objects-experience", allowed: ["SALES","CREDIT","BILLING","AR","ADMIN"], visible: true }
        ]
      });
      oModel.setDefaultBindingMode("TwoWay");
      return oModel;
    },

    createDeviceModel: function () {
      var oModel = new JSONModel(Device);
      oModel.setDefaultBindingMode("OneWay");
      return oModel;
    }
  };
});