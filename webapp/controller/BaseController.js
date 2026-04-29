sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/m/MessageToast",
  "sap/m/MessageBox"
], function (Controller, MessageToast, MessageBox) {
  "use strict";

  return Controller.extend("o2c.prototype.controller.BaseController", {

    toast: function (s) { MessageToast.show(s); },

    confirm: function (s, fn) {
      MessageBox.confirm(s, {
        actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
        onClose: function (a) {
          if (a === MessageBox.Action.OK) { fn(); }
        }
      });
    },

    error: function (s) { MessageBox.error(s); },
    info: function (s) { MessageBox.information(s); },

    getRouter: function () {
      return this.getOwnerComponent().getRouter();
    },

    getModel: function (name) {
      return this.getView().getModel(name) ||
             this.getOwnerComponent().getModel(name);
    },

    nextId: function (prefix, seqKey, pad) {
      pad = pad || 4;
      var oMain = this.getModel("main");

      if (!oMain) {
        console.error("Main model missing");
        return prefix + "0001";
      }

      var p = "/meta/seq/" + seqKey;
      var n = Number(oMain.getProperty(p) || 0) + 1;
      oMain.setProperty(p, n);

      return prefix + String(n).padStart(pad, "0");
    },

    userHasRole: function (role) {
      var oApp = this.getModel("app");
      if (!oApp) return false;

      var r = oApp.getProperty("/currentUser/role");
      return r === "ADMIN" || r === role;
    },

    recomputeNavVisibility: function () {
      var oApp = this.getModel("app");

      if (!oApp) {
        console.error("App model not found");
        return;
      }

      var role = oApp.getProperty("/currentUser/role");
      var nav = oApp.getProperty("/nav") || [];

      nav.forEach(function (n) {
        n.visible = (role === "ADMIN") ||
                    (n.allowed || []).indexOf(role) >= 0;
      });

      oApp.setProperty("/nav", nav);
    }

  });
});