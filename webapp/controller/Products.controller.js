sap.ui.define([
  "o2c/prototype/controller/BaseController",
  "sap/ui/model/json/JSONModel",
  "sap/m/Dialog",
  "sap/m/Button",
  "sap/m/Label",
  "sap/m/Input",
  "sap/m/Select",
  "sap/ui/core/Item",
  "sap/ui/layout/form/SimpleForm"
], function (BaseController, JSONModel, Dialog, Button, Label, Input, Select, Item, SimpleForm) {
  "use strict";

  return BaseController.extend("o2c.prototype.controller.Products", {
    onInit: function () {
      var vm = new JSONModel({ canEdit: this.userHasRole("SALES") });
      this.getView().setModel(vm, "prod");
      this.getModel("app").attachPropertyChange(function () {
        vm.setProperty("/canEdit", this.userHasRole("SALES"));
      }.bind(this));
    },

    _getSelectedIndex: function () {
      var tbl = this.getView.byId("tblProducts");
      var item = tbl.getSelectedItem();
      if (!item) { return -1; }
      return Number(item.getBindingContext("main").getPath().split("/").pop());
    },

    onCreate: function () { this._openDialog("CREATE"); },
    onEdit: function () {
      var idx = this._getSelectedIndex();
      if (idx < 0) { return this.info("Select a product first."); }
      this._openDialog("EDIT", idx);
    },
    onDelete: function () {
      var idx = this._getSelectedIndex();
      if (idx < 0) { return this.info("Select a product first."); }
      this.confirm("Delete selected product?", function () {
        var oMain = this.getModel("main");
        var a = oMain.getProperty("/products") || [];
        a.splice(idx, 1);
        oMain.setProperty("/products", a);
        this.toast("Product deleted");
      }.bind(this));
    },

    _openDialog: function (mode, idx) {
      var oMain = this.getModel("main");
      var data = {
        productId: "",
        productName: "",
        category: "",
        price: 0,
        stock: 0,
        status: "ACTIVE"
      };

      if (mode === "EDIT") {
        data = Object.assign({}, (oMain.getProperty("/products/" + idx) || data));
      } else {
        data.productId = "P" + String(Number(oMain.getProperty("/meta/seq/product") || 2000) + 1);
      }

      var vm = new JSONModel({ mode: mode, data: data, vs: {} });

      var dlg = new Dialog({
        title: mode === "CREATE" ? "Create Product" : "Edit Product",
        contentWidth: "42rem",
        content: [
          new SimpleForm({
            editable: true,
            layout: "ResponsiveGridLayout",
            content: [
              new Label({ text: "Product ID" }),
              new Input({ value: "{vm>/data/productId}", editable: false }),

              new Label({ text: "Product Name" }),
              new Input({ value: "{vm>/data/productName}", required: true, valueState: "{vm>/vs/productName}" }),

              new Label({ text: "Category" }),
              new Input({ value: "{vm>/data/category}", required: true, valueState: "{vm>/vs/category}" }),

              new Label({ text: "Price" }),
              new Input({ value: "{vm>/data/price}", type: "Number", required: true, valueState: "{vm>/vs/price}" }),

              new Label({ text: "Stock" }),
              new Input({ value: "{vm>/data/stock}", type: "Number", required: true, valueState: "{vm>/vs/stock}" }),

              new Label({ text: "Status" }),
              new Select({
                selectedKey: "{vm>/data/status}",
                items: [
                  new Item({ key: "ACTIVE", text: "ACTIVE" }),
                  new Item({ key: "INACTIVE", text: "INACTIVE" })
                ]
              })
            ]
          })
        ],
        beginButton: new Button({
          text: "Save",
          type: "Emphasized",
          press: function () {
            var d = vm.getProperty("/data");
            var vs = {};
            if (!d.productName) { vs.productName = "Error"; }
            if (!d.category) { vs.category = "Error"; }
            if (Number(d.price) <= 0) { vs.price = "Error"; }
            if (Number(d.stock) < 0) { vs.stock = "Error"; }

            vm.setProperty("/vs", vs);
            if (Object.keys(vs).length) { return this.error("Please fix validation errors."); }

            if (mode === "CREATE") {
              this.getModel("main").setProperty("/meta/seq/product", Number(String(d.productId).replace("P","")));
              var a = oMain.getProperty("/products") || [];
              a.push(d);
              oMain.setProperty("/products", a);
              this.toast("Product created");
            } else {
              oMain.setProperty("/products/" + idx, d);
              this.toast("Product updated");
            }
            dlg.close();
          }.bind(this)
        }),
        endButton: new Button({ text: "Cancel", press: function () { dlg.close(); } }),
        afterClose: function () { dlg.destroy(); }
      });

      dlg.setModel(vm, "vm");
      dlg.open();
    }
  });
});