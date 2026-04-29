sap.ui.define([
  "sap/ui/core/UIComponent",
  "o2c/prototype/model/models"
], function (UIComponent, models) {
  "use strict";

  return UIComponent.extend("o2c.prototype.Component", {
    metadata: {
      manifest: "json"
    },

    init: function () {
      UIComponent.prototype.init.apply(this, arguments);

      this.setModel(models.createMainModel(), "main");
      this.setModel(models.createAppModel(), "app");
      this.setModel(models.createDeviceModel(), "device");

      this.getRouter().initialize();
    }
  });
});