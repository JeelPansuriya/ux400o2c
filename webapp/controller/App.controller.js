sap.ui.define([
  "o2c/prototype/controller/BaseController"
], function (BaseController) {
  "use strict";

  return BaseController.extend("o2c.prototype.controller.App", {
    onInit: function () {
      var oComp = this.getOwnerComponent();

      if (oComp.getModel("app")) {
        this.recomputeNavVisibility();
      } else {
        oComp.attachModelContextChange(function () {
          this.recomputeNavVisibility();
        }.bind(this));
      }
    },

    onNavSelect: function (oEvent) {
      var key = oEvent.getParameter("item").getKey();
      if (!key) { return; }
      this.getRouter().navTo(key);
    },

    onRoleChange: function () {
      this.recomputeNavVisibility();
      this.toast("Role switched");
    },

    onGoHome: function () {
      this.getRouter().navTo("dashboard");
    }
  });
});